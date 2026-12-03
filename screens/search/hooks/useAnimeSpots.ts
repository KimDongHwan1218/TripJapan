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

export type AnimeSpotsResult = { spots: AnimeSpot[]; cover: string };

// 작품 하나의 성지 목록 — 상세 화면과 목록의 "전부 저장"이 같이 씀.
// 예전엔 두 화면이 따로 요청했고 상세는 res.ok를 안 봐서 서버 오류(콜드스타트 502 등)도 "0곳"으로 보였음(2026-12-02 코드 리뷰)
export async function fetchAnimeSpots(titleId: number | string): Promise<AnimeSpotsResult> {
  const res = await fetch(`${API_BASE}/anime-pilgrimage/titles/${titleId}/spots`);
  if (!res.ok) throw new Error(`성지 목록 ${res.status}`);
  const data = await res.json();
  return { spots: Array.isArray(data?.spots) ? data.spots : [], cover: data?.title?.cover_image_url ?? "" };
}

// 같은 작품을 다시 열면 메모리 캐시로 바로 보임(성지 데이터는 자주 안 바뀜)
export function useAnimeSpots(titleId: number | string) {
  return useCachedQuery<AnimeSpotsResult>(`anime-spots::${titleId}`, () => fetchAnimeSpots(titleId));
}
