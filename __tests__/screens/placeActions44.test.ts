// 화면 테스트 44차 — 장소 상세의 길찾기·공유·주소 복사(placeActions)와 유튜버 분류 → 앱 카테고리(mapYoutuberCategory)
// 좌표 없음·한국어 이름 없음·공유 취소(거절) 같은 빈 값 경로 위주
import { Alert, Clipboard, Linking, Share } from "react-native";
import { copyAddress, hasCoords, openDirections, sharePlace } from "@/screens/search/utils/placeActions";
import { mapYoutuberCategoryToAppCategory } from "@/screens/search/utils/mapYoutuberCategory";
import type { PlaceDetail } from "@/screens/search/hooks/usePlaceDetail";

const place = (extra: Partial<PlaceDetail> = {}): PlaceDetail => ({
  id: 1,
  name: "一蘭 渋谷店",
  name_ko: "이치란 시부야점",
  address: "東京都渋谷区",
  description: "",
  thumbnail_url: null,
  images: [],
  latitude: 35.66,
  longitude: 139.7,
  category: "restaurant",
  reviews: [],
  ...extra,
});

beforeEach(() => jest.restoreAllMocks());

describe("openDirections", () => {
  test("좌표가 있으면 좌표로 구글 길찾기", () => {
    const open = jest.spyOn(Linking, "openURL").mockResolvedValue(true);
    openDirections(place());
    expect(open).toHaveBeenCalledWith("https://www.google.com/maps/dir/?api=1&destination=35.66,139.7");
  });

  test("좌표가 없으면 이름+주소를 인코딩해 검색", () => {
    const open = jest.spyOn(Linking, "openURL").mockResolvedValue(true);
    openDirections(place({ latitude: null, longitude: null, name: "Cafe A", address: "Osaka" }));
    expect(open).toHaveBeenCalledWith("https://www.google.com/maps/dir/?api=1&destination=Cafe%20A%20Osaka");
  });

  test("열 앱이 없으면 알림", async () => {
    jest.spyOn(Linking, "openURL").mockRejectedValue(new Error("x"));
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    openDirections(place());
    await new Promise((r) => setTimeout(r, 0));
    expect(alert).toHaveBeenCalledWith("열 수 없어요", expect.any(String));
  });
});

describe("sharePlace", () => {
  test("한국어 이름·주소·지도 주소를 줄바꿈으로", () => {
    const share = jest.spyOn(Share, "share").mockResolvedValue({ action: "sharedAction" } as never);
    sharePlace(place());
    expect(share).toHaveBeenCalledWith({
      message: "이치란 시부야점\n東京都渋谷区\nhttps://www.google.com/maps/search/?api=1&query=35.66,139.7",
    });
  });

  test("한국어 이름·좌표가 없으면 원래 이름과 주소만", () => {
    const share = jest.spyOn(Share, "share").mockResolvedValue({ action: "sharedAction" } as never);
    sharePlace(place({ name_ko: null, latitude: null }));
    expect(share).toHaveBeenCalledWith({ message: "一蘭 渋谷店\n東京都渋谷区" });
  });

  test("공유가 거절돼도 오류를 밖으로 던지지 않음", async () => {
    jest.spyOn(Share, "share").mockRejectedValue(new Error("cancel"));
    expect(() => sharePlace(place())).not.toThrow();
    await new Promise((r) => setTimeout(r, 0));
  });
});

describe("copyAddress / hasCoords", () => {
  test("주소를 복사, 주소가 비면 이름을 복사", () => {
    const set = jest.spyOn(Clipboard, "setString").mockImplementation(() => {});
    copyAddress(place());
    copyAddress(place({ address: "" }));
    expect(set.mock.calls).toEqual([["東京都渋谷区"], ["一蘭 渋谷店"]]);
  });

  test("위도·경도 둘 다 있어야 좌표 있음(0은 좌표로 침)", () => {
    expect(hasCoords(place())).toBe(true);
    expect(hasCoords(place({ longitude: null }))).toBe(false);
    expect(hasCoords(place({ latitude: 0, longitude: 0 }))).toBe(true);
  });
});

describe("mapYoutuberCategoryToAppCategory", () => {
  test.each([
    [null, "restaurant"],
    ["", "restaurant"],
    ["라멘", "restaurant"],
    ["디저트 카페", "cafe"],
    ["팥토스트", "cafe"],
    ["온천/료칸", "attraction"],
    ["성지순례", "attraction"],
    ["돈키호테", "shopping"],
    ["굿즈샵", "shopping"],
  ])("%p → %s", (raw, expected) => {
    expect(mapYoutuberCategoryToAppCategory(raw)).toBe(expected);
  });

  test("카페와 쇼핑이 같이 있으면 카페가 먼저", () => {
    expect(mapYoutuberCategoryToAppCategory("쇼핑몰 안 카페")).toBe("cafe");
  });
});
