import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  useMemo,
  useRef,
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

type FavoritesContextType = {
  favorites: FavoritePlace[];
  isFavorite: (placeId: number) => boolean;
  toggleFavorite: (place: FavoritePlace) => Promise<void>;
  // 애니 성지 작품 전체처럼 여러 곳을 한 번에. 하나씩 보내면 100곳에 100번 요청이 나감
  addFavorites: (places: FavoritePlace[]) => Promise<void>;
  removeFavorites: (placeIds: number[]) => Promise<void>;
  /** 서버 목록 받기 상태 — 예전엔 없어서 받는 중·실패도 '즐겨찾기한 장소가 없어요'로 보였음(21회차 점검표) */
  loadState: "idle" | "loading" | "error" | "done";
  reload: () => void;
};

const FavoritesContext = createContext<FavoritesContextType | null>(null);

export function FavoritesProvider({ children }: { children: React.ReactNode }) {
  const [favorites, setFavorites] = useState<FavoritePlace[]>([]);
  const { user, accessToken, refreshAccessToken } = useAuth();
  const lastUserId = useRef<string | number | null>(null);
  // 서버 목록을 받아 온 사용자 id. 앱 시작 때 저장된 토큰이 만료됐으면 첫 요청이 401 → 기기 사본만 보이고,
  // 백그라운드 갱신으로 새 토큰이 와도 effect가 user.id에만 걸려 있어 다시 안 불렀음(2026-12-03 훅 규칙 점검)
  // → 토큰이 바뀌면 다시 부르되, 이미 서버 목록을 받았으면 건너뜀(갱신마다 요청 두 번 안 하게)
  const serverLoadedFor = useRef<string | number | null>(null);
  // 받는 동안 기기에서 누른 것(id → 넣은 장소 / null=뺌). 받는 중이 아니면 null
  const pendingOps = useRef<Map<number, FavoritePlace | null> | null>(null);
  const pendingFor = useRef<string | number | null>(null); // 위 기록이 누구 것인지(다른 계정 목록에 섞이지 않게)
  const [loadState, setLoadState] = useState<FavoritesContextType["loadState"]>("idle");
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
          const res = await fetch(`${API_BASE}/favorites`, {
            headers: { Authorization: `Bearer ${accessToken}` },
          });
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
      // 기기 사본은 누를 때마다 이미 저장돼 있으니, 받는 사이 눌렀으면 지금 목록이 더 새것 → 덮지 않음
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
  const update = useCallback((fn: (prev: FavoritePlace[]) => FavoritePlace[]) => {
    setFavorites((prev) => {
      const next = fn(prev);
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);
  const addLocal = (places: FavoritePlace[]) => {
    places.forEach((p) => pendingOps.current?.set(p.id, p));
    return update((prev) => {
      const have = new Set(prev.map((f) => f.id));
      return [...places.filter((p) => !have.has(p.id)), ...prev];
    });
  };
  const removeLocal = (ids: number[]) => {
    ids.forEach((id) => pendingOps.current?.set(id, null));
    const set = new Set(ids);
    update((prev) => prev.filter((f) => !set.has(f.id)));
  };

  // 행마다 여러 번 부르는데 예전엔 부를 때마다 목록 전체를 훑었음(성지 300곳 × 저장 100곳이면 한 번 그릴 때 수만 번 비교,
  // 2026-12-24 코드 리뷰 8) → 키 집합을 한 번 만들어 O(1)로 확인
  const favoriteIds = useMemo(() => new Set(favorites.map((f) => f.id)), [favorites]);
  const isFavorite = useCallback((placeId: number) => favoriteIds.has(placeId), [favoriteIds]);
  // 하트·일괄 저장은 '지금 목록'을 ref로 읽음 — 예전엔 favorites가 의존성이라 하트 하나만 눌러도 모든 저장 버튼이 새 함수를 받았음
  const favoritesRef = useRef(favorites);
  favoritesRef.current = favorites;

  // 서버에 가는 중인 장소 id — 하트를 빨리 두 번 누르면 저장(POST)과 해제(DELETE)가 함께 나가, 해제가 먼저 닿으면
  // 화면은 '저장 안 함'인데 서버엔 저장된 채로 남았음(53회차 버그 찾기) → 가는 중이면 두 번째 누름은 무시
  const inFlight = useRef(new Set<number>());
  // 지금 로그인한 사람 — 하트·일괄 저장 실패를 되돌릴 때 확인. 잠든 서버(30~60초)라 응답을 기다리는 사이 로그아웃(또는 다른 계정으로
  // 로그인)하면, 늦게 온 실패의 되돌림이 이미 비운 목록에 이전 사람 장소를 다시 넣고 기기 사본(@tabi_favorites)에도 써서
  // 다음 사람에게 보였음(2026-12-26 공통 Context 리뷰) → 보낸 사람이 아직 그대로일 때만 되돌림
  const userIdRef = useRef(user?.id ?? null);
  userIdRef.current = user?.id ?? null;

  // 하트 저장·해제가 401이면 토큰을 한 번 갱신해 다시 보냄(utils/authFetch). 예전엔 재시도가 없어
  // 며칠 안 켠 앱에서 백그라운드 갱신이 끝나기 전에 하트를 누르면 만료 토큰으로 나가 하트가 꺼졌다 켜지기만 했음(코드 리뷰)
  const authFetch = useCallback(
    (url: string, init: RequestInit, token: string): Promise<Response> =>
      sharedAuthFetch(url, init, { token }, refreshAccessToken),
    [refreshAccessToken]
  );

  const toggleFavorite = useCallback(
    async (place: FavoritePlace) => {
      if (inFlight.current.has(place.id)) return;
      const exists = favoritesRef.current.some((f) => f.id === place.id);
      if (exists) removeLocal([place.id]);
      else addLocal([place]);

      if (user && accessToken) {
        const sentBy = user.id;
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
          if (userIdRef.current === sentBy) {
            if (exists) addLocal([place]);
            else removeLocal([place.id]);
          }
          throw err;
        } finally {
          inFlight.current.delete(place.id);
        }
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [user, accessToken, authFetch]
  );

  const syncBulk = useCallback(
    async (path: string, placeIds: number[], undo: () => void) => {
      if (!user || !accessToken) return;
      const sentBy = user.id;
      try {
        const res = await authFetch(
          `${API_BASE}/favorites/${path}`,
          { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ placeIds }) },
          accessToken
        );
        if (!res.ok) throw new Error(`즐겨찾기 일괄 동기화 실패: ${res.status}`);
      } catch (err) {
        console.error("즐겨찾기 일괄 동기화 실패, 이번 변경만 되돌림", err);
        if (userIdRef.current === sentBy) undo(); // 위 userIdRef 참고

        throw err;
      }
    },
    [user, accessToken, authFetch]
  );

  const addFavorites = useCallback(
    async (places: FavoritePlace[]) => {
      const known = new Set(favoritesRef.current.map((f) => f.id));
      const added = places.filter((p) => !known.has(p.id));
      if (!added.length) return;
      addLocal(added);
      await syncBulk("bulk", added.map((p) => p.id), () => removeLocal(added.map((p) => p.id)));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [syncBulk]
  );

  const removeFavorites = useCallback(
    async (placeIds: number[]) => {
      const ids = new Set(placeIds);
      const removed = favoritesRef.current.filter((f) => ids.has(f.id));
      if (!removed.length) return;
      removeLocal(removed.map((f) => f.id));
      await syncBulk("bulk/remove", removed.map((f) => f.id), () => addLocal(removed));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [syncBulk]
  );

  const value = useMemo(
    () => ({ favorites, isFavorite, toggleFavorite, addFavorites, removeFavorites, loadState, reload }),
    [favorites, isFavorite, toggleFavorite, addFavorites, removeFavorites, loadState, reload]
  );

  return (
    <FavoritesContext.Provider value={value}>
      {children}
    </FavoritesContext.Provider>
  );
}

export function useFavorites() {
  const ctx = useContext(FavoritesContext);
  if (!ctx) throw new Error("useFavorites must be used within FavoritesProvider");
  return ctx;
}
