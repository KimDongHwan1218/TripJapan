import React from "react";
import { Section } from "@/components/kit";
import { PhotoTile, PhotoTileRow } from "@/components/express";
import { PLACE_CATEGORY_LABEL } from "@/constants/placeCategories";
import { formatRating, placeBadgeLabels } from "@/utils/format";
import type { Place } from "@/screens/search/hooks/usePlaces";

// 홈 장소 사진 가로 줄 하나 — '가볼 곳·먹을 곳'(meta: 별점·딱지)과 '유튜버 PICK'(이름·종류만)이 같이 씀.
// 예전엔 두 군데가 같은 PhotoTile 줄을 따로 그려 한쪽만 고치면 모양이 어긋날 수 있었음(12-24 38개 합친 뒤 리뷰 5)
export function PlaceTileRow({ places, onPressPlace, meta = false }: {
  places: Place[];
  onPressPlace: (place: Place) => void;
  meta?: boolean;
}) {
  return (
    <PhotoTileRow>
      {places.map((pl) => (
        <PhotoTile
          key={String(pl.id)}
          uri={pl.thumbnail_url}
          category={pl.category}
          title={pl.name_ko || pl.name}
          rating={meta ? formatRating(pl.avg_rating, pl.review_count) : undefined}
          badge={meta ? placeBadgeLabels(pl.badges)[0] : undefined}
          sub={PLACE_CATEGORY_LABEL[pl.category ?? ""] ?? undefined}
          onPress={() => onPressPlace(pl)}
        />
      ))}
    </PhotoTileRow>
  );
}

// 홈 '유튜버 PICK' 가로 줄(korean-app-feel.md '가로 스크롤 줄', 다음 단계 6) — 모양은 '가볼 곳'과 같은 PlaceTileRow.
// 읽는 중·실패·0개면 아무것도 그리지 않음: 홈 맨 아래 줄이라 늦게 떠도 위가 밀리지 않고, 빈 안내는 소음.
// '전체보기 ›'는 유튜버 추천만 모아 보는 목록 화면이 없어서 뺌(제목만)
export default function YoutuberPickRow({ places, loading, space = "block", onPressPlace }: {
  places: Place[];
  loading: boolean;
  space?: "block" | "chapter";
  onPressPlace: (place: Place) => void;
}) {
  if (loading || places.length === 0) return null;
  return (
    <Section space={space} large title="유튜버 PICK">
      <PlaceTileRow places={places} onPressPlace={onPressPlace} />
    </Section>
  );
}
