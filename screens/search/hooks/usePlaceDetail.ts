import { useState, useEffect, useCallback } from "react";
import { ENV } from "@/config/env";
import { supabase } from "@/utils/supabaseClient";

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

  const fetchPlaceDetail = useCallback(async () => {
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
        const res = await fetch(`${API_BASE}/places/${placeId}`);
        if (!res.ok) throw new Error(`장소 조회 실패: ${res.status}`);
        const data = await res.json();
        setPlace({ ...data, images: data.images ?? [], reviews: data.reviews ?? [] });
        setYoutuberMeta(null);
      }
    } catch (err) {
      console.error("place detail fetch 실패", err);
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [placeId, source]);

  useEffect(() => {
    fetchPlaceDetail();
  }, [fetchPlaceDetail]);

  return { place, youtuberMeta, loading, error, refetch: fetchPlaceDetail };
}
