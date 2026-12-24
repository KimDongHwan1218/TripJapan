import { useState, useEffect, useCallback, useRef } from "react";
import { ENV } from "@/config/env";
import { withPlaceImage, type PhotoCredit } from "@/utils/placeImage";
import { supabase } from "@/utils/supabaseClient";
import { sessionFetch } from "@/utils/sessionFetch";

const API_BASE = ENV.API_BASE_URL;

export type Review = {
  id: number;
  user_id: string | null;
  rating: number;
  title: string | null;
  content: string;
  image_urls: string[];
  created_at: string;
  nickname: string | null;
  profile_image: string | null;
};

// places.extra — 편의시설 CSV 전용 정보. 서버 scripts/importFacilityCsv.js가 만듦(형식은 서버 docs/DB.md)
export type PlaceExtra = {
  label?: string;
  status?: string | null;
  info?: { label: string; value: string }[];
  coordinate_note?: string | null;
  checked_on?: string | null;
  sources?: string[];
};

export type PlaceDetail = {
  id: number | string;
  name: string;
  name_ko?: string | null;
  source?: string;
  extra?: PlaceExtra | null;
  address: string;
  description: string;
  thumbnail_url: string | null;
  images: string[];
  latitude: number | null;
  longitude: number | null;
  category: string | null;
  reviews: Review[];
  // 서버 사진이 없을 때 채운 위키미디어 공용 사진의 작가·라이선스(utils/placeImage) — 상세에 표시 의무
  photo_credit?: PhotoCredit;
};

export type YoutuberMeta = {
  youtuber: string;
  sourceVideoUrl: string | null;
  ratingNote: string | null;
};

export function usePlaceDetail(placeId: number | string, source?: "youtuber") {
  const [place, setPlace] = useState<PlaceDetail | null>(null);
  const [youtuberMeta, setYoutuberMeta] = useState<YoutuberMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  // 요청 번호 — 포커스 새로고침·리뷰 삭제 뒤 새로고침·다시 시도가 겹치면 먼저 보낸 응답이 늦게 와서
  // 새 응답을 덮을 수 있었음(2026-12-02 코드 리뷰). 마지막 요청만 반영, 화면을 떠난 뒤엔 반영 안 함
  const seq = useRef(0);
  useEffect(() => () => { seq.current = -1; }, []);
  // 지금 들고 있는 place가 어느 장소 것인지. 둘러보기 탭이 장소 상세 A에 있을 때 홈·일정의 '가볼 곳' 사진을 누르면
  // 같은 화면이 params만 B로 바뀌는데(같은 이름 화면이면 navigate가 새로 쌓지 않음), place는 A 그대로라 B를 받는 동안 —
  // 받기가 실패하면 계속 — A의 이름·사진이 보이면서 하트·리뷰 삭제는 B(placeId)로 나갔음(17차 버그 찾기) → 장소가 바뀌면 비움
  const loadedFor = useRef<string | null>(null);
  const fetchPlaceDetail = useCallback(async () => {
    const my = ++seq.current;
    const stale = () => my !== seq.current;
    const key = `${source ?? ""}:${placeId}`;
    if (loadedFor.current !== key) {
      loadedFor.current = key;
      setPlace(null);
      setYoutuberMeta(null);
    }
    setLoading(true);
    setError(false);
    try {
      if (source === "youtuber") {
        const { data, error: sbError } = await supabase
          .from("youtuber_places")
          .select(
            "id, name, address, latitude, longitude, category, info, thumbnail_url, youtuber, rating_note, source_video_url"
          )
          .eq("id", placeId)
          .single();
        if (sbError) throw sbError;
        if (stale()) return;

        setPlace({
          id: data.id,
          name: data.name,
          address: data.address ?? "",
          description: data.info ?? "",
          thumbnail_url: data.thumbnail_url ?? "",
          images: [],
          latitude: data.latitude,
          longitude: data.longitude,
          category: data.category,
          reviews: [],
        });
        setYoutuberMeta({
          youtuber: data.youtuber,
          sourceVideoUrl: data.source_video_url,
          ratingNote: data.rating_note,
        });
      } else {
        const res = await sessionFetch(`${API_BASE}/places/${placeId}`);
        if (!res.ok) throw new Error(`장소 조회 실패: ${res.status}`);
        const data = await res.json();
        if (stale()) return;
        setPlace(withPlaceImage({ ...data, images: data.images ?? [], reviews: data.reviews ?? [] }));
        setYoutuberMeta(null);
      }
    } catch (err) {
      if (stale()) return;
      console.error("place detail fetch 실패", err);
      setError(true);
    } finally {
      if (!stale()) setLoading(false);
    }
  }, [placeId, source]);

  useEffect(() => {
    fetchPlaceDetail();
  }, [fetchPlaceDetail]);

  return { place, youtuberMeta, loading, error, refetch: fetchPlaceDetail };
}
