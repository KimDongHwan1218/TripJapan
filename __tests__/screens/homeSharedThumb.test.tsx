// 홈 공용 조각 — timeAgo(분·시간·어제·날짜 경계, 시간대 없는 서버 시각)와 PlaceThumb(사진 실패 → 카테고리 아이콘) — 테스트 27차
import React from "react";
import { Image } from "react-native";
import { render, screen, fireEvent } from "@testing-library/react-native";

jest.mock("@react-navigation/native", () => ({ useNavigation: () => ({ navigate: jest.fn() }), useFocusEffect: () => {} }));
jest.mock("@/screens/search/hooks/usePlaces", () => ({ usePlaces: () => ({ places: [], loading: false }) }));
jest.mock("@/screens/search/hooks/usePlacesInBounds", () => ({ prefetchCategoryMaps: jest.fn() }));
jest.mock("@/contexts/CommunityContext", () => ({ useCommunity: () => ({}) }));

import { timeAgo, PlaceThumb, PICK_CATEGORIES, PLACE_CATEGORY_ICON } from "@/screens/home/components/sections/shared";

describe("timeAgo", () => {
  const NOW = Date.UTC(2026, 11, 24, 3, 0, 0); // 한국 12-24 12:00
  beforeEach(() => jest.spyOn(Date, "now").mockReturnValue(NOW));
  afterEach(() => jest.restoreAllMocks());
  const iso = (ms: number) => new Date(NOW - ms).toISOString();
  const MIN = 60000;

  it("1분 미만은 '방금'", () => {
    expect(timeAgo(iso(59 * 1000))).toBe("방금");
  });
  it("미래 시각(기기 시계가 늦음)도 '방금'", () => {
    expect(timeAgo(iso(-5 * MIN))).toBe("방금");
  });
  it("1분·59분", () => {
    expect(timeAgo(iso(MIN))).toBe("1분 전");
    expect(timeAgo(iso(59 * MIN))).toBe("59분 전");
  });
  it("60분은 '1시간 전', 23시간 59분은 '23시간 전'", () => {
    expect(timeAgo(iso(60 * MIN))).toBe("1시간 전");
    expect(timeAgo(iso(24 * 60 * MIN - MIN))).toBe("23시간 전");
  });
  it("24시간~48시간 미만은 '어제'", () => {
    expect(timeAgo(iso(24 * 60 * MIN))).toBe("어제");
    expect(timeAgo(iso(48 * 60 * MIN - MIN))).toBe("어제");
  });
  it("48시간부터는 YY.MM.DD", () => {
    expect(timeAgo(iso(48 * 60 * MIN))).toBe("26.12.22");
  });
  it("시간대 없는 서버 시각은 UTC로 읽음(한국 폰에서 9시간 밀리지 않음)", () => {
    expect(timeAgo("2026-12-24 02:30:00")).toBe("30분 전");
  });
  it("빈 값·깨진 값은 빈 문자열", () => {
    expect(timeAgo("")).toBe("");
    expect(timeAgo("garbage")).toBe("");
  });
});

describe("PlaceThumb", () => {
  it("주소가 있으면 사진", () => {
    const { UNSAFE_getAllByType } = render(<PlaceThumb uri="https://x.test/a.jpg" category="cafe" style={{ width: 40, height: 40 }} />);
    expect(UNSAFE_getAllByType(Image)).toHaveLength(1);
    expect(screen.queryByText("icon:cafe")).toBeNull();
  });

  it("사진이 안 열리면 카테고리 아이콘으로 바뀌고 onBroken을 한 번 부름", () => {
    const onBroken = jest.fn();
    const { UNSAFE_getByType } = render(<PlaceThumb uri="https://x.test/b.jpg" category="restaurant" style={{}} onBroken={onBroken} />);
    fireEvent(UNSAFE_getByType(Image), "error");
    expect(onBroken).toHaveBeenCalledTimes(1);
    expect(screen.getByText("icon:restaurant")).toBeTruthy();
  });

  it("주소가 없으면 바로 아이콘, 모르는 카테고리는 location", () => {
    render(<PlaceThumb uri={null} category="spa" style={{}} />);
    expect(screen.getByText("icon:location")).toBeTruthy();
  });

  it("카테고리 표: '전체'만 apiKey가 비어 있고 나머지는 아이콘이 있음", () => {
    expect(PICK_CATEGORIES.filter((c) => !c.apiKey).map((c) => c.key)).toEqual(["all"]);
    for (const c of PICK_CATEGORIES.filter((x) => x.apiKey)) expect(PLACE_CATEGORY_ICON[c.apiKey]).toBeTruthy();
  });
});
