import { useCachedQuery } from "@/hooks/useCachedQuery";
import { ENV } from "@/config/env";

const API_BASE = ENV.API_BASE_URL;

type Grade = "A" | "B" | "C" | "D";

export type AnimeSpot = {
  id: number;
  place_id: number | null; // 즐겨찾기용 places 행(서버 scripts/syncAnimePlaces.js)
  spot_id: string | null;
  name: string;
  theme_tags: string | null;
  detail_tags: string | null;
  latitude: number;
  longitude: number;
  description: string | null;
  scene_reference: string | null;
  source_url: string | null;
  cross_check_url: string | null;
  verification_grade: Grade | null;
  coordinate_status: string | null;
  photo_rights_status: string | null;
};

// 원본 CSV '발견출처'에 주소 두 개가 " ; "로 붙은 줄이 있음(11곳, 예: anime-tourism.jp …/19-4/ ; …/19-58/) →
// 그대로 Linking.openURL에 넘기면 열리지 않아 '출처 보기'를 눌러도 "열 수 없어요"만 떴음(2026-12-21 버그 찾기 30차).
// 첫 번째 http(s) 주소만 씀. 주소가 없으면 null(링크를 안 그림)
export function firstUrl(v: string | null | undefined): string | null {
  if (!v) return null;
  return v.split(/[\s;,|]+/).find((p) => /^https?:\/\//i.test(p)) ?? null;
}

export type AnimeSpotsResult = { spots: AnimeSpot[]; cover: string };

// 작품 하나의 성지 목록 — 상세 화면과 목록의 "전부 저장"이 같이 씀.
// 예전엔 두 화면이 따로 요청했고 상세는 res.ok를 안 봐서 서버 오류(콜드스타트 502 등)도 "0곳"으로 보였음(2026-12-02 코드 리뷰)
export async function fetchAnimeSpots(titleId: number | string): Promise<AnimeSpotsResult> {
  const res = await fetch(`${API_BASE}/anime-pilgrimage/titles/${titleId}/spots`);
  if (!res.ok) throw new Error(`성지 목록 ${res.status}`);
  const data = await res.json();
  const spots: AnimeSpot[] = Array.isArray(data?.spots)
    ? data.spots.map((sp: AnimeSpot) => ({ ...sp, source_url: firstUrl(sp.source_url), cross_check_url: firstUrl(sp.cross_check_url) }))
    : [];
  return { spots, cover: data?.title?.cover_image_url ?? "" };
}

// 같은 작품을 다시 열면 메모리 캐시로 바로 보임(성지 데이터는 자주 안 바뀜)
export function useAnimeSpots(titleId: number | string) {
  return useCachedQuery<AnimeSpotsResult>(`anime-spots::${titleId}`, () => fetchAnimeSpots(titleId));
}
