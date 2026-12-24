import { useEffect, useState } from "react";
import { ENV } from "@/config/env";
import { useCachedQuery } from "@/hooks/useCachedQuery";
import type { TripCity } from "@/constants/cities";
import type { ToneKey } from "@/styles/tones";

const API_BASE = ENV.API_BASE_URL;

// 편의시설(코인락커·충전 등)은 places에 들어 있고, 종류 목록은 서버(config/facilityKinds.js)가 내려줌.
// 앱에 종류를 적어 두지 않음 — 새 CSV가 추가돼도 앱을 다시 빌드할 필요가 없게.
export type FacilityKind = { key: string; label: string; icon: string; tone: ToneKey; count: number; cities?: TripCity[] };

export type Facility = {
  id: number;
  name: string;
  name_ko: string | null;
  address: string;
  description: string;
  latitude: number;
  longitude: number;
  distance_m: number;
  info?: { label: string; value: string }[]; // 요금·운영 시간 등(서버 listInfo — 코인락커는 원본에 없어 빈 배열)
};

export type MapCenter = { lat: number; lng: number; radius: number };

export function useFacilityKinds() {
  return useCachedQuery<FacilityKind[]>("facility-kinds", async () => {
    const res = await fetch(`${API_BASE}/places/facilities/kinds`);
    if (!res.ok) throw new Error(`facility kinds ${res.status}`);
    return res.json();
  });
}

const DEBOUNCE_MS = 300; // 지도를 움직이는 동안 요청이 쏟아지지 않게
const cache = new Map<string, Facility[]>();
// 지도를 움직일 때마다 새 key가 생겨 상한 없이 쌓였음 — 오래된 것부터 버림(2026-12-02 오토파일럿)
const CACHE_MAX = 60;
function remember(key: string, rows: Facility[]) {
  cache.delete(key);
  cache.set(key, rows);
  if (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value as string);
}

export function useFacilities(kind: string | null, center: MapCenter | null) {
  const [items, setItems] = useState<Facility[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => setItems([]), [kind]); // 다른 종류의 목록이 잠깐 남아 보이지 않게

  useEffect(() => {
    if (!kind || !center) return;
    const key = `${kind}|${center.lat.toFixed(3)}|${center.lng.toFixed(3)}|${center.radius}`;
    const hit = cache.get(key);
    if (hit) {
      setItems(hit);
      setError(false); // 실패 뒤 캐시된 곳으로 옮기면 '불러오지 못했어요'가 목록 위에 계속 남았음
      setLoading(false);
      return;
    }
    let alive = true;
    setLoading(true);
    // 받기 시작할 때 이전 실패를 지움 — 예전엔 성공해야만 풀려서, 실패 뒤 '다시 시도'·종류 바꾸기·지도 옮기기로 다시 받는 동안에도
    // '불러오지 못했어요'가 그대로 떠 있었음(다른 종류를 눌러도 그 종류가 실패한 것처럼 보임, 29차 버그 찾기)
    setError(false);
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`${API_BASE}/places/facilities?kind=${kind}&lat=${center.lat}&lng=${center.lng}&radius=${center.radius}`);
        if (!res.ok) throw new Error(`facilities ${res.status}`);
        const rows: Facility[] = await res.json();
        remember(key, rows);
        if (alive) {
          setItems(rows);
          setError(false);
        }
      } catch (err) {
        console.error("facilities fetch 실패", err);
        if (alive) setError(true);
      } finally {
        if (alive) setLoading(false);
      }
    }, DEBOUNCE_MS);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [kind, center, retry]);

  return { items, loading, error, retry: () => setRetry((n) => n + 1) };
}
