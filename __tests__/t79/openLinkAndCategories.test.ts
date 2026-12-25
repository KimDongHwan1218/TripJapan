// 79차 — utils/openLink(실패 시 알림), constants/placeCategories·categoryArt 정합성
import { Alert, Linking } from "react-native";
import { openLink } from "@/utils/openLink";
import { PLACE_CATEGORY_LABEL } from "@/constants/placeCategories";
import { CATEGORY_ART, categoryArt } from "@/constants/categoryArt";

const flush = () => new Promise((r) => setImmediate(r));

describe("openLink", () => {
  let alertSpy: jest.SpyInstance;
  beforeEach(() => {
    alertSpy = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  });
  afterEach(() => jest.restoreAllMocks());

  it("열리면 알림이 없다", async () => {
    const open = jest.spyOn(Linking, "openURL").mockResolvedValue(true);
    openLink("https://a.com");
    await flush();
    expect(open).toHaveBeenCalledWith("https://a.com");
    expect(alertSpy).not.toHaveBeenCalled();
  });

  it("실패하면 기본 문구로 알린다", async () => {
    jest.spyOn(Linking, "openURL").mockRejectedValue(new Error("no app"));
    openLink("mailto:x@y.z");
    await flush();
    expect(alertSpy).toHaveBeenCalledWith("열 수 없어요", "이 기기에서 열 수 있는 앱이 없어요.");
  });

  it("실패 문구를 직접 줄 수 있다", async () => {
    jest.spyOn(Linking, "openURL").mockRejectedValue(new Error("no"));
    openLink("tel:110", "전화를 걸 수 없어요.");
    await flush();
    expect(alertSpy).toHaveBeenCalledWith("열 수 없어요", "전화를 걸 수 없어요.");
  });

  it("주소를 바꾸지 않고 그대로 넘긴다(인코딩 안 함)", async () => {
    const open = jest.spyOn(Linking, "openURL").mockResolvedValue(true);
    openLink("geo:0,0?q=도쿄 타워");
    await flush();
    expect(open).toHaveBeenCalledWith("geo:0,0?q=도쿄 타워");
  });

  it("반환값이 없다(호출부가 기다리지 않음)", () => {
    jest.spyOn(Linking, "openURL").mockResolvedValue(true);
    expect(openLink("https://a.com")).toBeUndefined();
  });
});

describe("PLACE_CATEGORY_LABEL", () => {
  it("네 종류, 순서는 관광·맛집·카페·쇼핑(즐겨찾기 묶음 순서가 이걸 씀)", () => {
    expect(Object.values(PLACE_CATEGORY_LABEL)).toEqual(["관광", "맛집", "카페", "쇼핑"]);
    expect(Object.keys(PLACE_CATEGORY_LABEL)).toEqual(["attraction", "restaurant", "cafe", "shopping"]);
  });

  it("라벨에 일본어·빈칸이 없고 서로 겹치지 않는다", () => {
    const v = Object.values(PLACE_CATEGORY_LABEL);
    expect(v.every((x) => /^[가-힣]+$/.test(x))).toBe(true);
    expect(new Set(v).size).toBe(v.length);
  });

  it("'관광지'가 아니라 '관광'(2026-12-02 결정)", () => {
    expect(PLACE_CATEGORY_LABEL.attraction).toBe("관광");
  });

  it("시설 종류는 여기 없다(서버 facilityKinds가 출처)", () => {
    expect(PLACE_CATEGORY_LABEL.locker).toBeUndefined();
    expect(PLACE_CATEGORY_LABEL.facility).toBeUndefined();
  });
});

describe("categoryArt", () => {
  it("장소 종류 네 개는 모두 그림이 있다", () => {
    Object.keys(PLACE_CATEGORY_LABEL).forEach((k) => expect(CATEGORY_ART[k]).toBeDefined());
  });

  it("코인락커·충전은 편의시설 그림을 같이 쓴다", () => {
    expect(categoryArt("locker")).toBe(CATEGORY_ART.facility);
    expect(categoryArt("charging")).toBe(CATEGORY_ART.facility);
  });

  it("관광·맛집·카페·쇼핑·애니·편의점 그림은 서로 다르다", () => {
    const keys = ["attraction", "restaurant", "cafe", "shopping", "anime", "conbini", "facility"];
    expect(new Set(keys.map((k) => CATEGORY_ART[k])).size).toBe(keys.length);
  });

  it.each([undefined, null, "", "unknown", "Restaurant"])("모르는 값 %p → 관광 그림", (v) => {
    expect(categoryArt(v as string | null | undefined)).toBe(CATEGORY_ART.attraction);
  });

  it("(현재 동작) Object 원형 이름(toString)을 넣으면 그림 대신 함수가 나온다", () => {
    expect(typeof categoryArt("toString")).toBe("function");
  });
});
