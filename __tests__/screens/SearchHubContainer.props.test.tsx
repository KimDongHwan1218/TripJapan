// 둘러보기 허브 container(SearchHubScreen.container)가 view에 넘기는 값 — view는 목으로 props만 받음.
// 기존 SearchHubScreen.test.tsx는 실제 view로 칸 누르기·저장한 곳 구역을 봄. 여기선: 도시 카드 목록(CITY_META 전부,
// 내 여행 도시 카드에만 날짜), 고른 도시 위치(모르는 값이면 0), 저장한 곳 순서(여행 도시 가까운 순·좌표 없는 것 뒤·여행 없으면 그대로),
// 카드 넘기기·도시 누르기·칸마다 가는 곳과 지역 인자, 다른 탭 검색어(앞뒤 공백 자르기·공백뿐이면 무시·넘긴 뒤 지움), 포커스 = active.
// 2026-12-25 오토파일럿(tests-screens-40). 공통 목은 __tests__/jest.setup.tsx
import React from "react";
import { render } from "@testing-library/react-native";
import SearchHubContainer from "@/screens/search/SearchHubScreen.container";
import { CITY_META } from "@/constants/cities";
import { EXPLORE_CITIES } from "@/domain/exploreCity";
import type { FavoritePlace } from "@/contexts/FavoritesContext";

const mockNav = { navigate: jest.fn(), setParams: jest.fn() };
const mockRoute: { params?: { query?: string } } = {};
let mockFocused = true;
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useNavigation: () => mockNav,
  useRoute: () => mockRoute,
  useIsFocused: () => mockFocused,
}));
let mockProps: any = null;
jest.mock("@/screens/search/SearchHubScreen.view", () => ({
  __esModule: true,
  default: (p: unknown) => {
    mockProps = p;
    return null;
  },
}));
const mockExplore = { city: "Tokyo" as string, tripCity: null as string | null, setCity: jest.fn() };
jest.mock("@/hooks/useExploreCity", () => ({ useExploreCity: () => mockExplore }));
const mockFav = { favorites: [] as FavoritePlace[] };
jest.mock("@/contexts/FavoritesContext", () => ({ useFavorites: () => mockFav }));
const mockTrip = { activeTrip: null as unknown };
jest.mock("@/contexts/TripContext", () => ({ useTrip: () => mockTrip }));

const fav = (id: number, lat: number | null, lng: number | null): FavoritePlace => ({
  id,
  name: `곳${id}`,
  address: "",
  thumbnail_url: "",
  latitude: lat,
  longitude: lng,
  category: null,
});

beforeEach(() => {
  jest.clearAllMocks();
  mockProps = null;
  mockRoute.params = undefined;
  mockFocused = true;
  Object.assign(mockExplore, { city: "Tokyo", tripCity: null });
  mockFav.favorites = [];
  mockTrip.activeTrip = null;
});

describe("도시 카드", () => {
  test("CITY_META 도시 전부, 여행이 없으면 날짜 줄 없음, 고른 도시 위치", () => {
    mockExplore.city = "Osaka";
    render(<SearchHubContainer />);
    expect(mockProps.cities.map((c: { key: string }) => c.key)).toEqual(EXPLORE_CITIES);
    expect(mockProps.cities[0]).toEqual(
      expect.objectContaining({ name: CITY_META[EXPLORE_CITIES[0]].label.ko, image: CITY_META[EXPLORE_CITIES[0]].image, sub: null })
    );
    expect(mockProps.cities.every((c: { sub: string | null }) => c.sub === null)).toBe(true);
    expect(mockProps.cityIndex).toBe(EXPLORE_CITIES.indexOf("Osaka"));
    expect(mockProps.tiles.map((t: { label: string }) => t.label)).toEqual(["관광", "맛집", "카페", "쇼핑", "애니 성지", "코인락커·충전", "편의점"]);
  });

  test("내 여행 도시 카드에만 '내 여행 · 날짜'", () => {
    mockExplore.tripCity = "Kyoto";
    mockTrip.activeTrip = { id: 1, city: "Kyoto", start_date: "2026-12-30", end_date: "2027-01-02" };
    render(<SearchHubContainer />);
    const subs = mockProps.cities.filter((c: { sub: string | null }) => c.sub);
    expect(subs).toHaveLength(1);
    expect(subs[0].key).toBe("Kyoto");
    expect(subs[0].sub).toMatch(/^내 여행 · 12\.30\(.\)/);
  });

  test("목록에 없는 도시 값이면 첫 카드(-1 대신 0)", () => {
    mockExplore.city = "Atlantis";
    render(<SearchHubContainer />);
    expect(mockProps.cityIndex).toBe(0);
  });

  test("카드를 넘기면 그 칸 도시로, 도시를 누르면 고른 뒤 그 지역 관광 목록", () => {
    render(<SearchHubContainer />);
    mockProps.onCityChange(2);
    expect(mockExplore.setCity).toHaveBeenLastCalledWith(EXPLORE_CITIES[2]);
    mockProps.onCity("Fukuoka");
    expect(mockExplore.setCity).toHaveBeenLastCalledWith("Fukuoka");
    expect(mockNav.navigate).toHaveBeenCalledWith("CategoryScreen", {
      categoryKey: "attraction",
      categoryLabel: CITY_META.Fukuoka.label.ko,
      region: "Fukuoka",
    });
  });

  test("active는 화면 포커스 그대로", () => {
    mockFocused = false;
    render(<SearchHubContainer />);
    expect(mockProps.active).toBe(false);
  });
});

describe("저장한 곳 순서", () => {
  test("여행이 없으면 저장한 순서 그대로(같은 배열)", () => {
    mockFav.favorites = [fav(1, 34.7, 135.5), fav(2, 35.68, 139.76)];
    render(<SearchHubContainer />);
    expect(mockProps.favorites).toBe(mockFav.favorites);
  });

  test("여행 도시가 있으면 도시 중심 가까운 순, 좌표 없는 것은 뒤, 원본 배열은 그대로", () => {
    const { lat, lng } = CITY_META.Tokyo.center;
    mockExplore.tripCity = "Tokyo";
    const list = [fav(1, null, null), fav(2, 34.7, 135.5), fav(3, lat + 0.01, lng), fav(4, lat + 0.3, lng)];
    mockFav.favorites = list;
    render(<SearchHubContainer />);
    expect(mockProps.favorites.map((f: FavoritePlace) => f.id)).toEqual([3, 4, 2, 1]);
    expect(list.map((f) => f.id)).toEqual([1, 2, 3, 4]);
  });
});

describe("이동", () => {
  test("장소 종류 칸은 고른 도시 지역으로 CategoryScreen, 나머지는 각자 화면", () => {
    mockExplore.city = "Sapporo";
    render(<SearchHubContainer />);
    const tile = (key: string) => mockProps.tiles.find((t: { key: string }) => t.key === key);
    mockProps.onTile(tile("cafe"));
    expect(mockNav.navigate).toHaveBeenLastCalledWith("CategoryScreen", { categoryKey: "cafe", categoryLabel: "카페", region: "Sapporo" });
    mockProps.onTile(tile("anime"));
    expect(mockNav.navigate).toHaveBeenLastCalledWith("AnimePilgrimageList");
    mockProps.onTile(tile("facility"));
    expect(mockNav.navigate).toHaveBeenLastCalledWith("FacilityScreen");
    mockProps.onTile(tile("conbini"));
    expect(mockNav.navigate).toHaveBeenLastCalledWith("ConbiniScreen");
  });

  test("검색 줄·저장한 곳 전체·장소 카드", () => {
    render(<SearchHubContainer />);
    mockProps.onSearch();
    expect(mockNav.navigate).toHaveBeenLastCalledWith("CategoryScreen", { categoryKey: "", categoryLabel: "검색 결과", autoFocusSearch: true });
    mockProps.onFavorites();
    expect(mockNav.navigate).toHaveBeenLastCalledWith("FavoritesScreen");
    mockProps.onPlace(42);
    expect(mockNav.navigate).toHaveBeenLastCalledWith("DetailScreen", { placeId: 42 });
  });

  test("다른 탭에서 넘어온 검색어는 앞뒤 공백을 잘라 바로 검색 결과로, 넘긴 뒤 파라미터를 지움", () => {
    mockRoute.params = { query: "  라멘 " };
    render(<SearchHubContainer />);
    expect(mockNav.setParams).toHaveBeenCalledWith({ query: undefined });
    expect(mockNav.navigate).toHaveBeenCalledWith("CategoryScreen", { categoryKey: "", categoryLabel: "검색 결과", initialQuery: "라멘" });
  });

  test("공백뿐인 검색어·검색어 없음은 허브에 머묾", () => {
    mockRoute.params = { query: "   " };
    const { rerender } = render(<SearchHubContainer />);
    mockRoute.params = undefined;
    rerender(<SearchHubContainer />);
    expect(mockNav.navigate).not.toHaveBeenCalled();
    expect(mockNav.setParams).not.toHaveBeenCalled();
  });
});
