// 21차 — 둘러보기 작은 순수 함수: 장소 상세 길찾기·공유·주소 복사(placeActions), 유튜버 분류 → 앱 카테고리(mapYoutuberCategory).
// 지켜야 할 과거 버그: 공유에 원래 이름(일본어)만 보내 받은 사람이 화면과 다른 이름을 봄(53회차) → name_ko 먼저, 주소는 원문.
// 좌표 0(적도·본초자오선)은 '없음'이 아님 — != null 검사. 2026-12-24 오토파일럿(tests-screens-21)
import { Share, Clipboard } from "react-native";
import { openDirections, sharePlace, copyAddress, hasCoords } from "@/screens/search/utils/placeActions";
import { mapYoutuberCategoryToAppCategory as mapCat } from "@/screens/search/utils/mapYoutuberCategory";
import type { PlaceDetail } from "@/screens/search/hooks/usePlaceDetail";

const mockOpenLink = jest.fn();
jest.mock("@/utils/openLink", () => ({ openLink: (u: string) => mockOpenLink(u) }));

const place = (p: Partial<PlaceDetail>) => ({ id: 1, name: "一蘭 本社総本店", address: "福岡市博多区中洲5-3-2", ...p }) as PlaceDetail;

beforeEach(() => {
  mockOpenLink.mockReset();
  jest.spyOn(Share, "share").mockResolvedValue({ action: "sharedAction" } as never);
  jest.spyOn(Clipboard, "setString").mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

describe("placeActions", () => {
  test("좌표가 있으면 좌표로 길찾기", () => {
    openDirections(place({ latitude: 33.59, longitude: 130.41 }));
    expect(mockOpenLink).toHaveBeenCalledWith("https://www.google.com/maps/dir/?api=1&destination=33.59,130.41");
  });

  test("좌표가 없으면 이름+주소를 인코딩해 검색, 주소 없으면 이름만(끝 공백 없음)", () => {
    openDirections(place({ latitude: null, longitude: null }));
    expect(mockOpenLink.mock.calls[0][0]).toBe(
      `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent("一蘭 本社総本店 福岡市博多区中洲5-3-2")}`
    );
    openDirections(place({ address: undefined as never, latitude: 33.5 }));
    expect(mockOpenLink.mock.calls[1][0]).toBe(`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent("一蘭 本社総本店")}`);
  });

  test("좌표 0은 있는 값으로 침", () => {
    expect(hasCoords(place({ latitude: 0, longitude: 0 }))).toBe(true);
    expect(hasCoords(place({ latitude: 0, longitude: null }))).toBe(false);
    openDirections(place({ latitude: 0, longitude: 0 }));
    expect(mockOpenLink.mock.calls[0][0]).toMatch(/destination=0,0$/);
  });

  test("공유: 한국어 이름 먼저, 주소 원문, 지도 주소 — 줄바꿈으로", () => {
    sharePlace(place({ name_ko: "이치란 본점", latitude: 33.59, longitude: 130.41 }));
    expect(Share.share).toHaveBeenCalledWith({
      message: "이치란 본점\n福岡市博多区中洲5-3-2\nhttps://www.google.com/maps/search/?api=1&query=33.59,130.41",
    });
  });

  test("공유: 한국어 이름·좌표·주소가 없으면 빈 줄 없이 이름만", () => {
    sharePlace(place({ name_ko: null, address: "", latitude: null, longitude: null }));
    expect(Share.share).toHaveBeenCalledWith({ message: "一蘭 本社総本店" });
  });

  test("공유 창이 실패(취소·오류)해도 예외가 새지 않음", async () => {
    jest.mocked(Share.share).mockRejectedValueOnce(new Error("cancel"));
    expect(() => sharePlace(place({}))).not.toThrow();
    await Promise.resolve();
  });

  test("주소 복사: 주소, 없으면 이름", () => {
    copyAddress(place({}));
    copyAddress(place({ address: "" }));
    expect(jest.mocked(Clipboard.setString).mock.calls).toEqual([["福岡市博多区中洲5-3-2"], ["一蘭 本社総本店"]]);
  });
});

describe("mapYoutuberCategoryToAppCategory", () => {
  test.each([
    [null, "restaurant"],
    ["", "restaurant"],
    ["라멘", "restaurant"],
    ["야키니쿠·이자카야", "restaurant"],
    ["카페", "cafe"],
    ["디저트/파르페", "cafe"],
    ["팥토스트 맛집", "cafe"],
    ["온천/료칸", "attraction"],
    ["성지순례", "attraction"],
    ["공항 맛집", "attraction"], // 공항이 맛집보다 먼저 걸림(정규식 순서) — 지금 규칙 그대로 고정
    ["돈키호테", "shopping"],
    ["굿즈샵", "shopping"],
    ["카페 겸 굿즈", "cafe"], // 카페가 먼저
  ])("%p → %s", (raw, want) => {
    expect(mapCat(raw as string | null)).toBe(want);
  });
});
