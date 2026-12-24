// constants/placeCategories·categoryArt — 장소 종류 이름·그림 단일 출처. 테스트 25차
import { PLACE_CATEGORY_LABEL } from "@/constants/placeCategories";
import { CATEGORY_ART, categoryArt } from "@/constants/categoryArt";

describe("PLACE_CATEGORY_LABEL", () => {
  it("네 종류, 관광지가 아니라 '관광'(2026-12-02 결정)", () => {
    expect(PLACE_CATEGORY_LABEL).toEqual({ attraction: "관광", restaurant: "맛집", cafe: "카페", shopping: "쇼핑" });
  });

  it("이름에 일본어(가나)가 없음", () => {
    for (const v of Object.values(PLACE_CATEGORY_LABEL)) expect(v).not.toMatch(/[\u3040-\u30ff]/);
  });
});

describe("categoryArt", () => {
  it("장소 종류 네 개는 모두 그림이 있음", () => {
    for (const k of Object.keys(PLACE_CATEGORY_LABEL)) expect(CATEGORY_ART[k]).toBeDefined();
  });

  it("아는 종류는 그 그림", () => {
    expect(categoryArt("cafe")).toBe(CATEGORY_ART.cafe);
    expect(categoryArt("conbini")).toBe(CATEGORY_ART.conbini);
  });

  it("코인락커·충전은 편의시설 그림을 같이 씀", () => {
    expect(categoryArt("locker")).toBe(CATEGORY_ART.facility);
    expect(categoryArt("charging")).toBe(CATEGORY_ART.facility);
  });

  it("모르는 종류·null·undefined는 관광 그림으로", () => {
    expect(categoryArt("unknown")).toBe(CATEGORY_ART.attraction);
    expect(categoryArt(null)).toBe(CATEGORY_ART.attraction);
    expect(categoryArt(undefined)).toBe(CATEGORY_ART.attraction);
    expect(categoryArt("")).toBe(CATEGORY_ART.attraction);
  });
});
