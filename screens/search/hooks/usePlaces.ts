import { useCallback, useEffect, useRef, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { ENV } from "@/config/env";
import { supabase } from "@/utils/supabaseClient";
import { mapYoutuberCategoryToAppCategory } from "../utils/mapYoutuberCategory";
import type { BadgeType } from "../types";
import { CITY_META, type TripCity } from "@/constants/cities";
import { withPlaceImage } from "@/utils/placeImage";
import { distanceKm } from "@/domain/geo";
import { ANON_VIEWER, usePlaceViewer, viewerHeaders, type PlaceViewer } from "./placeViewer";
import { onPlaceListCacheClear } from "@/hooks/placeCacheBus";

const API_BASE = ENV.API_BASE_URL;
const PAGE_SIZE = 30;

export type Place = {
  id: number | string;
  name: string;
  name_ko?: string | null;
  address: string;
  category: string | null;
  thumbnail_url: string;
  avg_rating?: number | null;
  review_count?: number | null; // 서버 /places 목록이 줌(대부분 0) — 카테고리 지도 카드에 '리뷰 N'(2026-12-03 정보 구조)
  latitude?: number | null;
  longitude?: number | null;
  badges?: BadgeType[];
  source?: "youtuber";
  // 서버 여행 맥락(#528): 로그인 + 여행 일정이 있을 때만 옴. near_m = 가장 가까운 내 일정 장소까지 m, scheduled = 이미 일정에 담은 곳
  near_m?: number | null;
  scheduled?: boolean | null;
};

// 유튜버 추천은 우리 서버를 거치지 않아 지역 필터가 없었음 → 후쿠오카 목록에 오사카 맛집이 섞였음(2026-11-16 실기기).
// 도시를 고른 경우 도시 중심에서 40km 안만(CITY_META가 좌표 단일 출처)
const YOUTUBER_RADIUS_KM = 40;

// 유튜버 추천 표는 조건 없이 통째로 받는데, 검색 지도가 "이 지역 다시 찾기"·검색어 입력마다 다시 받았음(2026-12-02 코드 리뷰).
// 한 번 받은 행을 10분 동안 재사용하고 카테고리·지역·검색어 필터는 앱에서. 실패는 캐시하지 않음
const YOUTUBER_TTL_MS = 10 * 60 * 1000;
let youtuberRows: { at: number; rows: Promise<Record<string, unknown>[]> } | null = null;
function loadYoutuberRows(): Promise<Record<string, unknown>[]> {
  if (youtuberRows && Date.now() - youtuberRows.at < YOUTUBER_TTL_MS) return youtuberRows.rows;
  const rows = Promise.resolve(
    supabase.from("youtuber_places").select("id, name, address, category, thumbnail_url, latitude, longitude, info")
  ).then(({ data, error }) => {
    if (error) {
      console.error("youtuber_places fetch 실패", error);
      if (youtuberRows?.rows === rows) youtuberRows = null;
      return [];
    }
    return (data ?? []) as Record<string, unknown>[];
  });
  youtuberRows = { at: Date.now(), rows };
  return rows;
}

export async function fetchYoutuberPlaces(selectedCategory: string, query: string, region = ""): Promise<Place[]> {
  const center = region ? CITY_META[region as TripCity]?.center : null;
  const data = await loadYoutuberRows();

  return data
    .map((row) => ({
      id: row.id as string,
      name: row.name as string,
      address: (row.address as string) ?? "",
      category: mapYoutuberCategoryToAppCategory(row.category as string | null),
      thumbnail_url: (row.thumbnail_url as string) ?? "",
      latitude: row.latitude as number | null,
      longitude: row.longitude as number | null,
      info: (row.info as string) ?? "",
      badges: ["YOUTUBER_PICK"] as BadgeType[],
      source: "youtuber" as const,
    }))
    .filter((p) => !selectedCategory || p.category === selectedCategory)
    .filter((p) => !center || (p.latitude != null && p.longitude != null && distanceKm({ latitude: center.lat, longitude: center.lng }, { latitude: p.latitude, longitude: p.longitude }) <= YOUTUBER_RADIUS_KM))
    .filter((p) => {
      if (!query) return true;
      const q = query.toLowerCase();
      return p.name.toLowerCase().includes(q) || p.info.toLowerCase().includes(q);
    });
}

async function fetchPlacesPage(
  selectedCategory: string,
  query: string,
  offset: number,
  region: string,
  viewer: PlaceViewer = ANON_VIEWER
): Promise<Place[]> {
  const params = new URLSearchParams();
  if (selectedCategory) params.append("category", selectedCategory);
  if (query) params.append("keyword", query);
  if (region) params.append("region", region);
  params.append("limit", String(PAGE_SIZE));
  params.append("offset", String(offset));

  try {
    const res = await fetch(`${API_BASE}/places?${params.toString()}`, { headers: viewerHeaders(viewer) });
    const data = await res.json();
    return Array.isArray(data) ? data.map(withPlaceImage) : [];
  } catch (err) {
    console.error("places fetch 실패", err);
    return [];
  }
}

// 첫 페이지 캐시 — 카테고리를 누를 때마다 서버를 0.8~1.5초 기다리며 빈 화면이 됐음(2026-11-05 사용자).
// 받아 둔 게 있으면 즉시 보여주고, 오래됐으면(1분) 뒤에서 조용히 갱신
const FIRST_PAGE_TTL = 60 * 1000;
const firstPage = new Map<string, { places: Place[]; apiCount: number; at: number }>();
const pending = new Map<string, Promise<void>>();
const placesKey = (category: string, query: string, region: string) => `${category}|${query}|${region}`;
// 메모리 캐시 키엔 사용자 id(비로그인 'anon')도 — 로그인하면 서버가 관심사로 순서를 바꿈(placeViewer.ts).
// 기기 저장본(아래 SAVED_PREFIX)도 같은 키 — 응답에 개인화 순서·일정 표시(scheduled·near_m)까지 담길 수 있어
// 사용자 id가 없으면 계정을 바꾼 뒤 잠깐 앞사람 일정 표시가 보였음(리뷰)
export const cacheKey = (category: string, query: string, region: string, userId = ANON_VIEWER.userId) =>
  `${userId}|${placesKey(category, query, region)}`;

// 비운 횟수 — 비우기 전에 나간 첫 페이지 요청이 늦게 와서 옛 순서를 '새것'으로 저장하지 않게
let generation = 0;
// 일정·즐겨찾기가 바뀌면 그 사람 키를 비움(hooks/placeCacheBus.ts) — 안 비우면 1분 동안 방금 담은 곳이 그대로 위.
// 기기 저장본은 그대로 둠(읽으면 오래됨(at 0)으로 보고 바로 새로 받음)
export function clearPlacesCache(userId?: string) {
  generation++;
  for (const m of [firstPage, pending] as Map<string, unknown>[]) {
    for (const k of [...m.keys()]) if (userId == null || k.startsWith(`${userId}|`)) m.delete(k);
  }
}
onPlaceListCacheClear(clearPlacesCache);

// 기기 저장본 — 앱을 새로 켜면 메모리 캐시가 비어 잠든 서버(30~60초) 동안 홈 타비PICK이 빈 줄이었음
// (코드 리뷰 11회차 '앱 용량·시작 속도' 5번). 검색어 없는 첫 페이지만 저장하고, 읽은 값은 오래된 것으로 표시(at 0)해 바로 새로 받음.
// 사용자별 키라 로그아웃 때 지우지 않아도 다른 계정엔 안 보임
// v2: 키에 사용자 id를 넣으며 올림 — v1(사람 구분 없음) 저장본은 안 읽음
const SAVED_PREFIX = "@places_first_v2:";
async function readSaved(key: string): Promise<{ places: Place[]; apiCount: number; at: number } | null> {
  try {
    const raw = await AsyncStorage.getItem(SAVED_PREFIX + key);
    const v = raw ? JSON.parse(raw) : null;
    return v && Array.isArray(v.places) && v.places.length ? { places: v.places, apiCount: Number(v.apiCount) || 0, at: 0 } : null;
  } catch {
    return null;
  }
}

async function loadFirstPage(category: string, query: string, region: string, viewer: PlaceViewer) {
  const key = cacheKey(category, query, region, viewer.userId);
  const running = pending.get(key);
  if (running) return running; // 같은 키 요청이 겹치면 한 번만
  const gen = generation;
  const job = (async () => {
    const [apiPlaces, youtuberPlaces] = await Promise.all([
      fetchPlacesPage(category, query, 0, region, viewer),
      fetchYoutuberPlaces(category, query, region),
    ]);
    // 서버가 깨어나는 중이라 빈 결과가 온 걸 캐시하면 1분간 빈 화면이 됨 — 결과가 있을 때만 저장.
    // 빈 결과(실패 포함)면 예전 값을 지우지 않고 둠 — 지우면 보이던 목록이 실패 한 번에 빈 화면이 됐음(22회차)
    if (apiPlaces.length || youtuberPlaces.length) {
      // 그새 캐시를 비웠으면 옛 순서라 '오래됨'(at 0)으로 넣음 — 버리면 기다리던 화면이 빈 목록이 되고, 오래됨이면 다음에 바로 새로 받음
      const hit = { places: [...apiPlaces, ...youtuberPlaces], apiCount: apiPlaces.length, at: gen === generation ? Date.now() : 0 };
      firstPage.set(key, hit);
      if (!query) AsyncStorage.setItem(SAVED_PREFIX + key, JSON.stringify(hit)).catch(() => {});
    }
  })().finally(() => {
    if (pending.get(key) === job) pending.delete(key);
  });
  pending.set(key, job);
  return job;
}

// 장소가 13만 건이 넘어서 한 번에 다 불러올 수 없음 — 페이지 단위로 불러오고
// 스크롤이 끝에 닿으면 loadMore()로 다음 페이지를 이어붙임
export function usePlaces(selectedCategory: string, query: string, region = "", skip = false) {
  const viewer = usePlaceViewer();
  const [places, setPlaces] = useState<Place[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);

  const offsetRef = useRef(0);
  const requestIdRef = useRef(0);

  const loadPage = useCallback(
    async (reset: boolean, force = false) => {
      if (skip) return;
      const requestId = ++requestIdRef.current;
      const offset = reset ? 0 : offsetRef.current;

      if (reset) {
        // 더 받는 중에 카테고리·검색어가 바뀌면 그 응답은 아래 requestId 검사로 버려지는데, 버려지는 쪽이 setLoadingMore(false)를
        // 못 불러 loadingMore가 true로 남았음 → loadMore가 영영 막혀 무한 스크롤이 멈췄음. 새로 받기 시작할 때 풀어 둠
        setLoadingMore(false);
        const key = cacheKey(selectedCategory, query, region, viewer.userId);
        const show = (hit: { places: Place[]; apiCount: number }) => {
          setPlaces(hit.places);
          offsetRef.current = hit.apiCount;
          setHasMore(hit.apiCount === PAGE_SIZE);
          setLoading(false);
        };
        let cached = firstPage.get(key);
        if (cached) {
          show(cached);
          if (Date.now() - cached.at < FIRST_PAGE_TTL && !force) return;
        } else {
          setLoading(true);
          setPlaces([]); // 카테고리 화면은 빈 목록일 때 스켈레톤을 보여줌
          setHasMore(true);
          if (!query) {
            const saved = await readSaved(key);
            if (requestId !== requestIdRef.current) return;
            // 저장본을 읽는 사이 서버 응답이 먼저 왔으면 그걸 씀
            if (saved && !firstPage.has(key)) {
              firstPage.set(key, saved);
              cached = saved;
              show(saved);
              // 저장본을 보이는 동안엔 더 받기를 막음 — 잠든 서버 동안 끝까지 스크롤하면 loadMore가 requestId를 올려
              // 기다리던 첫 페이지 응답이 버려지고 옛 저장본이 남았음(23회차 리뷰). 새 응답이 오면 show(fresh)가 다시 계산
              setHasMore(false);
            }
          }
        }
        await loadFirstPage(selectedCategory, query, region, viewer);
        if (requestId !== requestIdRef.current) return; // 그새 다른 요청으로 대체됨 — 무시
        const fresh = firstPage.get(key);
        if (fresh) {
          if (fresh !== cached) show(fresh);
        } else {
          setPlaces([]);
          setHasMore(false);
          setLoading(false);
        }
        return;
      }

      setLoadingMore(true);
      const apiPlaces = await fetchPlacesPage(selectedCategory, query, offset, region, viewer);
      if (requestId !== requestIdRef.current) return; // 그새 다른 요청으로 대체됨 — 무시

      setPlaces((prev) => [...prev, ...apiPlaces]);
      offsetRef.current = offset + apiPlaces.length;
      setHasMore(apiPlaces.length === PAGE_SIZE);
      setLoadingMore(false);
    },
    [selectedCategory, query, region, skip, viewer]
  );

  useEffect(() => {
    loadPage(true);
    // 로그인·로그아웃·계정 전환(viewer)도 새로 받음 — 캐시 키가 사람별이라 안 받으면 앞사람 목록이 남음
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCategory, query, region, skip, viewer]);

  const loadMore = useCallback(() => {
    if (loading || loadingMore || !hasMore) return;
    loadPage(false);
  }, [loading, loadingMore, hasMore, loadPage]);

  return { places, loading, loadingMore, hasMore, loadMore, refresh: () => loadPage(true, true) };
}
