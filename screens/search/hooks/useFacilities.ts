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
      setLoading(false);
      return;
    }
    let alive = true;
    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`${API_BASE}/places/facilities?kind=${kind}&lat=${center.lat}&lng=${center.lng}&radius=${center.radius}`);
        if (!res.ok) throw new Error(`facilities ${res.status}`);
        const rows: Facility[] = await res.json();
        cache.set(key, rows);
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
