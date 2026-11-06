import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  useMemo,
} from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useAuth } from "@/contexts/AuthContext";
import { ENV } from "@/config/env";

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
};

const FavoritesContext = createContext<FavoritesContextType | null>(null);

export function FavoritesProvider({ children }: { children: React.ReactNode }) {
  const [favorites, setFavorites] = useState<FavoritePlace[]>([]);
  const { user, accessToken } = useAuth();

  useEffect(() => {
    const load = async () => {
      if (user && accessToken) {
        try {
          const res = await fetch(`${API_BASE}/favorites`, {
            headers: { Authorization: `Bearer ${accessToken}` },
          });
          if (res.ok) {
            const data: FavoritePlace[] = await res.json();
            setFavorites(data);
            await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(data));
            return;
          }
        } catch {}
      }
      const raw = await AsyncStorage.getItem(STORAGE_KEY);
      if (raw) setFavorites(JSON.parse(raw));
    };
    load();
  }, [user?.id]);

  const save = async (updated: FavoritePlace[]) => {
    setFavorites(updated);
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  };

  const isFavorite = useCallback(
    (placeId: number) => favorites.some((f) => f.id === placeId),
    [favorites]
  );

  const toggleFavorite = useCallback(
    async (place: FavoritePlace) => {
      const previous = favorites;
      const exists = favorites.some((f) => f.id === place.id);
      const updated = exists
        ? favorites.filter((f) => f.id !== place.id)
        : [place, ...favorites];
      await save(updated);

      if (user && accessToken) {
        try {
          const res = exists
            ? await fetch(`${API_BASE}/favorites/${place.id}`, {
                method: "DELETE",
                headers: { Authorization: `Bearer ${accessToken}` },
              })
            : await fetch(`${API_BASE}/favorites`, {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                  Authorization: `Bearer ${accessToken}`,
                },
                body: JSON.stringify({ placeId: place.id }),
              });
          if (!res.ok) throw new Error(`즐겨찾기 동기화 실패: ${res.status}`);
        } catch (err) {
          console.error("즐겨찾기 서버 동기화 실패, 로컬 상태 롤백", err);
          await save(previous);
          throw err;
        }
      }
    },
    [favorites, user, accessToken]
  );

  const syncBulk = useCallback(
    async (path: string, placeIds: number[], previous: FavoritePlace[]) => {
      if (!user || !accessToken) return;
      try {
        const res = await fetch(`${API_BASE}/favorites/${path}`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
          body: JSON.stringify({ placeIds }),
        });
        if (!res.ok) throw new Error(`즐겨찾기 일괄 동기화 실패: ${res.status}`);
      } catch (err) {
        console.error("즐겨찾기 일괄 동기화 실패, 로컬 상태 롤백", err);
        await save(previous);
        throw err;
      }
    },
    [user, accessToken]
  );

  const addFavorites = useCallback(
    async (places: FavoritePlace[]) => {
      const previous = favorites;
      const known = new Set(favorites.map((f) => f.id));
      const added = places.filter((p) => !known.has(p.id));
      if (!added.length) return;
      await save([...added, ...favorites]);
      await syncBulk("bulk", added.map((p) => p.id), previous);
    },
    [favorites, syncBulk]
  );

  const removeFavorites = useCallback(
    async (placeIds: number[]) => {
      const previous = favorites;
      const ids = new Set(placeIds);
      await save(favorites.filter((f) => !ids.has(f.id)));
      await syncBulk("bulk/remove", placeIds, previous);
    },
    [favorites, syncBulk]
  );

  const value = useMemo(
    () => ({ favorites, isFavorite, toggleFavorite, addFavorites, removeFavorites }),
    [favorites, isFavorite, toggleFavorite, addFavorites, removeFavorites]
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
