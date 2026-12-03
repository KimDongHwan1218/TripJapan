import { useCachedQuery } from "@/hooks/useCachedQuery";
import { ENV } from "@/config/env";

const API_BASE = ENV.API_BASE_URL;

export type AnimeTitle = {
  id: number;
  title: string;
  cover_image_url: string | null;
  spot_count: number;
};

// 작품 목록은 자주 안 바뀌니 메모리 캐시(useCachedQuery) 한 칸 — 예전엔 화면에 들어올 때마다 다시 받았고,
// res.ok를 안 봐서 서버 오류(콜드스타트 502 등)도 "등록된 애니 성지가 없어요"로 보였음(2026-12-02 코드 리뷰)
async function fetchAnimeTitles(): Promise<AnimeTitle[]> {
  const res = await fetch(`${API_BASE}/anime-pilgrimage/titles`);
  if (!res.ok) throw new Error(`작품 목록 ${res.status}`);
  const data = await res.json();
  return Array.isArray(data) ? data : [];
}

export function useAnimeTitles(skip: boolean) {
  const { data, loading, error, refresh } = useCachedQuery("anime-titles", fetchAnimeTitles, { skip });
  return { titles: data ?? [], loading, error, refresh };
}
