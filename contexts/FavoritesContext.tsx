import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
} from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useAuth } from "@/contexts/AuthContext";
import { ENV } from "@/config/env";
import { authFetch as sharedAuthFetch } from "@/utils/authFetch";

const STORAGE_KEY = "@tabi_favorites";
const API_BASE = ENV.API_BASE_URL;

export type FavoritePlace = {
  id: number;
  name: string;
  address: string;
  thumbnail_url: string;
  latitude: number | null;
  longitude: number | null;
  category: string | null;
  title_id?: string | null; // 애니 성지의 작품 id — 작품 전체 저장 여부 계산용
};

// 목록(바뀌면 쓰는 곳이 다시 그려짐)과 동작(함수, 한 번 만들면 안 바뀜)을 나눔 — 예전엔 한 value에 다 있어서
// 하트 하나 누르면 useFavorites를 쓰는 모든 화면·부품이 다시 그려졌고, 토큰이 갱신될 때도 value가 바뀌었음
// (code-review.md 둘러보기 6). useFavorites()는 예전처럼 둘 다 돌려줌(쓰는 곳 import 그대로)
type FavoritesStateType = {
  favorites: FavoritePlace[];
  isFavorite: (placeId: number) => boolean;
  /** 서버 목록 받기 상태 — 예전엔 없어서 받는 중·실패도 '즐겨찾기한 장소가 없어요'로 보였음(21회차 점검표) */
  loadState: "idle" | "loading" | "error" | "done";
};
type FavoritesActionsType = {
  toggleFavorite: (place: FavoritePlace) => Promise<void>;
  // 애니 성지 작품 전체처럼 여러 곳을 한 번에. 하나씩 보내면 100곳에 100번 요청이 나감
  addFavorites: (places: FavoritePlace[]) => Promise<void>;
  removeFavorites: (placeIds: number[]) => Promise<void>;
  reload: () => void;
};
type FavoritesContextType = FavoritesStateType & FavoritesActionsType;

// 하트 하나가 "이 id가 저장됐나"만 구독하는 작은 저장소(useIsFavorite) — 바뀐 하트만 다시 그림
type IdStore = { ids: Set<number>; listeners: Set<() => void>; subscribe: (l: () => void) => () => void };
const makeIdStore = (): IdStore => {
  const store: IdStore = {
    ids: new Set(),
    listeners: new Set(),
    subscribe: (l) => {
      store.listeners.add(l);
      return () => store.listeners.delete(l);
    },
  };
  return store;
};

const FavoritesStateContext = createContext<FavoritesStateType | null>(null);
const FavoritesActionsContext = createContext<FavoritesActionsType | null>(null);
const FavoritesIdStoreContext = createContext<IdStore | null>(null);

// 기기 사본 저장을 모으는 시간 — 연달아 누르면(애니 '다 저장'이면 수백 곳) 누를 때마다 목록 전체 JSON을 썼음
const SAVE_DELAY_MS = 500;

export function FavoritesProvider({ children }: { children: React.ReactNode }) {
  const [favorites, setFavorites] = useState<FavoritePlace[]>([]);
  const { user, accessToken, refreshAccessToken } = useAuth();
  // 동작 함수는 로그인 정보를 ref로 읽음 — 의존성에 두면 토큰이 갱신될 때마다 모든 저장 버튼이 새 함수를 받았음
  const authRef = useRef({ user, accessToken });
  authRef.current = { user, accessToken };
  const lastUserId = useRef<string | number | null>(null);
  // 서버 목록을 받아 온 사용자 id. 앱 시작 때 저장된 토큰이 만료됐으면 첫 요청이 401 → 기기 사본만 보이고,
  // 백그라운드 갱신으로 새 토큰이 와도 effect가 user.id에만 걸려 있어 다시 안 불렀음(2026-12-03 훅 규칙 점검)
  // → 토큰이 바뀌면 다시 부르되, 이미 서버 목록을 받았으면 건너뜀(갱신마다 요청 두 번 안 하게)
  const serverLoadedFor = useRef<string | number | null>(null);
  // 받는 동안 기기에서 누른 것(id → 넣은 장소 / null=뺌). 받는 중이 아니면 null
  const pendingOps = useRef<Map<number, FavoritePlace | null> | null>(null);
  const pendingFor = useRef<string | number | null>(null); // 위 기록이 누구 것인지(다른 계정 목록에 섞이지 않게)
  const [loadState, setLoadState] = useState<FavoritesStateType["loadState"]>("idle");
  // 기기 사본에 써야 할 변경이 있나(하트·일괄 저장으로 바뀜). 첫 받기 전 빈 목록이나 로그아웃으로 비운 목록은 안 씀
  const needsSave = useRef(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const reload = useCallback(() => {
    serverLoadedFor.current = null;
    setReloadKey((k) => k + 1);
  }, []);

  useEffect(() => {
    // 로그아웃하면 이전 사용자 즐겨찾기가 기기에 남아 그대로 보였음(2026-12-02 코드 리뷰) → 로그인했던 사용자가 나가면 비움
    if (!user && lastUserId.current != null) {
      lastUserId.current = null;
      serverLoadedFor.current = null;
      pendingOps.current = null;
      needsSave.current = false;
      if (saveTimer.current) clearTimeout(saveTimer.current);
      saveTimer.current = null;
      setFavorites([]);
      AsyncStorage.removeItem(STORAGE_KEY).catch(() => {});
      return;
    }
    lastUserId.current = user?.id ?? null;
    if (user && serverLoadedFor.current === user.id) return;
    // 만료 토큰 요청이 늦게 돌아와 새 토큰으로 받은 서버 목록을 기기 사본으로 덮지 않게
    let alive = true;
    // 받는 동안 하트를 누르면 늦게 온 목록(누르기 전 서버 상태)이 통째로 덮어 하트가 꺼졌음(20회차 버그 찾기)
    // → 받는 사이 누른 것을 기록해 두었다가 받은 목록 위에 다시 적용(21회차: 예전 '3초 뒤 한 번 더 받기'는
    //    그 사이 또 누르면 영영 안 받고, 하트 요청보다 먼저 받으면 다시 꺼졌음)
    const withPending = (list: FavoritePlace[]) => {
      const ops = pendingOps.current;
      pendingOps.current = null;
      if (!ops || !ops.size) return list;
      const rest = list.filter((f) => !ops.has(f.id));
      const added = [...ops.values()].filter((v): v is FavoritePlace => v !== null);
      return [...added, ...rest];
    };
    const load = async () => {
      // 앞선 받기가 끝나기 전에 다시 받게 되면(시작 때 백그라운드 갱신으로 토큰이 바뀌는 경우 — 잠든 서버면 흔함)
      // 예전엔 여기서 기록을 새로 비워, 그 사이 누른 하트가 사라지고 늦게 온 목록이 하트를 껐음(23차 버그 찾기)
      // → 같은 사용자면 이어서 씀. 기록은 받기가 실제로 끝났을 때(alive)만 비워짐
      const uid = user?.id ?? null;
      if (!pendingOps.current || pendingFor.current !== uid) pendingOps.current = new Map();
      pendingFor.current = uid;
      if (user && accessToken) {
        setLoadState("loading");
        try {
          // 401이면 토큰을 갱신해 한 번 더(다른 요청과 같은 방식). 예전엔 맨 fetch라 토큰이 바뀌기를 기다리기만 했음
          const res = await sharedAuthFetch(`${API_BASE}/favorites`, {}, { token: accessToken }, refreshAccessToken);
          if (res.ok) {
            const data: FavoritePlace[] = await res.json();
            if (!alive) return;
            serverLoadedFor.current = user.id;
            const merged = withPending(data);
            setFavorites(merged);
            setLoadState("done");
            await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
            return;
          }
        } catch {}
        // 못 받음 — 기기 사본은 아래에서 보여 주되, 화면이 '없어요' 대신 다시 시도를 띄울 수 있게
        if (alive) setLoadState("error");
      } else if (alive) setLoadState("idle");
      const raw = await AsyncStorage.getItem(STORAGE_KEY);
      // 기기 사본은 누를 때마다(0.5초 모아) 저장되니, 받는 사이 눌렀으면 지금 목록이 더 새것 → 덮지 않음
      const ops = pendingOps.current;
      if (alive) pendingOps.current = null;
      if (raw && alive && !(ops && ops.size)) {
        try {
          setFavorites(JSON.parse(raw));
        } catch {}
      }
    };
    load();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, accessToken, reloadKey]);

  // 바꾸기는 항상 '지금 목록' 기준(함수형). 예전엔 누를 때의 목록을 previous로 찍어 두고 실패하면 통째로 되돌려서,
  // A·B를 연달아 누르고 A만 실패하면 B까지 사라졌음(2026-12-02 코드 리뷰) → 실패하면 그 항목만 되돌림
  // 기기 사본 저장은 업데이트 함수 밖(아래 effect)에서 — 예전엔 setFavorites(prev => …) 안에서 AsyncStorage에 써서
  // StrictMode(개발)에선 두 번 쓰고, 연달아 누르면 누를 때마다 목록 전체를 썼음(code-review.md 둘러보기 7)
  const update = useCallback((fn: (prev: FavoritePlace[]) => FavoritePlace[]) => {
    needsSave.current = true;
    setFavorites(fn);
  }, []);
  const addLocal = useCallback(
    (places: FavoritePlace[]) => {
      places.forEach((p) => pendingOps.current?.set(p.id, p));
      update((prev) => {
        const have = new Set(prev.map((f) => f.id));
        return [...places.filter((p) => !have.has(p.id)), ...prev];
      });
    },
    [update]
  );
  const removeLocal = useCallback(
    (ids: number[]) => {
      ids.forEach((id) => pendingOps.current?.set(id, null));
      const set = new Set(ids);
      update((prev) => prev.filter((f) => !set.has(f.id)));
    },
    [update]
  );

  // 행마다 여러 번 부르는데 예전엔 부를 때마다 목록 전체를 훑었음(성지 300곳 × 저장 100곳이면 한 번 그릴 때 수만 번 비교,
  // 2026-12-24 코드 리뷰 8) → 키 집합을 한 번 만들어 O(1)로 확인
  const favoriteIds = useMemo(() => new Set(favorites.map((f) => f.id)), [favorites]);
  const isFavorite = useCallback((placeId: number) => favoriteIds.has(placeId), [favoriteIds]);
  // 하트·일괄 저장은 '지금 목록'을 ref로 읽음 — 예전엔 favorites가 의존성이라 하트 하나만 눌러도 모든 저장 버튼이 새 함수를 받았음
  const favoritesRef = useRef(favorites);
  favoritesRef.current = favorites;

  // 0.5초 모아 한 번 저장. 그 사이 앱이 죽으면 마지막 하트가 기기 사본에 없을 수 있지만 서버엔 있음
  const flushSave = useCallback(() => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = null;
    if (!needsSave.current) return;
    needsSave.current = false;
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(favoritesRef.current)).catch(() => {});
  }, []);
  useEffect(() => {
    if (!needsSave.current) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(flushSave, SAVE_DELAY_MS);
  }, [favorites, flushSave]);
  useEffect(() => flushSave, [flushSave]); // 내려갈 때 남은 저장은 바로

  const idStore = useRef<IdStore | null>(null);
  if (!idStore.current) idStore.current = makeIdStore();
  // 그리는 중 같은 패스의 하트가 새 집합을 읽도록 여기서 바꾸고, 알림은 그린 뒤에
  idStore.current.ids = favoriteIds;
  useEffect(() => {
    idStore.current?.listeners.forEach((l) => l());
  }, [favoriteIds]);

  // 서버에 가는 중인 장소 id — 하트를 빨리 두 번 누르면 저장(POST)과 해제(DELETE)가 함께 나가, 해제가 먼저 닿으면
  // 화면은 '저장 안 함'인데 서버엔 저장된 채로 남았음(53회차 버그 찾기) → 가는 중이면 두 번째 누름은 무시
  const inFlight = useRef(new Set<number>());

  // 하트 저장·해제가 401이면 토큰을 한 번 갱신해 다시 보냄(utils/authFetch). 예전엔 재시도가 없어
  // 며칠 안 켠 앱에서 백그라운드 갱신이 끝나기 전에 하트를 누르면 만료 토큰으로 나가 하트가 꺼졌다 켜지기만 했음(코드 리뷰)
  const refreshRef = useRef(refreshAccessToken);
  refreshRef.current = refreshAccessToken;
  const authFetch = useCallback(
    (url: string, init: RequestInit, token: string): Promise<Response> =>
      sharedAuthFetch(url, init, { token }, () => refreshRef.current()),
    []
  );

  const toggleFavorite = useCallback(
    async (place: FavoritePlace) => {
      if (inFlight.current.has(place.id)) return;
      const exists = favoritesRef.current.some((f) => f.id === place.id);
      if (exists) removeLocal([place.id]);
      else addLocal([place]);

      const { user, accessToken } = authRef.current;
      if (user && accessToken) {
        inFlight.current.add(place.id);
        try {
          const res = exists
            ? await authFetch(`${API_BASE}/favorites/${place.id}`, { method: "DELETE" }, accessToken)
            : await authFetch(
                `${API_BASE}/favorites`,
                {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ placeId: place.id }),
                },
                accessToken
              );
          if (!res.ok) throw new Error(`즐겨찾기 동기화 실패: ${res.status}`);
        } catch (err) {
          console.error("즐겨찾기 서버 동기화 실패, 이 항목만 되돌림", err);
          if (exists) addLocal([place]);
          else removeLocal([place.id]);
          throw err;
        } finally {
          inFlight.current.delete(place.id);
        }
      }
    },
    [addLocal, removeLocal, authFetch]
  );

  const syncBulk = useCallback(
    async (path: string, placeIds: number[], undo: () => void) => {
      const { user, accessToken } = authRef.current;
      if (!user || !accessToken) return;
      try {
        const res = await authFetch(
          `${API_BASE}/favorites/${path}`,
          { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ placeIds }) },
          accessToken
        );
        if (!res.ok) throw new Error(`즐겨찾기 일괄 동기화 실패: ${res.status}`);
      } catch (err) {
        console.error("즐겨찾기 일괄 동기화 실패, 이번 변경만 되돌림", err);
        undo();
        throw err;
      }
    },
    [authFetch]
  );

  const addFavorites = useCallback(
    async (places: FavoritePlace[]) => {
      const known = new Set(favoritesRef.current.map((f) => f.id));
      const added = places.filter((p) => !known.has(p.id));
      if (!added.length) return;
      addLocal(added);
      await syncBulk("bulk", added.map((p) => p.id), () => removeLocal(added.map((p) => p.id)));
    },
    [syncBulk, addLocal, removeLocal]
  );

  const removeFavorites = useCallback(
    async (placeIds: number[]) => {
      const ids = new Set(placeIds);
      const removed = favoritesRef.current.filter((f) => ids.has(f.id));
      if (!removed.length) return;
      removeLocal(removed.map((f) => f.id));
      await syncBulk("bulk/remove", removed.map((f) => f.id), () => addLocal(removed));
    },
    [syncBulk, addLocal, removeLocal]
  );

  const state = useMemo(() => ({ favorites, isFavorite, loadState }), [favorites, isFavorite, loadState]);
  const actions = useMemo(
    () => ({ toggleFavorite, addFavorites, removeFavorites, reload }),
    [toggleFavorite, addFavorites, removeFavorites, reload]
  );

  return (
    <FavoritesActionsContext.Provider value={actions}>
      <FavoritesIdStoreContext.Provider value={idStore.current}>
        <FavoritesStateContext.Provider value={state}>{children}</FavoritesStateContext.Provider>
      </FavoritesIdStoreContext.Provider>
    </FavoritesActionsContext.Provider>
  );
}

const outside = () => new Error("useFavorites must be used within FavoritesProvider");

/** 목록·상태와 동작 전부(예전과 같음). 목록이 바뀌면 다시 그려짐 */
export function useFavorites(): FavoritesContextType {
  const state = useContext(FavoritesStateContext);
  const actions = useContext(FavoritesActionsContext);
  if (!state || !actions) throw outside();
  return useMemo(() => ({ ...state, ...actions }), [state, actions]);
}

/** 동작만(toggle·add·remove·reload) — 함수가 안 바뀌어 하트를 눌러도 다시 그려지지 않음 */
export function useFavoriteActions(): FavoritesActionsType {
  const actions = useContext(FavoritesActionsContext);
  if (!actions) throw outside();
  return actions;
}

/** 이 장소가 저장됐나만 구독 — 다른 장소 하트를 눌러도 다시 그려지지 않음 */
export function useIsFavorite(placeId: number): boolean {
  const store = useContext(FavoritesIdStoreContext);
  if (!store) throw outside();
  return useSyncExternalStore(store.subscribe, () => store.ids.has(placeId));
}
