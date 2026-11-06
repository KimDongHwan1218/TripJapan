import React from "react";
import { Ionicons } from "@expo/vector-icons";
import { Press } from "@/components/kit";
import { FavoritePlace, useFavorites } from "@/contexts/FavoritesContext";
import { useToast } from "@/contexts/ToastContext";
import { iconSize, ui } from "@/styles/foundation";

// 저장 버튼 하나로 통일. 별점(★)과 헷갈리는 별 대신 하트, 평소엔 작은 회색 선이라 목록에서 튀지 않고
// 저장하면 빨갛게 채워져 상태가 분명함. 터치 영역은 44로 유지(2026-11-07 사용자 "별표가 못생겼다").
export default function SaveButton({ place }: { place: FavoritePlace }) {
  const { isFavorite, toggleFavorite } = useFavorites();
  const { showToast } = useToast();
  const saved = isFavorite(place.id);
  return (
    <Press
      onPress={() => toggleFavorite(place).catch(() => showToast("저장하지 못했어요. 잠시 후 다시 해주세요.", "error"))}
      style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}
      scaleTo={0.85}
      accessibilityLabel={saved ? "저장 취소" : "저장"}
    >
      <Ionicons name={saved ? "heart" : "heart-outline"} size={iconSize.m} color={saved ? ui.red : ui.sub} />
    </Press>
  );
}
