// 장소 종류 그림 — Microsoft Fluent Emoji 3D(MIT, assets/category/LICENSE-fluentui-emoji.txt).
// 둘러보기 종류 칸 아이콘, 사진 없는 장소의 빈 칸에 쓴다(2026-12-23 사용자: "앱이 너무 어색하다, 이미지 채우기").
// 토스 UI 키트·그래픽은 쓰지 않는다(CLAUDE.md 금지) — 이 그림들은 MIT라 상업 앱에 써도 된다.
import type { ImageSourcePropType } from "react-native";

export const CATEGORY_ART: Record<string, ImageSourcePropType> = {
  attraction: require("@/assets/category/attraction.png"),
  restaurant: require("@/assets/category/restaurant.png"),
  cafe: require("@/assets/category/cafe.png"),
  shopping: require("@/assets/category/shopping.png"),
  anime: require("@/assets/category/anime.png"),
  facility: require("@/assets/category/facility.png"),
  locker: require("@/assets/category/facility.png"),
  charging: require("@/assets/category/facility.png"),
  conbini: require("@/assets/category/conbini.png"),
};

export function categoryArt(category?: string | null): ImageSourcePropType {
  return CATEGORY_ART[category ?? ""] ?? CATEGORY_ART.attraction;
}
