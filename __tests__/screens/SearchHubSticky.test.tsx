// 둘러보기 허브 — 맨 위 검색창 줄(사용자 #284, 스크롤해도 Top 아래 고정)을 누르면 검색 화면(CategoryScreen 검색 결과)으로.
// 2026-12-24 오토파일럿(autopilot/hub-search-sticky). 공통 목은 __tests__/jest.setup.tsx
import React from "react";
import { render, screen, fireEvent } from "@testing-library/react-native";
import SearchHubContainer from "@/screens/search/SearchHubScreen.container";

const mockNav = { goBack: jest.fn(), navigate: jest.fn(), setParams: jest.fn(), getParent: () => null, dispatch: jest.fn() };
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useNavigation: () => mockNav,
  useRoute: () => ({ params: {} }),
  useIsFocused: () => false, // 도시 카드 자동 넘김을 끔
  useFocusEffect: () => {},
}));
jest.mock("@/contexts/FavoritesContext", () => ({ useFavorites: () => ({ favorites: [] }) }));
jest.mock("@/contexts/TripContext", () => ({ useTrip: () => ({ activeTrip: null }) }));
jest.mock("@/hooks/useExploreCity", () => ({ useExploreCity: () => ({ city: "tokyo", tripCity: null, setCity: jest.fn() }) }));

beforeEach(() => jest.clearAllMocks());

test("검색창 줄을 누르면 검색 화면으로 이동(입력칸 자동 포커스)", () => {
  render(<SearchHubContainer />);
  fireEvent.press(screen.getByLabelText("가고 싶은 곳, 맛집 검색"));
  expect(mockNav.navigate).toHaveBeenCalledWith("CategoryScreen", { categoryKey: "", categoryLabel: "검색 결과", autoFocusSearch: true });
});
