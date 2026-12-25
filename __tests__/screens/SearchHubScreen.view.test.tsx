// 둘러보기 허브 view 직접 테스트(35차) — props만으로: 검색창 줄·종류 칸(4열, 빈 칸 채움)·저장한 곳(0개면 숨김, 10개까지,
// 개수·더 보기, 사진 없으면 종류 아이콘)·도시 카드에 넘기는 값. CityPager·띠배너는 가짜(사진 넘기기·서버 요청 없이).
import React from "react";
import { render, screen, fireEvent } from "@testing-library/react-native";

let mockPager: any = null;
jest.mock("@/screens/search/components/CityPager", () => ({
  __esModule: true,
  default: (props: any) => {
    mockPager = props;
    return null;
  },
}));
jest.mock("@/components/StripBanner", () => ({ StripBannerSlot: () => null }));

import SearchHubScreenView, { type HubTile } from "@/screens/search/SearchHubScreen.view";

const TILES: HubTile[] = [
  { key: "attraction", label: "관광" },
  { key: "restaurant", label: "맛집" },
  { key: "cafe", label: "카페" },
  { key: "shopping", label: "쇼핑" },
  { key: "anime", label: "애니 성지" },
];
const fav = (id: number, extra: Record<string, unknown> = {}) => ({
  id,
  name: `저장${id}`,
  address: "",
  thumbnail_url: "",
  latitude: 35,
  longitude: 139,
  category: "cafe",
  ...extra,
});

const make = (over: Record<string, unknown> = {}) => {
  const p = {
    cities: [{ key: "Tokyo", label: "도쿄" }] as any,
    cityIndex: 0,
    active: true,
    onCityChange: jest.fn(),
    tiles: TILES,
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

beforeEach(() => {
  mockPager = null;
});

describe("SearchHubScreen.view", () => {
  test("검색창 줄을 누르면 onSearch", () => {
    const p = make();
    fireEvent.press(screen.getByText("가고 싶은 곳, 맛집 검색"));
    expect(p.onSearch).toHaveBeenCalledTimes(1);
  });

  test("종류 칸 이름이 다 보이고, 누르면 그 칸을 넘김", () => {
    const p = make();
    for (const t of TILES) expect(screen.getByText(t.label)).toBeTruthy();
    fireEvent.press(screen.getByLabelText("애니 성지"));
    expect(p.onTile).toHaveBeenCalledWith({ key: "anime", label: "애니 성지" });
  });

  test("종류 칸이 없으면 칸도 없음(오류 없이)", () => {
    make({ tiles: [] });
    expect(screen.queryByText("관광")).toBeNull();
  });

  test("도시 카드에 도시·순서·보이는 중·콜백을 그대로", () => {
    const p = make({ cityIndex: 0, active: false });
    expect(mockPager).toMatchObject({ cities: p.cities, index: 0, active: false });
    mockPager.onChange(1);
    expect(p.onCityChange).toHaveBeenCalledWith(1);
    mockPager.onPress("Tokyo");
    expect(p.onCity).toHaveBeenCalledWith("Tokyo");
  });

  test("저장한 곳이 없으면 구역째 숨김", () => {
    make();
    expect(screen.queryByText("저장한 곳")).toBeNull();
    expect(screen.queryByLabelText("저장한 곳 더 보기")).toBeNull();
  });

  test("저장한 곳 — 개수, 더 보기, 카드를 누르면 그 장소", () => {
    const p = make({ favorites: [fav(1), fav(2), fav(3)] });
    expect(screen.getByText("저장한 곳")).toBeTruthy();
    expect(screen.getByText("3")).toBeTruthy();
    fireEvent.press(screen.getByLabelText("저장한 곳 더 보기"));
    expect(p.onFavorites).toHaveBeenCalledTimes(1);
    fireEvent.press(screen.getByLabelText("저장2"));
    expect(p.onPlace).toHaveBeenCalledWith(2);
  });

  test("12개면 카드는 10개까지, 개수는 12", () => {
    make({ favorites: Array.from({ length: 12 }, (_, i) => fav(i + 1)) });
    expect(screen.getByText("12")).toBeTruthy();
    expect(screen.getByText("저장10")).toBeTruthy();
    expect(screen.queryByText("저장11")).toBeNull();
  });

  test("사진이 없거나 가짜 주소면 종류 아이콘, https 사진은 아이콘 없이", () => {
    make({
      favorites: [
        fav(1, { category: "restaurant" }),
        fav(2, { category: "unknown", thumbnail_url: "http://insecure.example.org/a.jpg" }),
        fav(3, { thumbnail_url: "https://img.example.org/c.jpg" }),
      ],
    });
    expect(screen.getByText("icon:restaurant")).toBeTruthy();
    expect(screen.getByText("icon:location")).toBeTruthy();
    expect(screen.queryByText("icon:cafe")).toBeNull();
  });

  test("화면에 일본어 가나 없음", () => {
    const { toJSON } = render(
      <SearchHubScreenView
        cities={[] as any}
        cityIndex={0}
        active
        onCityChange={() => {}}
        tiles={TILES}
        favorites={[fav(1)] as any}
        onSearch={() => {}}
        onCity={() => {}}
        onTile={() => {}}
        onFavorites={() => {}}
        onPlace={() => {}}
      />
    );
    expect(JSON.stringify(toJSON())).not.toMatch(/[\u3040-\u30ff]/);
  });
});
