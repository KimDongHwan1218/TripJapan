import { useCallback, useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

// 최근 본 장소 — 둘러보기 첫 화면 "최근 본 곳"용(2026-12-03 정보 구조 ia-pages.md "없어서 아쉬운 것": 네이버 지도·에어비앤비).
// 폰에만 저장(서버 일 없음, 로그인 무관). 장소 상세를 열 때 기록하고, 같은 장소는 맨 앞으로 옮김.
// 여러 화면이 같은 목록을 보므로 모듈 하나에 두고 구독 — 상세에서 돌아오면 허브가 바로 바뀜.

export type RecentPlace = {
  placeId: number | string;
  source?: "youtuber";
  name: string;
  category?: string | null;
  thumbnail_url?: string | null;
};

const KEY = "recentPlaces:v1";
const MAX = 10;

let cache: RecentPlace[] | null = null;
const listeners = new Set<(v: RecentPlace[]) => void>();
let loading: Promise<RecentPlace[]> | null = null;

function load(): Promise<RecentPlace[]> {
  if (cache) return Promise.resolve(cache);
  if (!loading) {
    loading = AsyncStorage.getItem(KEY)
      .then((raw) => {
        const v = raw ? (JSON.parse(raw) as RecentPlace[]) : [];
        cache = Array.isArray(v) ? v : [];
        return cache;
      })
      .catch(() => (cache = []));
  }
  return loading;
}

function set(next: RecentPlace[]) {
  cache = next;
  listeners.forEach((l) => l(next));
  AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
}

export async function addRecentPlace(p: RecentPlace) {
  if (!p.name) return;
  const cur = await load();
  const same = (a: RecentPlace) => String(a.placeId) === String(p.placeId) && a.source === p.source;
  set([p, ...cur.filter((a) => !same(a))].slice(0, MAX));
}

export function clearRecentPlaces() {
  set([]);
}

export function useRecentPlaces() {
  const [recent, setRecent] = useState<RecentPlace[]>(cache ?? []);
  useEffect(() => {
    let alive = true;
    load().then((v) => alive && setRecent(v));
    listeners.add(setRecent);
    return () => {
      alive = false;
      listeners.delete(setRecent);
    };
  }, []);
  const clear = useCallback(() => clearRecentPlaces(), []);
  return { recent, clear };
}
