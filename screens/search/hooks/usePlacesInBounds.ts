import { useEffect, useState } from "react";
import { ENV } from "@/config/env";
import { fetchYoutuberPlaces, type Place } from "./usePlaces";

// 검색 지도(3차 시안): 지도 화면 영역 안의 장소. 서버 GET /places?minLat…(사진 있는 곳 먼저) + 유튜버 추천(앱이 Supabase로 직접).
// 영역은 "이 지역 다시 찾기"를 눌렀을 때만 바뀜 — 지도를 끌 때마다 다시 부르면 핀이 계속 깜빡임
export type Bounds = { minLat: number; maxLat: number; minLng: number; maxLng: number };
const LIMIT = 150;

const inBox = (b: Bounds) => (p: Place) =>
  p.latitude != null && p.longitude != null && p.latitude >= b.minLat && p.latitude <= b.maxLat && p.longitude >= b.minLng && p.longitude <= b.maxLng;

export function usePlacesInBounds(bounds: Bounds | null, category: string, query: string) {
  const [places, setPlaces] = useState<Place[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const key = bounds ? `${bounds.minLat.toFixed(4)},${bounds.maxLat.toFixed(4)},${bounds.minLng.toFixed(4)},${bounds.maxLng.toFixed(4)}|${category}|${query}` : "";

  useEffect(() => {
    if (!bounds) return;
    let alive = true;
    setLoading(true);
    setError(false);
    const p = new URLSearchParams({ limit: String(LIMIT), minLat: String(bounds.minLat), maxLat: String(bounds.maxLat), minLng: String(bounds.minLng), maxLng: String(bounds.maxLng) });
    if (category) p.set("category", category);
    if (query) p.set("keyword", query);
    Promise.all([
      fetch(`${ENV.API_BASE_URL}/places?${p}`).then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status))))),
      fetchYoutuberPlaces(category, query).catch(() => [] as Place[]),
    ])
      .then(([api, yt]: [Place[], Place[]]) => {
        if (!alive) return;
        // 유튜버 추천(사진 있음)을 앞에
        setPlaces([...yt.filter(inBox(bounds)), ...(Array.isArray(api) ? api : [])]);
      })
      .catch(() => alive && setError(true))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return { places, loading, error };
}
