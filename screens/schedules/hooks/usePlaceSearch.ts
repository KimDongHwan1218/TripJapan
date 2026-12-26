import { useRef, useState } from "react";
import Constants from "expo-constants";
import { ENV } from "@/config/env";
import { CITY_META, type TripCity } from "@/constants/cities";
import { koreanizePlaces } from "@/utils/koreanize";

const API_BASE = ENV.API_BASE_URL;
const MAPS_KEY = (Constants.expoConfig?.extra?.MAPS_PLATFORM_API_KEY as string) ?? "";

export type Place = {
  // 우리 DB의 places.id / 지도 롱프레스 "tap-…" / 구글 자동완성 "gpred-…"(좌표 없음 → resolvePlace로 채움) / 구글 장소 "google-…"
  id: number | string;
  name: string;
  latitude: number;
  longitude: number;
  address: string;
  category?: string | null;
  thumbnail_url: string | null;
  avg_rating?: number | null;
  review_count?: number;
  source?: "tabi" | "google"; // 검색 결과 출처(목록에서 구분 표시용)
  kind?: "hotel" | "station" | "food" | "place"; // 아이콘용(구글 types 기준)
  original_name?: string | null; // 한글 이름을 앞에 쓸 때 원어 이름
};

// 구글 요청 시간 제한(2026-12-26 코드 리뷰 1번): utils/fetchTimeout은 우리 서버 주소에만 걸리고 안드로이드 기본은 무제한이라,
// 망이 멈추면 검색 스피너가 안 끝나고 [추가]를 누른 뒤 addingRef가 true로 남아 다른 [추가]가 화면을 나갈 때까지 먹통이었음
const GOOGLE_TIMEOUT_MS = 8000;
function googleFetch(url: string): Promise<Response> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), GOOGLE_TIMEOUT_MS);
  return fetch(url, { signal: ctrl.signal }).finally(() => clearTimeout(t));
}
// 구글 추천이 이미 왔으면 우리 서버(잠듦 30~60초)는 이만큼만 기다림(코드 리뷰 2번) — 구글이 비었으면 끝까지 기다림
const TABI_WAIT_WITH_GOOGLE_MS = 3000;

const isPrediction = (p: Place) => typeof p.id === "string" && p.id.startsWith("gpred-");

// 구글 types → 아이콘 종류
function kindOf(types: string[] = []): Place["kind"] {
  if (types.includes("lodging")) return "hotel";
  if (types.some((t) => t.includes("station") || t === "transit_station")) return "station";
  if (types.some((t) => ["restaurant", "food", "cafe", "bakery", "bar"].includes(t))) return "food";
  return "place";
}

function newSessionToken() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

// region(TripCity 키)을 주면 그 도시 장소만 검색 — 없으면 예전처럼 전국(교토 여행에 도쿄 장소가 섞이던 문제)
// 결과 = 우리 DB(타비, 한글 이름 먼저) + 구글 자동완성(한국어, 도시 반경).
// 구글을 붙인 이유(2026-10-29 사용자): 지도에 보이는 호텔이 검색엔 안 나옴(DB에 숙소가 거의 없음),
// 검색어 추천이 영어·일본어로만 뜸(DB 이름이 원어)
export function usePlaceSearch(region?: string) {
  const [results, setResults] = useState<Place[]>([]);
  const [searching, setSearching] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reqId = useRef(0);
  // 구글 자동완성은 "검색 세션"(입력~선택) 단위로 과금 — 선택(resolvePlace) 후 새 토큰
  const session = useRef(newSessionToken());

  const run = async (query: string, id: number) => {
    const meta = region ? CITY_META[region as TripCity] : undefined;
    const tabiReq = fetch(`${API_BASE}/places/search?q=${encodeURIComponent(query)}${region ? `&region=${encodeURIComponent(region)}` : ""}`)
      .then((r) => (r.ok ? r.json() : []))
      .then((data: any[]): Place[] =>
        (Array.isArray(data) ? data : []).map((p) => ({
          ...p,
          name: p.name_ko || p.name,
          original_name: p.name_ko ? p.name : null,
          source: "tabi" as const,
        }))
      )
      .catch(() => [] as Place[]);
    const googleReq: Promise<Place[]> = MAPS_KEY
      ? googleFetch(
          `https://maps.googleapis.com/maps/api/place/autocomplete/json?input=${encodeURIComponent(query)}&language=ko` +
            (meta ? `&location=${meta.center.lat},${meta.center.lng}&radius=30000&strictbounds=true` : "&components=country:jp") +
            `&sessiontoken=${session.current}&key=${MAPS_KEY}`
        )
          .then((r) => r.json())
          .then((j) => {
            // 키 제한·한도 초과(REQUEST_DENIED·OVER_QUERY_LIMIT)도 빈 목록이라 '결과 없음'과 구분이 안 됐음 — 로그로 남김(화면은 그대로 DB 결과)
            if (j?.status && j.status !== "OK" && j.status !== "ZERO_RESULTS") console.warn("[usePlaceSearch] 구글 자동완성", j.status, j.error_message ?? "");
            return j;
          })
          .then((j) =>
            (j?.predictions ?? []).slice(0, 6).map(
              (p: any): Place => ({
                id: `gpred-${p.place_id}`,
                name: p.structured_formatting?.main_text ?? p.description,
                address: p.structured_formatting?.secondary_text ?? "",
                latitude: NaN,
                longitude: NaN,
                thumbnail_url: null,
                source: "google",
                kind: kindOf(p.types),
              })
            )
          )
          .catch(() => [] as Place[])
      : Promise.resolve([]);

    const google = await googleReq;
    if (id !== reqId.current) return;
    const tabi = google.length
      ? await Promise.race([tabiReq, new Promise<Place[]>((r) => setTimeout(() => r([]), TABI_WAIT_WITH_GOOGLE_MS))])
      : await tabiReq;
    if (id !== reqId.current) return; // 그사이 더 새로운 검색이 시작됨 — 늦게 온 결과는 버림
    // 구글 결과를 위로 — DB의 name_ko는 기계 번역이라 "ロフト"·"記念碑"가 전부 "호텔 위치"로 들어간 경우가 있어
    // "호텔" 검색 맨 위가 엉뚱한 곳으로 채워졌음(2026-11-05 실기기). DB 결과는 같은 이름을 뺀 3개만 뒤에
    const seen = new Set(google.map((p) => p.name.replace(/\s/g, "")));
    // 구글이 충분히 찾았으면, 원어 이름엔 검색어가 없고 기계 번역(name_ko)으로만 걸린 DB 결과는 뺌
    const q = query.toLowerCase();
    const trustworthy = (t: Place) => google.length < 3 || !t.original_name || t.original_name.toLowerCase().includes(q);
    const merged = await koreanizePlaces([...google, ...tabi.filter((t) => !seen.has(t.name.replace(/\s/g, "")) && trustworthy(t)).slice(0, 3)]);
    if (id !== reqId.current) return;
    setResults(merged);
    setSearching(false);
  };

  // 글자마다 요청하지 않게 0.3초 모아서(구글 과금·목록 깜빡임) — 엔터(즉시)는 immediate
  const search = (query: string, opts?: { immediate?: boolean }) => {
    if (timer.current) clearTimeout(timer.current);
    const q = query.trim();
    if (q.length < 2) {
      reqId.current++;
      setResults([]);
      setSearching(false);
      return;
    }
    setSearching(true);
    const id = ++reqId.current;
    if (opts?.immediate) run(q, id);
    else timer.current = setTimeout(() => run(q, id), 300);
  };

  const clear = () => {
    if (timer.current) clearTimeout(timer.current);
    reqId.current++;
    setResults([]);
    setSearching(false);
  };

  // 자동완성 결과는 좌표가 없어서 고를 때 상세(Place Details)로 좌표·주소를 받음. 나머지는 그대로 반환
  const resolvePlace = async (place: Place): Promise<Place | null> => {
    if (!isPrediction(place)) return (await koreanizePlaces([place]))[0];
    const placeId = String(place.id).slice("gpred-".length);
    try {
      const r = await googleFetch(
        `https://maps.googleapis.com/maps/api/place/details/json?place_id=${placeId}&fields=name,geometry,formatted_address,types&language=ko&sessiontoken=${session.current}&key=${MAPS_KEY}`
      );
      const j = await r.json();
      const d = j?.result;
      if (!d?.geometry?.location) return null;
      const [resolved] = await koreanizePlaces([
        {
          id: `google-${placeId}`,
          name: d.name ?? place.name,
          address: d.formatted_address ?? place.address,
          latitude: d.geometry.location.lat,
          longitude: d.geometry.location.lng,
          thumbnail_url: null,
          source: "google" as const,
          kind: kindOf(d.types),
        },
      ]);
      return resolved;
    } catch {
      return null;
    } finally {
      session.current = newSessionToken();
    }
  };

  return { results, searching, search, clear, resolvePlace };
}

// 지도의 장소 아이콘을 눌렀을 때: 지도가 주는 이름은 일본어일 수 있어 한국어 상세를 다시 받음
export async function poiDetails(placeId: string): Promise<{ name: string; address: string } | null> {
  if (!MAPS_KEY) return null;
  try {
    const r = await googleFetch(`https://maps.googleapis.com/maps/api/place/details/json?place_id=${placeId}&fields=name,formatted_address&language=ko&key=${MAPS_KEY}`);
    const d = (await r.json())?.result;
    if (!d?.name) return null;
    return (await koreanizePlaces([{ name: d.name as string, address: (d.formatted_address ?? "") as string }]))[0];
  } catch {
    return null;
  }
}

type ReverseGeocodeResult = { name: string; address: string; placeId: number | string };

// 지도를 길게 눌러 좌표만 있을 때 그 위치의 실제 지명을 찾아준다. 3단계로 시도:
// 1) 우리 DB에서 가장 가까운 장소(반경 50m 이내, 무료·큐레이션된 데이터 우선)
// 2) 없으면 Google Places 근처 검색으로 실제 장소명을 찾음(반경 80m)
// 3) 그마저 없으면 역지오코딩으로 최소한 주소 텍스트라도 채움
// 셋 다 실패해야만 호출부가 "선택한 위치"라는 일반 텍스트로 남겨둠 — 예전엔 1번만
// 시도해서 우리 DB에 없는 곳은 전부 "선택한 위치"로만 떠서 어디인지 알 수가 없었음
const AREA_TYPES = new Set(["locality", "political", "sublocality", "sublocality_level_1", "sublocality_level_2", "neighborhood", "colloquial_area", "administrative_area_level_1", "administrative_area_level_2", "country", "postal_code"]);

// 좌표 근처의 실제 장소(공원·가게·역 등). 가까운 범위부터 넓혀 가며 찾음
// 장소가 없으면 구·동 이름이라도 남김(area) — "선택한 위치"보다 어디인지 알 수 있음
async function nearbyPlace(latitude: number, longitude: number): Promise<{ place: ReverseGeocodeResult | null; area: ReverseGeocodeResult | null }> {
  let area: ReverseGeocodeResult | null = null;
  if (!MAPS_KEY) return { place: null, area };
  for (const radius of [80, 300]) {
    try {
      const res = await googleFetch(
        `https://maps.googleapis.com/maps/api/place/nearbysearch/json?location=${latitude},${longitude}&radius=${radius}&key=${MAPS_KEY}&language=ko`
      );
      const data = await res.json();
      const hit = (data?.results ?? []).find((r: any) => !(r.types ?? []).every((x: string) => AREA_TYPES.has(x)));
      if (hit?.name) return { place: { name: hit.name, address: hit.vicinity ?? "", placeId: `google-${hit.place_id}` }, area };
      const first = data?.results?.[0];
      if (first?.name && !area) area = { name: first.name, address: first.vicinity ?? "", placeId: `google-${first.place_id}` };
    } catch (err: any) {
      console.error("[reverseGeocode] Places 근처 검색 실패:", err?.message);
    }
  }
  return { place: null, area };
}

export async function reverseGeocode(latitude: number, longitude: number): Promise<ReverseGeocodeResult | null> {
  const found = await findPlaceAt(latitude, longitude);
  return found ? (await koreanizePlaces([found]))[0] : null;
}

async function findPlaceAt(latitude: number, longitude: number): Promise<ReverseGeocodeResult | null> {
  // 구글 장소를 먼저 — 우리 DB는 범위가 좁고, 구글 결과의 맨 앞은 흔히 "후쿠오카시" 같은 행정구역이라 걸러야 함
  const { place: google, area } = await nearbyPlace(latitude, longitude);
  if (google) return google;

  try {
    const res = await fetch(`${API_BASE}/places/nearest?lat=${latitude}&lng=${longitude}`);
    if (res.ok) {
      const data = await res.json();
      if (data.place) {
        return { name: data.place.name_ko || data.place.name, address: data.place.address, placeId: data.place.id };
      }
    }
  } catch (err: any) {
    console.error("[reverseGeocode] DB 조회 실패:", err?.message);
  }

  if (!MAPS_KEY) return null;

  try {
    const geoRes = await googleFetch(
      `https://maps.googleapis.com/maps/api/geocode/json?latlng=${latitude},${longitude}&key=${MAPS_KEY}&language=ko`
    );
    const geoData = await geoRes.json();
    const first = geoData?.results?.[0];
    if (first?.formatted_address) {
      const address = first.formatted_address.replace(/^일본\s*/, "");
      return {
        name: address,
        address,
        placeId: `geo-${latitude}-${longitude}`,
      };
    }
  } catch (err: any) {
    console.error("[reverseGeocode] 역지오코딩 실패:", err?.message);
  }

  return area;
}
