import { CITY_META, DEFAULT_CITY, type TripCity } from "@/constants/cities";

// 둘러보기에서 볼 지역 정하기 — 허브·카테고리 지도·코인락커가 같은 규칙을 쓰도록 한 곳에.
// 예전엔 화면마다 "여행 도시 ?? 도쿄"를 따로 적어서, 여행이 없으면 어디서 들어가든 도쿄였음(2026-12-23 사용자
// "둘러보기 첫 화면이 도쿄만 되어있고", "관광 맛집 카페 들어가도 지금은 도쿄가 디폴트").
// 순서: 이번에 직접 고른 도시 > 여행 도시 > 지난번에 고른 도시(폰에 저장) > 도쿄.
// 서버는 여행 도시 값을 검사하지 않으므로 CITY_META에 없는 값은 건너뜀(표에 없으면 좌표를 못 찾아 화면이 죽었음, 29차 버그 찾기)
export const isTripCity = (c: unknown): c is TripCity => typeof c === "string" && Object.prototype.hasOwnProperty.call(CITY_META, c);

export function resolveExploreCity(opts: { picked?: unknown; tripCity?: unknown; saved?: unknown }): TripCity {
  for (const c of [opts.picked, opts.tripCity, opts.saved]) if (isTripCity(c)) return c;
  return DEFAULT_CITY;
}

// 고르는 순서 = CITY_META에 적힌 순서(도시 표가 단일 출처 — 화면에 도시 목록을 따로 두지 않음)
export const EXPLORE_CITIES: TripCity[] = Object.keys(CITY_META) as TripCity[];
