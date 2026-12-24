import { useEffect, useState } from "react";
import { fetchYoutuberPlaces, type Place } from "@/screens/search/hooks/usePlaces";
import { hasJapanese } from "@/utils/korean";
import { photoUrl } from "@/utils/photoUrl";

// 홈 '유튜버 PICK' 가로 줄 — 검색 지도가 쓰는 youtuber_places 조회(fetchYoutuberPlaces, 10분 캐시)를 그대로 씀.
// 여행이 있으면 그 도시 40km 안만, 없으면 전체. 일본어 이름은 빼고(DESIGN.md 일본어 금지) 사진 있는 곳 먼저 8개.
// 실패는 fetchYoutuberPlaces가 빈 배열로 돌려줌 → 줄 자체를 숨김(빈 자리 안내 없음)
export function useYoutuberPicks(region = "") {
  const [places, setPlaces] = useState<Place[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let alive = true;
    setLoading(true);
    fetchYoutuberPlaces("", "", region)
      .catch(() => [] as Place[])
      .then((rows) => {
        if (!alive) return;
        setPlaces(
          rows
            .filter((pl) => !hasJapanese(pl.name_ko || pl.name))
            .sort((a, b) => Number(!!photoUrl(b.thumbnail_url)) - Number(!!photoUrl(a.thumbnail_url)))
            .slice(0, 8),
        );
        setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [region]);
  return { places, loading };
}
