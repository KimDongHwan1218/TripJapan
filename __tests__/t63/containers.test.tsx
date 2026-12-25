// 63차: 둘러보기 카테고리 컨테이너(CategoryScreen.container), 장소 상세 컨테이너(DetailScreen.container),
// 게시판 컨테이너(BoardScreen.container) — view는 가짜로 두고 넘기는 props만 본다
import React from "react";
import { Alert } from "react-native";
import { render, act } from "@testing-library/react-native";

const mockNav: any = { navigate: jest.fn(), goBack: jest.fn(), getParent: jest.fn() };
let mockParams: any = {};
let mockFocus: (() => void) | null = null;
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useNavigation: () => mockNav,
  useRoute: () => ({ params: mockParams }),
  useFocusEffect: (cb: () => void) => {
    mockFocus = cb;
  },
}));
jest.mock("@/contexts/AuthContext", () => ({ useAuth: jest.fn() }));
jest.mock("@/contexts/ToastContext", () => ({ useToast: jest.fn() }));
jest.mock("@/contexts/CommunityContext", () => ({ useCommunity: jest.fn() }));
jest.mock("@/contexts/TripContext", () => ({ useTrip: jest.fn() }));
jest.mock("@/contexts/FavoritesContext", () => ({ useFavorites: jest.fn() }));
jest.mock("@/hooks/useMyLocation", () => ({ useMyLocation: jest.fn(() => null) }));
jest.mock("@/hooks/useExploreCity", () => ({ useExploreCity: jest.fn(() => ({ city: "Tokyo" })) }));
jest.mock("@/hooks/useRouteInfo", () => ({ useRouteInfo: jest.fn(() => null) }));
jest.mock("@/hooks/useRecentPlaces", () => ({ addRecentPlace: jest.fn() }));
jest.mock("@/hooks/useHotpepperPhotos", () => ({ useHotpepperPhotos: (x: any) => x, photoFirst: (x: any) => x }));
jest.mock("@/utils/authFetch", () => ({ authFetch: jest.fn() }));
jest.mock("@/screens/search/hooks/usePlaceDetail", () => ({ usePlaceDetail: jest.fn() }));
jest.mock("@/screens/search/hooks/usePlacesInBounds", () => ({
  ...jest.requireActual("@/screens/search/hooks/usePlacesInBounds"),
  usePlacesInBounds: jest.fn(),
}));

let mockViewProps: any = null;
jest.mock("@/screens/search/CategoryScreen.view", () => ({
  __esModule: true,
  default: (p: any) => {
    mockViewProps = p;
    return null;
  },
  CATS: [
    { key: "attraction", label: "관광" },
    { key: "restaurant", label: "맛집" },
  ],
}));
jest.mock("@/screens/search/DetailScreen.view", () => (p: any) => {
  mockViewProps = p;
  return null;
});
jest.mock("@/screens/community/BoardScreen.view", () => (p: any) => {
  mockViewProps = p;
  return null;
});

import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { useCommunity } from "@/contexts/CommunityContext";
import { useTrip } from "@/contexts/TripContext";
import { useFavorites } from "@/contexts/FavoritesContext";
import { useMyLocation } from "@/hooks/useMyLocation";
import { useExploreCity } from "@/hooks/useExploreCity";
import { useRouteInfo } from "@/hooks/useRouteInfo";
import { addRecentPlace } from "@/hooks/useRecentPlaces";
import { authFetch } from "@/utils/authFetch";
import { usePlaceDetail } from "@/screens/search/hooks/usePlaceDetail";
import { usePlacesInBounds } from "@/screens/search/hooks/usePlacesInBounds";
import CategoryScreenContainer from "@/screens/search/CategoryScreen.container";
import DetailScreenContainer from "@/screens/search/DetailScreen.container";
import BoardScreenContainer from "@/screens/community/BoardScreen.container";

const flush = () => act(async () => {});

beforeEach(() => {
  mockViewProps = null;
  mockFocus = null;
  mockParams = {};
});
afterEach(() => {
  jest.restoreAllMocks();
  jest.clearAllMocks();
  jest.useRealTimers();
});

const place = (id: number, over: any = {}) => ({ id, name: `p${id}`, latitude: 35.68 + id * 0.001, longitude: 139.76, ...over });

describe("CategoryScreen.container", () => {
  const retry = jest.fn();
  const bounds = (over: any = {}) => (usePlacesInBounds as jest.Mock).mockReturnValue({ places: [], loading: false, error: null, retry, ...over });
  beforeEach(() => {
    (useTrip as jest.Mock).mockReturnValue({ tripDays: [], schedules: [] });
    (useExploreCity as jest.Mock).mockReturnValue({ city: "Tokyo" });
    (useMyLocation as jest.Mock).mockReturnValue(null);
    mockParams = { categoryKey: "restaurant" };
    bounds();
  });

  it("처음 받는 중이고 핀이 없으면 개수 대신 '찾는 중'", () => {
    bounds({ loading: true });
    render(<CategoryScreenContainer />);
    expect(mockViewProps.headline).toBe("도쿄 찾는 중");
    expect(mockViewProps.loading).toBe(true);
  });

  it("실패하고 핀이 없으면 '0곳'을 쓰지 않음, 다시 시도는 retry", () => {
    bounds({ error: "오류" });
    render(<CategoryScreenContainer />);
    expect(mockViewProps.headline).toBe("도쿄");
    mockViewProps.onRetry();
    expect(retry).toHaveBeenCalled();
  });

  it("비었으면 '0곳', 99곳·100곳 경계", () => {
    const { rerender } = render(<CategoryScreenContainer />);
    expect(mockViewProps.headline).toBe("도쿄 0곳");
    bounds({ places: Array.from({ length: 99 }, (_, i) => place(i)) });
    rerender(<CategoryScreenContainer />);
    expect(mockViewProps.headline).toBe("도쿄 99곳");
    bounds({ places: Array.from({ length: 100 }, (_, i) => place(i)) });
    rerender(<CategoryScreenContainer />);
    expect(mockViewProps.headline).toBe("도쿄 100곳+");
  });

  it("제목: categoryLabel > CATS 라벨 > '둘러보기'", () => {
    mockParams = { categoryKey: "attraction", categoryLabel: "도쿄" };
    const { rerender } = render(<CategoryScreenContainer />);
    expect(mockViewProps.title).toBe("도쿄");
    mockParams = { categoryKey: "attraction" };
    rerender(<CategoryScreenContainer />);
    expect(mockViewProps.title).toBe("관광");
  });

  it("모르는 카테고리면 제목 '둘러보기'", () => {
    mockParams = { categoryKey: "zzz" };
    render(<CategoryScreenContainer />);
    expect(mockViewProps.title).toBe("둘러보기");
  });

  it("region 파라미터가 도시면 그 도시, 아니면 둘러보기 지역", () => {
    mockParams = { categoryKey: "restaurant", region: "Osaka" };
    const { unmount } = render(<CategoryScreenContainer />);
    expect(mockViewProps.headline).toBe("오사카 0곳");
    unmount();
    mockParams = { categoryKey: "restaurant", region: "nowhere" };
    render(<CategoryScreenContainer />);
    expect(mockViewProps.headline).toBe("도쿄 0곳");
  });

  it("initialQuery가 있으면 검색 열림·제목줄에 검색어", () => {
    mockParams = { categoryKey: "restaurant", initialQuery: "라멘" };
    bounds({ places: [place(1)] });
    render(<CategoryScreenContainer />);
    expect(mockViewProps.openSearch).toBe(true);
    expect(mockViewProps.autoFocus).toBe(false);
    expect(mockViewProps.headline).toBe("'라멘' 1곳");
  });

  it("검색어 안의 도시 이름은 빼고 그 도시로 옮김", () => {
    bounds({ places: [place(1)] });
    render(<CategoryScreenContainer />);
    act(() => mockViewProps.onChangeInput("오사카 라멘"));
    act(() => mockViewProps.onSubmit());
    expect(mockViewProps.headline).toBe("'라멘' 1곳");
    expect(usePlacesInBounds).toHaveBeenLastCalledWith(expect.objectContaining({ minLat: expect.any(Number) }), "restaurant", "라멘");
  });

  it("한 글자는 자동 검색 안 함, 두 글자는 350ms 뒤", () => {
    jest.useFakeTimers();
    render(<CategoryScreenContainer />);
    act(() => mockViewProps.onChangeInput("라"));
    act(() => jest.advanceTimersByTime(500));
    expect(usePlacesInBounds).toHaveBeenLastCalledWith(expect.anything(), "restaurant", "");
    act(() => mockViewProps.onChangeInput("라멘"));
    act(() => jest.advanceTimersByTime(349));
    expect(usePlacesInBounds).toHaveBeenLastCalledWith(expect.anything(), "restaurant", "");
    act(() => jest.advanceTimersByTime(1));
    expect(usePlacesInBounds).toHaveBeenLastCalledWith(expect.anything(), "restaurant", "라멘");
  });

  it("칩: 같은 칩을 다시 누르면 전체(''), 다른 칩은 그 카테고리", () => {
    render(<CategoryScreenContainer />);
    act(() => mockViewProps.onSelectCat("restaurant"));
    expect(mockViewProps.cat).toBe("");
    act(() => mockViewProps.onSelectCat("attraction"));
    expect(mockViewProps.cat).toBe("attraction");
  });

  it("지도를 조금 움직이면 다시 찾기 없음, 30% 넘게 움직이면 보임 → 누르면 사라지고 '이 지역'", () => {
    render(<CategoryScreenContainer />);
    const r = mockViewProps.region;
    expect(mockViewProps.showRedo).toBe(false);
    act(() => mockViewProps.onRegionChange({ ...r, latitude: r.latitude + r.latitudeDelta * 0.2 }));
    expect(mockViewProps.showRedo).toBe(false);
    act(() => mockViewProps.onRegionChange({ ...r, latitude: r.latitude + r.latitudeDelta * 0.5 }));
    expect(mockViewProps.showRedo).toBe(true);
    act(() => mockViewProps.onRedo());
    expect(mockViewProps.showRedo).toBe(false);
    expect(mockViewProps.headline).toBe("이 지역 0곳");
  });

  it("많이 확대(0.5배 미만)·축소(1.6배 초과)해도 다시 찾기", () => {
    render(<CategoryScreenContainer />);
    const r = mockViewProps.region;
    act(() => mockViewProps.onRegionChange({ ...r, latitudeDelta: r.latitudeDelta * 0.4 }));
    expect(mockViewProps.showRedo).toBe(true);
    act(() => mockViewProps.onRegionChange({ ...r, latitudeDelta: r.latitudeDelta * 1.7 }));
    expect(mockViewProps.showRedo).toBe(true);
  });

  it("내 일정 장소는 여행 날짜 순서로 N일, 좌표 없거나 모르는 날은 뺌", () => {
    (useTrip as jest.Mock).mockReturnValue({
      tripDays: [
        { id: 2, date: "2026-12-02" },
        { id: 1, date: "2026-12-01" },
      ],
      schedules: [
        { id: 10, trip_day_id: 2, latitude: 35, longitude: 139 },
        { id: 11, trip_day_id: 1, latitude: 35, longitude: 139 },
        { id: 12, trip_day_id: 1, latitude: null, longitude: 139 },
        { id: 13, trip_day_id: 99, latitude: 35, longitude: 139 },
      ],
    });
    render(<CategoryScreenContainer />);
    expect(mockViewProps.myPlan).toEqual([
      { id: 10, latitude: 35, longitude: 139, day: 2 },
      { id: 11, latitude: 35, longitude: 139, day: 1 },
    ]);
  });

  it("내 위치가 없으면 거리순 칩 없음·거리순 골라도 추천순", () => {
    bounds({ places: [place(1)] });
    render(<CategoryScreenContainer />);
    expect(mockViewProps.sortOptions.map((x: any) => x.key)).toEqual(["recommended"]);
    act(() => mockViewProps.onSort("distance"));
    expect(mockViewProps.sort).toBe("recommended");
  });

  it("내 위치가 가까우면 거리순 고를 수 있음", () => {
    (useMyLocation as jest.Mock).mockReturnValue({ latitude: 35.68, longitude: 139.76 });
    bounds({ places: [place(5), place(1)] });
    render(<CategoryScreenContainer />);
    expect(mockViewProps.sortOptions.map((x: any) => x.key)).toContain("distance");
    act(() => mockViewProps.onSort("distance"));
    expect(mockViewProps.sort).toBe("distance");
    expect(mockViewProps.places.map((p: any) => p.id)).toEqual([1, 5]);
  });

  it("영역 안 0곳이면 일본 전체에서 한 번 찾고 첫 결과로 옮김(검색어마다 한 번)", async () => {
    const f = jest.spyOn(global, "fetch" as any).mockResolvedValue({ ok: true, json: async () => [{ id: 9, latitude: 34.7, longitude: 135.5 }] } as any);
    mockParams = { categoryKey: "restaurant", initialQuery: "스시" };
    const { rerender } = render(<CategoryScreenContainer />);
    await flush();
    expect(f).toHaveBeenCalledTimes(1);
    expect(String(f.mock.calls[0][0])).toContain("keyword=%EC%8A%A4%EC%8B%9C");
    expect(String(f.mock.calls[0][0])).toContain("category=restaurant");
    expect(mockViewProps.region.latitude).toBe(34.7);
    rerender(<CategoryScreenContainer />);
    await flush();
    expect(f).toHaveBeenCalledTimes(1);
  });

  it("넓게 찾기 실패는 조용히 무시", async () => {
    jest.spyOn(global, "fetch" as any).mockRejectedValue(new Error("x"));
    mockParams = { categoryKey: "restaurant", initialQuery: "스시" };
    render(<CategoryScreenContainer />);
    await flush();
    expect(mockViewProps.headline).toBe("'스시' 0곳");
  });

  it("오류면 넓게 찾기 하지 않음", async () => {
    const f = jest.spyOn(global, "fetch" as any).mockResolvedValue({ ok: true, json: async () => [] } as any);
    bounds({ error: "e" });
    mockParams = { categoryKey: "restaurant", initialQuery: "스시" };
    render(<CategoryScreenContainer />);
    await flush();
    expect(f).not.toHaveBeenCalled();
  });

  it("같은 화면에 params가 바뀌면 칩·검색어를 새 값으로", () => {
    const { rerender } = render(<CategoryScreenContainer />);
    act(() => mockViewProps.onSelectCat("attraction"));
    mockParams = { categoryKey: "cafe", initialQuery: "말차" };
    rerender(<CategoryScreenContainer />);
    expect(mockViewProps.cat).toBe("cafe");
    expect(mockViewProps.input).toBe("말차");
  });

  it("장소 열기·뒤로", () => {
    render(<CategoryScreenContainer />);
    mockViewProps.onOpen({ id: 3, source: "osm" });
    expect(mockNav.navigate).toHaveBeenCalledWith("DetailScreen", { placeId: 3, source: "osm" });
    mockViewProps.onBack();
    expect(mockNav.goBack).toHaveBeenCalled();
  });
});

describe("DetailScreen.container", () => {
  const refetch = jest.fn();
  const showToast = jest.fn();
  const toggleFavorite = jest.fn();
  const addSchedule = jest.fn();
  const detail = (over: any = {}) => (usePlaceDetail as jest.Mock).mockReturnValue({ place: null, youtuberMeta: null, loading: false, error: null, refetch, ...over });
  const full = (over: any = {}) => ({ id: 7, name: "Senso-ji", name_ko: "센소지", address: "아사쿠사", category: "attraction", latitude: 35.71, longitude: 139.79, reviews: [], images: [], thumbnail_url: "t.jpg", ...over });
  const trip = (over: any = {}) =>
    (useTrip as jest.Mock).mockReturnValue({
      activeTrip: null,
      tripDays: [],
      schedules: [],
      addSchedule,
      tripsState: { status: "ready" },
      activeTripState: { status: "ready" },
      ...over,
    });
  beforeEach(() => {
    mockParams = { placeId: 7, source: "osm" };
    detail();
    trip();
    (useMyLocation as jest.Mock).mockReturnValue(null);
    (useRouteInfo as jest.Mock).mockReturnValue(null);
    (useToast as jest.Mock).mockReturnValue({ showToast });
    (useFavorites as jest.Mock).mockReturnValue({ isFavorite: () => false, toggleFavorite });
    (useAuth as jest.Mock).mockReturnValue({ user: { id: 1 }, accessToken: "tok", refreshAccessToken: jest.fn() });
  });

  it("받는 중·오류를 그대로 넘기고 다시 시도는 refetch", () => {
    detail({ loading: true, error: "실패" });
    render(<DetailScreenContainer />);
    expect(mockViewProps.loading).toBe(true);
    expect(mockViewProps.error).toBe("실패");
    mockViewProps.onRetry();
    expect(refetch).toHaveBeenCalled();
    expect(addRecentPlace).not.toHaveBeenCalled();
  });

  it("첫 포커스는 건너뛰고 다시 돌아오면 refetch", () => {
    render(<DetailScreenContainer />);
    act(() => mockFocus!());
    expect(refetch).not.toHaveBeenCalled();
    act(() => mockFocus!());
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it("장소를 받으면 최근 본 곳에 한국어 이름으로 기록", () => {
    detail({ place: full() });
    render(<DetailScreenContainer />);
    expect(addRecentPlace).toHaveBeenCalledWith({ placeId: 7, source: "osm", name: "센소지", category: "attraction", thumbnail_url: "t.jpg" });
  });

  it("즐겨찾기 저장 성공·취소·실패 토스트", async () => {
    detail({ place: full() });
    toggleFavorite.mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error("x"));
    render(<DetailScreenContainer />);
    await act(() => mockViewProps.onToggleFavorite());
    expect(showToast).toHaveBeenLastCalledWith("저장했어요.", "success");
    await act(() => mockViewProps.onToggleFavorite());
    expect(showToast).toHaveBeenLastCalledWith("즐겨찾기 저장에 실패했어요. 다시 시도해주세요.", "error");
  });

  it("이미 저장한 곳이면 favorited, 누르면 '저장을 취소했어요.'", async () => {
    detail({ place: full() });
    (useFavorites as jest.Mock).mockReturnValue({ isFavorite: (id: number) => id === 7, toggleFavorite: jest.fn().mockResolvedValue(undefined) });
    render(<DetailScreenContainer />);
    expect(mockViewProps.favorited).toBe(true);
    await act(() => mockViewProps.onToggleFavorite());
    expect(showToast).toHaveBeenLastCalledWith("저장을 취소했어요.", "info");
  });

  it("유튜버 장소는 즐겨찾기·리뷰 쓰기 없음", () => {
    mockParams = { placeId: "yt-1", source: "youtuber" };
    detail({ place: full({ id: "yt-1" }) });
    render(<DetailScreenContainer />);
    expect(mockViewProps.onToggleFavorite).toBeUndefined();
    expect(mockViewProps.onPressWriteReview).toBeUndefined();
    expect(mockViewProps.favorited).toBe(false);
  });

  it("편의시설은 리뷰 쓰기·담기 없음", () => {
    detail({ place: full({ source: "facility" }) });
    render(<DetailScreenContainer />);
    expect(mockViewProps.onPressWriteReview).toBeUndefined();
    expect(mockViewProps.onGoPlan).toBeUndefined();
  });

  it("리뷰 쓰기는 장소 정보와 함께 이동, 내 리뷰 있으면 hasMyReview", () => {
    detail({ place: full({ reviews: [{ id: 3, user_id: "1", rating: 5 }] }) });
    render(<DetailScreenContainer />);
    expect(mockViewProps.hasMyReview).toBe(true);
    mockViewProps.onPressWriteReview();
    expect(mockNav.navigate).toHaveBeenCalledWith("ReviewWrite", { placeId: 7, placeName: "센소지", placeThumb: "t.jpg", placeCategory: "attraction" });
  });

  it("여행이 없으면 담기 대신 일정 탭으로(여행 받는 중엔 없음)", () => {
    detail({ place: full() });
    trip({ tripsState: { status: "loading" } });
    const { rerender } = render(<DetailScreenContainer />);
    expect(mockViewProps.onGoPlan).toBeUndefined();
    trip();
    const parent = { navigate: jest.fn() };
    mockNav.getParent.mockReturnValue(parent);
    rerender(<DetailScreenContainer />);
    mockViewProps.onGoPlan();
    expect(parent.navigate).toHaveBeenCalledWith("일정");
    expect(showToast).toHaveBeenCalledWith("여행을 먼저 만들면 일정에 담을 수 있어요", "info");
  });

  it("다가오는 여행이면 일차 목록·담기, 이미 담긴 날은 다시 안 담음", async () => {
    detail({ place: full() });
    trip({
      activeTrip: { id: 1, start_date: "2099-01-01", end_date: "2099-01-02" },
      tripDays: [
        { id: 11, date: "2099-01-01" },
        { id: 12, date: "2099-01-02" },
      ],
      schedules: [{ trip_day_id: 11, place_id: 7, place_name: "x" }],
    });
    addSchedule.mockResolvedValue(undefined);
    render(<DetailScreenContainer />);
    expect(mockViewProps.planDays).toEqual(["1일차 · 1.1", "2일차 · 1.2"]);
    expect(mockViewProps.plannedDay).toBe(0);
    await act(() => mockViewProps.onAddToDay(0));
    expect(addSchedule).not.toHaveBeenCalled();
    await act(() => mockViewProps.onAddToDay(1));
    expect(addSchedule).toHaveBeenCalledWith(12, expect.objectContaining({ place_name: "센소지", place_id: 7, notes: "아사쿠사" }));
    expect(showToast).toHaveBeenLastCalledWith("2일차에 담았어요", "success");
  });

  it("담기 실패 토스트", async () => {
    detail({ place: full() });
    trip({ activeTrip: { id: 1, start_date: "2099-01-01", end_date: "2099-01-01" }, tripDays: [{ id: 11, date: "2099-01-01" }] });
    addSchedule.mockRejectedValue(new Error("x"));
    render(<DetailScreenContainer />);
    await act(() => mockViewProps.onAddToDay(0));
    expect(showToast).toHaveBeenLastCalledWith("일정에 담지 못했어요. 다시 시도해 주세요.", "error");
  });

  it("리뷰 삭제: 확인창 → 성공이면 토스트·refetch, 실패는 서버 한국어 문구", async () => {
    detail({ place: full() });
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    (authFetch as jest.Mock)
      .mockResolvedValueOnce({ ok: true })
      .mockResolvedValueOnce({ ok: false, json: async () => ({ message: "7일이 지나 지울 수 없어요" }) });
    render(<DetailScreenContainer />);
    mockViewProps.onDeleteReview(3);
    const del = (alert.mock.calls[0][2] as any[]).find((b) => b.text === "삭제");
    await act(() => del.onPress());
    expect(authFetch).toHaveBeenCalledWith("https://api.test/places/7/reviews/3", { method: "DELETE" }, { token: "tok" }, expect.any(Function));
    expect(showToast).toHaveBeenLastCalledWith("리뷰가 삭제됐어요.", "success");
    expect(refetch).toHaveBeenCalled();
    await act(() => del.onPress());
    expect(showToast).toHaveBeenLastCalledWith("7일이 지나 지울 수 없어요", "error");
  });

  it("리뷰 신고: 사유 고르면 보냄, 영어 오류는 기본 문구", async () => {
    detail({ place: full() });
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    (authFetch as jest.Mock).mockResolvedValueOnce({ ok: true }).mockResolvedValueOnce({ ok: false, json: async () => ({ message: "bad" }) });
    render(<DetailScreenContainer />);
    mockViewProps.onReportReview(4);
    const spam = (alert.mock.calls[0][2] as any[]).find((b) => b.text === "스팸");
    await act(() => spam.onPress());
    expect(JSON.parse((authFetch as jest.Mock).mock.calls[0][1].body)).toEqual({ reason: "스팸" });
    expect(showToast).toHaveBeenLastCalledWith("신고가 접수됐어요.", "success");
    await act(() => spam.onPress());
    expect(showToast).toHaveBeenLastCalledWith("신고 접수에 실패했어요. 다시 시도해주세요.", "error");
  });

  it("내 위치가 300km 넘게 멀면 거리·위치 숨김", () => {
    detail({ place: full() });
    (useMyLocation as jest.Mock).mockReturnValue({ latitude: 37.56, longitude: 126.97 });
    render(<DetailScreenContainer />);
    expect(mockViewProps.distanceKm).toBeNull();
    expect(mockViewProps.me).toBeNull();
    expect(mockViewProps.walk).toBeNull();
  });
});

describe("BoardScreen.container", () => {
  const api = (over: any = {}) => ({
    getPosts: jest.fn(() => []),
    isLoading: jest.fn(() => false),
    isLoadingMore: jest.fn(() => false),
    refreshPosts: jest.fn(async () => {}),
    loadMorePosts: jest.fn(),
    fetchPostsIfNeeded: jest.fn(),
    getError: jest.fn(() => null),
    loadMoreFailed: jest.fn(() => false),
    ...over,
  });

  it("'all' 게시판은 '전체'로 받고 글쓰기는 자유게시판", () => {
    const c = api();
    (useCommunity as jest.Mock).mockReturnValue(c);
    mockParams = { board: { key: "all", label: "전체" } };
    render(<BoardScreenContainer />);
    act(() => mockFocus!());
    expect(c.fetchPostsIfNeeded).toHaveBeenCalledWith("전체");
    expect(c.getPosts).toHaveBeenCalledWith("전체");
    mockViewProps.onPressCreate();
    expect(mockNav.navigate).toHaveBeenCalledWith("PostCreateScreen", { boardType: "free" });
  });

  it("게시판별 키로 받고 상태(로딩·오류·더보기 실패)를 넘김", () => {
    const c = api({ isLoading: jest.fn(() => true), getError: jest.fn(() => "오류"), loadMoreFailed: jest.fn(() => true), isLoadingMore: jest.fn(() => true) });
    (useCommunity as jest.Mock).mockReturnValue(c);
    mockParams = { board: { key: "qna", label: "질문" } };
    render(<BoardScreenContainer />);
    expect(mockViewProps.loading).toBe(true);
    expect(mockViewProps.error).toBe("오류");
    expect(mockViewProps.loadMoreFailed).toBe(true);
    expect(mockViewProps.loadingMore).toBe(true);
    mockViewProps.onPressCreate();
    expect(mockNav.navigate).toHaveBeenCalledWith("PostCreateScreen", { boardType: "qna" });
  });

  it("더 받기·더 받기 다시 시도(force)", () => {
    const c = api();
    (useCommunity as jest.Mock).mockReturnValue(c);
    mockParams = { board: { key: "qna" } };
    render(<BoardScreenContainer />);
    mockViewProps.onLoadMore();
    expect(c.loadMorePosts).toHaveBeenLastCalledWith("qna");
    mockViewProps.onRetryMore();
    expect(c.loadMorePosts).toHaveBeenLastCalledWith("qna", true);
  });

  it("당겨서 새로고침 동안 refreshing true → 끝나면 false", async () => {
    let done!: () => void;
    const c = api({ refreshPosts: jest.fn(() => new Promise<void>((r) => (done = r))) });
    (useCommunity as jest.Mock).mockReturnValue(c);
    mockParams = { board: { key: "qna" } };
    render(<BoardScreenContainer />);
    let p: any;
    act(() => {
      p = mockViewProps.onRefresh();
    });
    expect(mockViewProps.refreshing).toBe(true);
    await act(async () => {
      done();
      await p;
    });
    expect(mockViewProps.refreshing).toBe(false);
  });

  it("글 누르면 상세, 뒤로", () => {
    (useCommunity as jest.Mock).mockReturnValue(api());
    mockParams = { board: { key: "qna" } };
    render(<BoardScreenContainer />);
    mockViewProps.onPressPost(42);
    expect(mockNav.navigate).toHaveBeenCalledWith("PostDetailScreen", { postId: 42 });
    mockViewProps.onGoBack();
    expect(mockNav.goBack).toHaveBeenCalled();
  });

  it("포커스할 때마다 최신 fetchPostsIfNeeded를 부름", () => {
    const c1 = api();
    const c2 = api();
    (useCommunity as jest.Mock).mockReturnValue(c1);
    mockParams = { board: { key: "qna" } };
    const { rerender } = render(<BoardScreenContainer />);
    (useCommunity as jest.Mock).mockReturnValue(c2);
    rerender(<BoardScreenContainer />);
    act(() => mockFocus!());
    expect(c2.fetchPostsIfNeeded).toHaveBeenCalledWith("qna");
    expect(c1.fetchPostsIfNeeded).not.toHaveBeenCalled();
  });
});
