import { distanceKm } from "@/domain/geo";

// 둘러보기 지도 목록의 정렬 칩("추천순 ▾", docs/research/korean-app-feel.md 칩 필터).
// 서버 GET /places는 정렬 인자가 없음 — 지도 영역 조회는 서버 rankPlaces 점수순(ranking.md 1단계) 한 가지만 줌.
// 그래서 '추천순' = 서버가 준 순서 그대로, '거리순' = 받은 목록(지도 영역 안 전부, 페이지 없음)을 내 위치 기준으로 다시 줄 세움.
// 별점순·리뷰 많은순은 서버가 영역 후보를 점수로 먼저 자르므로(상위 limit개) 앱에서 다시 세우면 "그 지역 별점 1위"가 아니게 됨 → 서버 지원 전엔 안 둠
export type PlaceSort = "recommended" | "distance";

export const PLACE_SORTS: { key: PlaceSort; label: string }[] = [
  { key: "recommended", label: "추천순" },
  { key: "distance", label: "거리순" },
];

export const sortLabel = (k: PlaceSort) => PLACE_SORTS.find((x) => x.key === k)?.label ?? "추천순";

type Pt = { latitude?: number | null; longitude?: number | null };
type Me = { latitude: number; longitude: number } | null;

// 거리순을 보여 줄지 — 내 위치가 있고 목록에 300km 안쪽 장소가 하나라도 있을 때만.
// 한국에서 도쿄 지도를 보면 모든 곳이 1,000km대라 거리순이 뜻이 없음(카드 메타도 300km 넘으면 거리를 안 씀)
export const NEAR_KM = 300;
export function canSortByDistance(list: Pt[], me: Me): boolean {
  if (!me) return false;
  return list.some((p) => p.latitude != null && p.longitude != null && distanceKm(me, { latitude: p.latitude, longitude: p.longitude }) <= NEAR_KM);
}

// 거리순은 내 위치가 있어야 함 — 없으면 추천순 그대로. 좌표 없는 곳은 맨 뒤(서로는 원래 순서)
export function sortPlaces<T extends Pt>(list: T[], sort: PlaceSort, me: Me): T[] {
  if (sort !== "distance" || !me) return list;
  const d = (p: T) => (p.latitude == null || p.longitude == null ? Infinity : distanceKm(me, { latitude: p.latitude, longitude: p.longitude }));
  return list
    .map((p, i) => ({ p, i, km: d(p) }))
    .sort((a, b) => (a.km === b.km ? a.i - b.i : a.km - b.km))
    .map((x) => x.p);
}
