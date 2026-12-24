import React from "react";
import { Section } from "@/components/kit";
import { PhotoTile, PhotoTileRow } from "@/components/express";
import { PLACE_CATEGORY_LABEL } from "@/constants/placeCategories";
import type { Place } from "@/screens/search/hooks/usePlaces";

// 홈 '유튜버 PICK' 가로 줄(korean-app-feel.md '가로 스크롤 줄', 다음 단계 6) — 모양은 '가볼 곳'과 같은 PhotoTile.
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
      <PhotoTileRow>
        {places.map((pl) => (
          <PhotoTile
            key={String(pl.id)}
            uri={pl.thumbnail_url}
            category={pl.category}
            title={pl.name_ko || pl.name}
            sub={PLACE_CATEGORY_LABEL[pl.category ?? ""] ?? undefined}
            onPress={() => onPressPlace(pl)}
          />
        ))}
      </PhotoTileRow>
    </Section>
  );
}
