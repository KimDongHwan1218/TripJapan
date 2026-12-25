// 홈 공용 훅(screens/home/components/sections/shared) — useTaviPick(카테고리 칩 → usePlaces 키, 사진 먼저, 다 뜬 뒤에만
// 지도 미리 받기 + 언마운트 때 취소, 장소·더 보기 이동)과 useLatestTalk(돌아올 때마다 최신 함수로 확인, 최신 글 N개). 테스트 42차
import React from "react";
import { InteractionManager } from "react-native";
import { renderHook, act } from "@testing-library/react-native";

const mockNavigate = jest.fn();
let mockFocus: (() => void) | null = null;
jest.mock("@react-navigation/native", () => {
  const R = jest.requireActual("react");
  return {
    useNavigation: () => ({ navigate: mockNavigate }),
    // 포커스 = 마운트 때 한 번 + 테스트가 mockFocus()로 '돌아옴'을 흉내
    useFocusEffect: (cb: () => void) => {
      mockFocus = cb;
      R.useEffect(() => cb(), [cb]);
    },
  };
});

type P = { id: number; name: string; category?: string; thumbnail_url?: string | null; source?: string };
let mockPlacesState: { places: P[]; loading: boolean } = { places: [], loading: false };
const mockUsePlaces = jest.fn((..._args: unknown[]) => mockPlacesState);
jest.mock("@/screens/search/hooks/usePlaces", () => ({ usePlaces: (...a: unknown[]) => mockUsePlaces(...a) }));
const mockPrefetch = jest.fn();
jest.mock("@/screens/search/hooks/usePlacesInBounds", () => ({ prefetchCategoryMaps: (...a: unknown[]) => mockPrefetch(...a) }));
// 핫페퍼 사진 채우기는 네트워크 — 받은 그대로 돌려줌. photoFirst는 실제 것
jest.mock("@/hooks/useHotpepperPhotos", () => ({
  ...jest.requireActual("@/hooks/useHotpepperPhotos"),
  useHotpepperPhotos: (p: unknown[]) => p,
}));

const mockFetchIfNeeded = jest.fn();
let mockPosts: { id: number; title: string; created_at: string }[] = [];
let mockLoading = false;
jest.mock("@/contexts/CommunityContext", () => ({
  useCommunity: () => ({ getPosts: () => mockPosts, fetchPostsIfNeeded: mockFetchIfNeeded, isLoading: () => mockLoading }),
}));

import { useTaviPick, useLatestTalk, PICK_CATEGORIES } from "@/screens/home/components/sections/shared";

const cancel = jest.fn();
let runSpy: jest.SpyInstance;
beforeEach(() => {
  jest.clearAllMocks();
  mockPlacesState = { places: [], loading: false };
  mockPosts = [];
  mockLoading = false;
  mockFocus = null;
  // 애니메이션 끝을 기다리지 않고 바로 실행
  runSpy = jest.spyOn(InteractionManager, "runAfterInteractions").mockImplementation(((fn: () => void) => {
    fn();
    return { cancel, then: jest.fn(), done: jest.fn() };
  }) as unknown as typeof InteractionManager.runAfterInteractions);
});
afterEach(() => runSpy.mockRestore());

describe("useTaviPick", () => {
  test("처음은 '전체' — usePlaces에 빈 종류·빈 검색어·도시", () => {
    const { result } = renderHook(() => useTaviPick("Osaka"));
    expect(result.current.cat.key).toBe("all");
    expect(mockUsePlaces).toHaveBeenLastCalledWith("", "", "Osaka");
  });

  test("칩을 바꾸면 그 종류 apiKey로 다시 부름", () => {
    const { result } = renderHook(() => useTaviPick());
    act(() => result.current.setCat(PICK_CATEGORIES[2]));
    expect(result.current.cat.key).toBe("restaurant");
    expect(mockUsePlaces).toHaveBeenLastCalledWith("restaurant", "", "");
  });

  test("사진 있는 곳이 앞으로(순서는 각 묶음 안에서 유지)", () => {
    mockPlacesState = {
      loading: false,
      places: [
        { id: 1, name: "사진없음1", thumbnail_url: null },
        { id: 2, name: "사진있음", thumbnail_url: "https://img.test/a.jpg" },
        { id: 3, name: "사진없음2", thumbnail_url: "" },
      ],
    };
    const { result } = renderHook(() => useTaviPick());
    expect(result.current.places.map((p) => p.id)).toEqual([2, 1, 3]);
  });

  test("받는 중이거나 0곳이면 지도 미리 받기를 하지 않음", () => {
    mockPlacesState = { places: [{ id: 1, name: "a" }], loading: true };
    const { rerender } = renderHook(() => useTaviPick());
    expect(mockPrefetch).not.toHaveBeenCalled();
    mockPlacesState = { places: [], loading: false };
    rerender({});
    expect(mockPrefetch).not.toHaveBeenCalled();
  });

  test("다 뜨면 네 종류 지도를 한 번 미리 받음, 도시가 없으면 null", () => {
    mockPlacesState = { places: [{ id: 1, name: "a" }], loading: false };
    const { rerender } = renderHook(() => useTaviPick());
    expect(mockPrefetch).toHaveBeenCalledTimes(1);
    expect(mockPrefetch).toHaveBeenCalledWith(null, ["attraction", "restaurant", "cafe", "shopping"]);
    // 같은 상태로 다시 그려도 또 받지 않음
    rerender({});
    expect(mockPrefetch).toHaveBeenCalledTimes(1);
  });

  test("도시가 바뀌면 그 도시로 다시 미리 받고, 앞 작업은 취소", () => {
    mockPlacesState = { places: [{ id: 1, name: "a" }], loading: false };
    const { rerender } = renderHook(({ r }: { r: string }) => useTaviPick(r), { initialProps: { r: "Tokyo" } });
    expect(mockPrefetch).toHaveBeenLastCalledWith("Tokyo", expect.any(Array));
    rerender({ r: "Kyoto" });
    expect(cancel).toHaveBeenCalledTimes(1);
    expect(mockPrefetch).toHaveBeenLastCalledWith("Kyoto", expect.any(Array));
  });

  test("언마운트되면 예약된 미리 받기를 취소", () => {
    mockPlacesState = { places: [{ id: 1, name: "a" }], loading: false };
    const { unmount } = renderHook(() => useTaviPick());
    unmount();
    expect(cancel).toHaveBeenCalled();
  });

  test("openPlace는 검색 탭 상세로(id·source, 탭 첫 화면 위에 쌓음)", () => {
    const { result } = renderHook(() => useTaviPick());
    result.current.openPlace({ id: 7, name: "x", source: "osm" } as never);
    expect(mockNavigate).toHaveBeenCalledWith("검색", { screen: "DetailScreen", params: { placeId: 7, source: "osm" }, initial: false });
  });

  test("openMore: '전체'는 검색 첫 화면, 종류를 고르면 그 카테고리 화면", () => {
    const { result } = renderHook(() => useTaviPick());
    result.current.openMore();
    expect(mockNavigate).toHaveBeenLastCalledWith("검색", { screen: "SearchHomeScreen", params: { query: "" } });
    act(() => result.current.setCat(PICK_CATEGORIES[3]));
    result.current.openMore();
    expect(mockNavigate).toHaveBeenLastCalledWith("검색", {
      screen: "CategoryScreen",
      params: { categoryKey: "cafe", categoryLabel: "카페" },
      initial: false,
    });
  });
});

describe("useLatestTalk", () => {
  const post = (id: number, created_at: string) => ({ id, title: `글${id}`, created_at });

  test("마운트 때 '전체' 게시판을 확인하고 최신순 N개만", () => {
    mockPosts = [post(1, "2026-12-01T00:00:00Z"), post(2, "2026-12-03T00:00:00Z"), post(3, "2026-12-02T00:00:00Z")];
    const { result } = renderHook(() => useLatestTalk(2));
    expect(mockFetchIfNeeded).toHaveBeenCalledWith("전체");
    expect(result.current.posts.map((p) => p.id)).toEqual([2, 3]);
  });

  test("받는 중 상태를 그대로 넘김, 글이 없으면 빈 배열", () => {
    mockLoading = true;
    const { result } = renderHook(() => useLatestTalk(5));
    expect(result.current.loading).toBe(true);
    expect(result.current.posts).toEqual([]);
  });

  test("돌아올 때(포커스)마다 다시 확인 — 그 시점의 최신 함수로", () => {
    const { rerender } = renderHook(() => useLatestTalk(3));
    expect(mockFetchIfNeeded).toHaveBeenCalledTimes(1);
    // 다시 그려져 함수가 바뀐 뒤 돌아오면 새 함수가 불려야 함(30회차: 옛 함수를 붙잡아 받은 글이 잘렸음)
    const newer = jest.fn();
    mockFetchIfNeeded.mockImplementation(newer);
    rerender({});
    act(() => mockFocus?.());
    expect(newer).toHaveBeenCalledWith("전체");
  });
});
