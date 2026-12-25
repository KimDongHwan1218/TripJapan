// 54차 — 둘러보기 허브 view 세부: 검색창 줄 고정(stickyHeaderIndices), 종류 칸 4열 줄 나눔(7개면 4+3, 빈 칸 채움),
// 저장한 곳 사진이 깨지면 종류 아이콘, 종류별 아이콘(코인락커 없음 → location), 딱 10개면 전부, 개수 글자·더 보기.
// (35차 view·40차 container와 겹치지 않는 갈래) 2026-12-25 오토파일럿(tests-screens-54)
import React from "react";
import { Image, ScrollView, View } from "react-native";
import { render, screen, fireEvent } from "@testing-library/react-native";

jest.mock("@/screens/search/components/CityPager", () => ({ __esModule: true, default: () => null }));
jest.mock("@/components/StripBanner", () => ({ StripBannerSlot: () => null }));

import SearchHubScreenView, { type HubTile } from "@/screens/search/SearchHubScreen.view";

const tiles = (n: number): HubTile[] => Array.from({ length: n }, (_, i) => ({ key: `k${i}`, label: `칸${i}` }));
const fav = (id: number, extra: Record<string, unknown> = {}) => ({ id, name: `저장${id}`, address: "", thumbnail_url: "", latitude: 35, longitude: 139, category: "cafe", ...extra });
const make = (over: Record<string, unknown> = {}) => {
  const p = {
    cities: [] as any,
    cityIndex: 0,
    active: true,
    onCityChange: jest.fn(),
    tiles: tiles(4),
    favorites: [] as any[],
    onSearch: jest.fn(),
    onCity: jest.fn(),
    onTile: jest.fn(),
    onFavorites: jest.fn(),
    onPlace: jest.fn(),
    ...over,
  };
  render(<SearchHubScreenView {...(p as any)} />);
  return p;
};
// 종류 칸 줄 = flexDirection row이고 자식이 4개인 View 중 칸 이름을 품은 것
const tileRows = () =>
  screen.UNSAFE_getAllByType(View).filter((v) => {
    const st = [v.props.style].flat(5);
    return st.some((x: any) => x && x.flexDirection === "row" && x.gap !== undefined) && v.props.children?.length === 4;
  });

describe("SearchHubScreenView 54", () => {
  test("세로 스크롤의 첫 줄(검색창)만 고정", () => {
    make();
    const vertical = screen.UNSAFE_getAllByType(ScrollView).find((s) => !s.props.horizontal)!;
    expect(vertical.props.stickyHeaderIndices).toEqual([0]);
    expect(screen.getByLabelText("가고 싶은 곳, 맛집 검색")).toBeTruthy();
  });

  test("칸 4개는 한 줄, 7개는 두 줄(마지막 줄은 빈 칸으로 4칸)", () => {
    make({ tiles: tiles(4) });
    expect(tileRows()).toHaveLength(1);
    screen.unmount();
    make({ tiles: tiles(7) });
    expect(tileRows()).toHaveLength(2);
    expect(screen.getAllByRole("button").filter((b) => /^칸\d$/.test(b.props.accessibilityLabel))).toHaveLength(7);
  });

  test("칸을 누르면 그 칸 객체 그대로", () => {
    const p = make({ tiles: tiles(5) });
    fireEvent.press(screen.getByLabelText("칸4"));
    expect(p.onTile).toHaveBeenCalledWith({ key: "k4", label: "칸4" });
  });

  test("저장한 곳 https 사진이 깨지면 종류 아이콘으로", () => {
    make({ favorites: [fav(1, { thumbnail_url: "https://x.test/a.jpg", category: "restaurant" })] });
    const imgs = screen.UNSAFE_getAllByType(Image).filter((i) => i.props.source?.uri === "https://x.test/a.jpg");
    expect(imgs).toHaveLength(1);
    expect(screen.queryByText("icon:restaurant")).toBeNull();
    fireEvent(imgs[0], "error");
    expect(screen.getByText("icon:restaurant")).toBeTruthy();
  });

  test("종류 아이콘: 관광 location·애니 film·쇼핑 bag-handle·코인락커 lock-closed·충전 battery-charging, null은 location", () => {
    make({
      favorites: [
        fav(1, { category: "anime" }),
        fav(2, { category: "shopping" }),
        fav(3, { category: "locker" }),
        fav(4, { category: null }),
        fav(5, { category: "attraction" }),
        fav(6, { category: "charging" }),
      ],
    });
    expect(screen.getAllByText("icon:film")).toHaveLength(1);
    expect(screen.getAllByText("icon:bag-handle")).toHaveLength(1);
    expect(screen.getAllByText("icon:location")).toHaveLength(2);
    expect(screen.getAllByText("icon:lock-closed")).toHaveLength(1);
    expect(screen.getAllByText("icon:battery-charging")).toHaveLength(1);
  });

  test("딱 10개면 카드 10개 전부, 개수 '10'", () => {
    make({ favorites: Array.from({ length: 10 }, (_, i) => fav(i + 1)) });
    expect(screen.getByLabelText("저장10")).toBeTruthy();
    expect(screen.getByText("10")).toBeTruthy();
  });

  test("11개면 11번째 카드는 없고 개수는 11, 더 보기·카드 누름", () => {
    const p = make({ favorites: Array.from({ length: 11 }, (_, i) => fav(i + 1)) });
    expect(screen.queryByLabelText("저장11")).toBeNull();
    expect(screen.getByText("11")).toBeTruthy();
    fireEvent.press(screen.getByLabelText("저장한 곳 더 보기"));
    fireEvent.press(screen.getByLabelText("저장3"));
    expect(p.onFavorites).toHaveBeenCalledTimes(1);
    expect(p.onPlace).toHaveBeenCalledWith(3);
  });
});
