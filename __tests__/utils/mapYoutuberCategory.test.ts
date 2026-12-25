// 유튜버 추천 장소 자유 분류 → 검색 카테고리 키(screens/search/utils/mapYoutuberCategory). 2026-12-25 오토파일럿(tests-screens-58)
import { mapYoutuberCategoryToAppCategory as map } from "@/screens/search/utils/mapYoutuberCategory";

test("비었거나 null이면 맛집", () => {
  expect(map(null)).toBe("restaurant");
  expect(map("")).toBe("restaurant");
});

test.each(["카페", "디저트 가게", "커피 로스터리", "파르페", "팥토스트"])("%s → 카페", (raw) => {
  expect(map(raw)).toBe("cafe");
});

test.each(["온천", "료칸", "성지순례", "공항", "관광 명소"])("%s → 관광", (raw) => {
  expect(map(raw)).toBe("attraction");
});

test.each(["쇼핑", "돈키호테", "굿즈샵", "잡화점"])("%s → 쇼핑", (raw) => {
  expect(map(raw)).toBe("shopping");
});

test("모르는 분류(라멘·스시)는 맛집", () => {
  expect(map("라멘")).toBe("restaurant");
  expect(map("스시")).toBe("restaurant");
});

test("여러 말이 섞이면 카페가 먼저", () => {
  expect(map("온천 카페")).toBe("cafe");
});
