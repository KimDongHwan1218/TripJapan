// 둘러보기 허브(SearchHubScreen) — 정적 화면이라 로딩·오류 대신: 종류 칸 7개(4+3)를 누르면 각자 화면으로,
// 저장한 곳 0개면 구역째 숨김·있으면 내 여행 도시 가까운 순, 다른 탭에서 넘어온 검색어는 바로 검색 결과로(한 번만),
// 상단 검색 아이콘·도시 카드, 화면에 일본어 가나 없음. 2026-12-24 오토파일럿(tests-screens-8). 공통 목은 __tests__/jest.setup.tsx
import React from "react";
import { render, screen, fireEvent } from "@testing-library/react-native";
import SearchHubScreen from "@/screens/search/SearchHubScreen";

const mockNav = { navigate: jest.fn(), setParams: jest.fn(), goBack: jest.fn() };
let mockParams: Record<string, unknown> | undefined;
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useNavigation: () => mockNav,
  useRoute: () => ({ params: mockParams }),
  useIsFocused: () => true,
}));

let mockFavorites: unknown[] = [];
jest.mock("@/contexts/FavoritesContext", () => ({ useFavorites: () => ({ favorites: mockFavorites }) }));
let mockTrip: unknown = null;
jest.mock("@/contexts/TripContext", () => ({ useTrip: () => ({ activeTrip: mockTrip }) }));
const mockSetCity = jest.fn();
let mockCity = { city: "Tokyo", tripCity: null as string | null };
jest.mock("@/hooks/useExploreCity", () => ({ useExploreCity: () => ({ ...mockCity, setCity: mockSetCity }) }));

const KANA = /[\u3040-\u30ff]/;
const fav = (id: number, name: string, lat: number | null, lng: number | null) => ({
  id, name, address: "", thumbnail_url: "", latitude: lat, longitude: lng, category: "restaurant",
});

beforeEach(() => {
  jest.clearAllMocks();
  mockParams = undefined;
  mockFavorites = [];
  mockTrip = null;
  mockCity = { city: "Tokyo", tripCity: null };
});

describe("SearchHubScreen", () => {
  test("종류 칸 7개 — 장소 종류는 지금 지역의 CategoryScreen, 나머지는 각자 화면", () => {
    mockCity = { city: "Osaka", tripCity: null };
    render(<SearchHubScreen />);
    fireEvent.press(screen.getByLabelText("맛집"));
    expect(mockNav.navigate).toHaveBeenLastCalledWith("CategoryScreen", { categoryKey: "restaurant", categoryLabel: "맛집", region: "Osaka" });
    fireEvent.press(screen.getByLabelText("애니 성지"));
    expect(mockNav.navigate).toHaveBeenLastCalledWith("AnimePilgrimageList");
    fireEvent.press(screen.getByLabelText("코인락커·충전"));
    expect(mockNav.navigate).toHaveBeenLastCalledWith("FacilityScreen");
    fireEvent.press(screen.getByLabelText("편의점"));
    expect(mockNav.navigate).toHaveBeenLastCalledWith("ConbiniScreen");
    for (const l of ["관광", "카페", "쇼핑"]) expect(screen.getByLabelText(l)).toBeTruthy();
  });

  test("저장한 곳이 없으면 구역째 숨김, 화면에 가나 없음", () => {
    render(<SearchHubScreen />);
    expect(screen.queryByText("저장한 곳")).toBeNull();
    expect(screen.queryAllByText(KANA)).toHaveLength(0);
  });

  test("저장한 곳: 개수 → 저장 목록, 카드 → 상세. 여행 도시가 있으면 가까운 곳 먼저(좌표 없는 건 뒤)", () => {
    mockTrip = { id: 1, city: "Osaka", start_date: "2027-01-10", end_date: "2027-01-13" };
    mockCity = { city: "Osaka", tripCity: "Osaka" };
    mockFavorites = [fav(1, "좌표 없는 곳", null, null), fav(2, "도쿄 라멘", 35.68, 139.76), fav(3, "도톤보리 타코야키", 34.67, 135.5)];
    render(<SearchHubScreen />);
    expect(screen.getByText("저장한 곳")).toBeTruthy();
    const names = screen.getAllByText(/좌표 없는 곳|도쿄 라멘|도톤보리 타코야키/).map((n) => n.props.children);
    expect(names).toEqual(["도톤보리 타코야키", "도쿄 라멘", "좌표 없는 곳"]);
    // 여행 도시 카드에만 날짜
    expect(screen.getByText(/^내 여행 · /)).toBeTruthy();

    fireEvent.press(screen.getByLabelText("저장한 곳 더 보기"));
    expect(mockNav.navigate).toHaveBeenLastCalledWith("FavoritesScreen");
    fireEvent.press(screen.getByLabelText("도쿄 라멘"));
    expect(mockNav.navigate).toHaveBeenLastCalledWith("DetailScreen", { placeId: 2 });
    expect(screen.queryAllByText(KANA)).toHaveLength(0);
  });

  test("검색 아이콘은 검색 결과 화면(자판 열기), 도시 카드는 그 도시 관광으로 + 지역 바꿈", () => {
    render(<SearchHubScreen />);
    fireEvent.press(screen.getByLabelText("가고 싶은 곳, 맛집 검색"));
    expect(mockNav.navigate).toHaveBeenLastCalledWith("CategoryScreen", { categoryKey: "", categoryLabel: "검색 결과", autoFocusSearch: true });
    fireEvent.press(screen.getByLabelText("오사카 둘러보기"));
    expect(mockSetCity).toHaveBeenCalledWith("Osaka");
    expect(mockNav.navigate).toHaveBeenLastCalledWith("CategoryScreen", { categoryKey: "attraction", categoryLabel: "오사카", region: "Osaka" });
  });

  test("다른 탭에서 검색어를 들고 오면 바로 검색 결과로 + 파라미터를 지움(공백만이면 무시)", () => {
    mockParams = { query: "  이치란  " };
    const { rerender } = render(<SearchHubScreen />);
    expect(mockNav.setParams).toHaveBeenCalledWith({ query: undefined });
    expect(mockNav.navigate).toHaveBeenCalledWith("CategoryScreen", { categoryKey: "", categoryLabel: "검색 결과", initialQuery: "이치란" });

    mockNav.navigate.mockClear();
    mockParams = { query: "   " };
    rerender(<SearchHubScreen />);
    expect(mockNav.navigate).not.toHaveBeenCalled();
  });
});
