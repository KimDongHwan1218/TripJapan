// 홈 '가볼 곳' 훅 useTaviPick — 검색 지도 4종 미리 받기는 홈(기본)에서만, 일정 Day 화면({ prefetch: false })에선 안 부름
// (2026-12-26 코드 리뷰 일정 4번: 일정 탭에 들어올 때마다 쓰지 않는 미리 받기가 같이 돌았음)
import { renderHook } from "@testing-library/react-native";
import { InteractionManager } from "react-native";
import { useTaviPick } from "@/screens/home/components/sections/shared";
import { prefetchCategoryMaps } from "@/screens/search/hooks/usePlacesInBounds";

jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), useNavigation: () => ({ navigate: jest.fn() }) }));
const mockPlaces = [{ id: 1, name: "Sensoji", name_ko: "센소지", category: "attraction", thumbnail_url: "https://img.test/1.jpg" }];
jest.mock("@/screens/search/hooks/usePlaces", () => ({ usePlaces: () => ({ places: mockPlaces, loading: false }) }));
jest.mock("@/hooks/useHotpepperPhotos", () => ({ useHotpepperPhotos: (p: unknown) => p, photoFirst: (p: unknown) => p }));
jest.mock("@/screens/search/hooks/usePlacesInBounds", () => ({ prefetchCategoryMaps: jest.fn() }));

beforeEach(() => {
  jest.clearAllMocks();
  // 화면 전환이 끝난 뒤 실행 — 테스트에선 바로
  jest.spyOn(InteractionManager, "runAfterInteractions").mockImplementation(((cb: () => void) => {
    cb();
    return { cancel: () => {}, then: () => Promise.resolve(), done: () => {} };
  }) as unknown as typeof InteractionManager.runAfterInteractions);
});
afterEach(() => jest.restoreAllMocks());

test("홈(기본)은 목록이 오면 지도 4종을 미리 받음", () => {
  renderHook(() => useTaviPick("Tokyo"));
  expect(prefetchCategoryMaps).toHaveBeenCalledTimes(1);
  expect(prefetchCategoryMaps).toHaveBeenCalledWith("Tokyo", ["attraction", "restaurant", "cafe", "shopping"]);
});

test("{ prefetch: false }면 미리 받기를 부르지 않고 목록은 그대로 돌려줌", () => {
  const { result } = renderHook(() => useTaviPick("Tokyo", false, { prefetch: false }));
  expect(prefetchCategoryMaps).not.toHaveBeenCalled();
  expect(result.current.places).toHaveLength(1);
});
