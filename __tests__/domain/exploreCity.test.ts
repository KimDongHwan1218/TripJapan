import { EXPLORE_CITIES, resolveExploreCity } from "@/domain/exploreCity";
import { CITY_META } from "@/constants/cities";

// 둘러보기 지역 순서: 이번에 고른 도시 > 여행 도시 > 지난번 고른 도시 > 도쿄(2026-12-23)
describe("resolveExploreCity", () => {
  it("아무것도 없으면 도쿄", () => {
    expect(resolveExploreCity({})).toBe("Tokyo");
  });
  it("여행이 없으면 지난번에 고른 도시", () => {
    expect(resolveExploreCity({ saved: "Osaka" })).toBe("Osaka");
  });
  it("여행 도시가 지난번 고른 도시보다 앞", () => {
    expect(resolveExploreCity({ tripCity: "Fukuoka", saved: "Osaka" })).toBe("Fukuoka");
  });
  it("이번에 직접 고른 도시가 여행 도시보다 앞", () => {
    expect(resolveExploreCity({ picked: "Kyoto", tripCity: "Fukuoka" })).toBe("Kyoto");
  });
  it("표에 없는 값은 건너뜀(서버가 여행 도시를 검사하지 않음)", () => {
    expect(resolveExploreCity({ tripCity: "Seoul", saved: "toString" })).toBe("Tokyo");
  });
  it("고르는 목록은 CITY_META 그대로", () => {
    expect(EXPLORE_CITIES).toEqual(Object.keys(CITY_META));
  });
});
