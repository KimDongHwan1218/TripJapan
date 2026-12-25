import { useCallback, useEffect, useRef, useState } from "react";
import type { Region } from "react-native-maps";
import { ENV } from "@/config/env";
import { cityRegion, DEFAULT_CITY, CITY_META, type TripCity } from "@/constants/cities";
import { withPlaceImage } from "@/utils/placeImage";
import { fetchYoutuberPlaces, type Place } from "./usePlaces";
import { ANON_VIEWER, usePlaceViewer, viewerHeaders, type PlaceViewer } from "./placeViewer";
import { onPlaceListCacheClear } from "@/hooks/placeCacheBus";

// 검색 지도(3차 시안): 지도 화면 영역 안의 장소. 서버 GET /places?minLat…(사진 있는 곳 먼저) + 유튜버 추천(앱이 Supabase로 직접).
// 영역은 "이 지역 다시 찾기"를 눌렀을 때만 바뀜 — 지도를 끌 때마다 다시 부르면 핀이 계속 깜빡임
export type Bounds = { minLat: number; maxLat: number; minLng: number; maxLng: number };
const LIMIT = 150;

export const toBounds = (r: Region): Bounds => ({
  minLat: r.latitude - r.latitudeDelta / 2,
  maxLat: r.latitude + r.latitudeDelta / 2,
  minLng: r.longitude - r.longitudeDelta / 2,
  maxLng: r.longitude + r.longitudeDelta / 2,
});

// 카테고리 지도를 처음 열 때 보이는 곳 — 도시 전체보다 조금 좁게(시내 중심이 보이는 정도).
// 홈 미리 받기와 화면이 같은 영역(= 같은 캐시 키)을 써야 미리 받은 게 쓰이므로 여기 하나로
export const categoryStartRegion = (city?: string | null): Region =>
  cityRegion(city && city in CITY_META ? (city as TripCity) : DEFAULT_CITY, 0.6);

const inBox = (b: Bounds) => (p: Place) =>
  p.latitude != null && p.longitude != null && p.latitude >= b.minLat && p.latitude <= b.maxLat && p.longitude >= b.minLng && p.longitude <= b.maxLng;

// 사용자 id(비로그인 'anon')도 키에 — 로그인하면 서버가 관심사로 순서를 바꾸므로 사람마다 결과가 다름(placeViewer.ts)
export const keyOf = (b: Bounds, category: string, query: string, userId = ANON_VIEWER.userId) =>
  `${userId}|${b.minLat.toFixed(4)},${b.maxLat.toFixed(4)},${b.minLng.toFixed(4)},${b.maxLng.toFixed(4)}|${category}|${query}`;

// 결과 캐시 — 홈이 다 뜬 뒤 미리 받아 두면 검색에서 '관광'을 눌렀을 때 바로 보임(2026-12-02 사용자 #17 반려:
// "미리 받아야 관광 눌렀을 때 쓸데없이 로딩 안 하지"). 예전 홈 미리 받기는 목록용 /places를 받아서 지도 화면이 못 썼음.
// 5분 지나면 다시 받음. 실패·빈 결과(잠든 서버가 깨는 중)는 저장하지 않음. 같은 키 요청이 겹치면 한 번만
const TTL_MS = 5 * 60 * 1000;
const done = new Map<string, { at: number; places: Place[] }>();
const running = new Map<string, Promise<Place[]>>();
// 비운 횟수 — 비우기 전에 나간 요청(일정에 담기 직전 받던 응답)이 늦게 와서 옛 순서를 '새것'으로 저장하지 않게
let generation = 0;

// 일정·즐겨찾기가 바뀌면 그 사람 키를 비움(hooks/placeCacheBus.ts) — 안 비우면 5분 동안 방금 담은 곳이 그대로 위
export function clearPlacesInBoundsCache(userId?: string) {
  generation++;
  for (const m of [done, running] as Map<string, unknown>[]) {
    for (const k of [...m.keys()]) if (userId == null || k.startsWith(`${userId}|`)) m.delete(k);
  }
}
onPlaceListCacheClear(clearPlacesInBoundsCache);

function load(b: Bounds, category: string, query: string, viewer: PlaceViewer): Promise<Place[]> {
  const key = keyOf(b, category, query, viewer.userId);
  const hit = done.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return Promise.resolve(hit.places);
  const r = running.get(key);
  if (r) return r;
  const p = new URLSearchParams({ limit: String(LIMIT), minLat: String(b.minLat), maxLat: String(b.maxLat), minLng: String(b.minLng), maxLng: String(b.maxLng) });
  if (category) p.set("category", category);
  if (query) p.set("keyword", query);
  const gen = generation;
  const job = Promise.all([
    fetch(`${ENV.API_BASE_URL}/places?${p}`, { headers: viewerHeaders(viewer) }).then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status))))),
    fetchYoutuberPlaces(category, query).catch(() => [] as Place[]),
  ])
    .then(([api, yt]: [Place[], Place[]]) => {
      // 유튜버 추천(사진 있음)을 앞에
      const places = [...yt.filter(inBox(b)), ...(Array.isArray(api) ? api.map(withPlaceImage) : [])];
      // 그새 캐시를 비웠으면 옛 순서라 '오래됨'(at 0)으로 — 핀은 보이되 다음에 열 때 새로 받음
      if (places.length) done.set(key, { at: gen === generation ? Date.now() : 0, places });
      return places;
    })
    .finally(() => {
      if (running.get(key) === job) running.delete(key);
    });
  running.set(key, job);
  return job;
}

// 홈에서 부름: 그 도시 카테고리 지도 첫 화면을 하나씩 차례로 미리 받기(한꺼번에 보내 서버를 붙잡지 않게)
// viewer는 화면(usePlacesInBounds)과 같아야 미리 받은 게 같은 캐시 키로 쓰임
export async function prefetchCategoryMaps(city: string | null | undefined, categories: string[], viewer: PlaceViewer = ANON_VIEWER) {
  const b = toBounds(categoryStartRegion(city));
  for (const c of categories) {
    try {
      await load(b, c, "", viewer);
    } catch {
      /* 미리 받기 실패는 조용히 — 화면을 열면 다시 받음 */
    }
  }
}

export function usePlacesInBounds(bounds: Bounds | null, category: string, query: string) {
  const viewer = usePlaceViewer();
  const key = bounds ? keyOf(bounds, category, query, viewer.userId) : "";
  const cached = key ? done.get(key) : undefined;
  const [places, setPlaces] = useState<Place[]>(cached?.places ?? []);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  // 마지막으로 그린 종류·검색어 — 영역만 바뀌면(이 지역 다시 찾기) 받는 동안 이전 핀을 두지만,
  // 종류·검색어가 바뀌면 지움. 안 지우면 '맛집'을 눌렀는데 관광 핀이 "맛집 30곳"으로 보였고,
  // 실패하면 그대로 남았음(20회차 버그 찾기)
  const shownWhat = useRef(`${category}|${query}`);
  // 실패한 뒤 다시 받기 — 예전엔 지도를 움직여야만('이 지역 다시 찾기') 다시 받을 수 있었음(21회차 점검표)
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  useEffect(() => {
    if (!bounds) return;
    let alive = true;
    const hit = done.get(key);
    const fresh = hit && Date.now() - hit.at < TTL_MS;
    const what = `${category}|${query}`;
    if (hit) setPlaces(hit.places);
    else if (shownWhat.current !== what) setPlaces([]);
    shownWhat.current = what;
    if (fresh) {
      setLoading(false);
      setError(false);
      return;
    }
    setLoading(!hit);
    setError(false);
    load(bounds, category, query, viewer)
      .then((p) => alive && setPlaces(p))
      // 받아 둔 게 없을 때 실패하면 남은 핀(이전 영역)도 지움 — '이 지역 다시 찾기'가 실패하면 옛 영역 핀이 "이 지역 N곳"으로
      // 남고 목록이 비지 않아 실패 안내·다시 시도가 안 보였음(53회차 버그 찾기)
      .catch(() => {
        if (!alive || hit) return;
        setPlaces([]);
        setError(true);
      })
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, attempt]);

  return { places, loading, error, retry };
}
