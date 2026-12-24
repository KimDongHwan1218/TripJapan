// 홈 컨테이너(screens/home/HomeScreen.container) — view는 props만 받으므로 view를 목으로 바꿔 넘기는 값과 이동을 확인.
// 여행 불러오는 중/실패(다시 시도)/오늘·첫날 일정 고르기/채운 날 수/도시 없음 기본값 도쿄/각 버튼 이동.
// 테스트 28차(tests-screens-28). 공통 목은 __tests__/jest.setup.tsx
import React from "react";
import { render, act } from "@testing-library/react-native";

let mockProps: any = null;
jest.mock("@/screens/home/HomeScreen.view", () => ({
  __esModule: true,
  default: (p: any) => {
    mockProps = p;
    return null;
  },
}));

const mockStack = { navigate: jest.fn() };
let mockFocus: (() => void) | null = null;
jest.mock("@react-navigation/native", () => ({
  useNavigation: () => mockStack,
  useFocusEffect: (cb: () => void) => {
    mockFocus = cb;
  },
}));

jest.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: mockUser }) }));
let mockUser: any = { nickname: "동환" };

const mockLoadTrips = jest.fn();
let mockTrip: any;
jest.mock("@/contexts/TripContext", () => ({ useTrip: () => mockTrip }));

const mockRefreshWeather = jest.fn();
const mockRefreshRate = jest.fn();
const mockWeatherCity = jest.fn();
jest.mock("@/screens/home/hooks/useWeather", () => ({
  useWeather: (city: string) => {
    mockWeatherCity(city);
    return { weatherCode: 1, temperature: 3, failed: false, refreshIfStale: mockRefreshWeather };
  },
}));
jest.mock("@/screens/home/hooks/useExchangeRate", () => ({
  useExchangeRate: () => ({ exchangeRate: 9.1, exchangeRateDiff: -0.2, failed: true, refreshIfStale: mockRefreshRate }),
}));
const mockPicksRegion = jest.fn();
jest.mock("@/screens/home/hooks/useYoutuberPicks", () => ({
  useYoutuberPicks: (r: string) => {
    mockPicksRegion(r);
    return { places: [{ id: 5 }], loading: true };
  },
}));

import HomeScreenContainer from "@/screens/home/HomeScreen.container";

const base = (over: any = {}) => ({
  activeTrip: null,
  tripDays: [],
  schedules: [],
  tripsState: { status: "success" },
  activeTripState: { status: "success" },
  loadTrips: mockLoadTrips,
  ...over,
});

const sc = (id: number, day: number, sort = 0) => ({ id, trip_day_id: day, activity: `곳${id}`, notes: null, time: "00:00", place_name: "", latitude: null, longitude: null, place_id: null, sort_order: sort });

beforeEach(() => {
  jest.useFakeTimers({ now: new Date(2026, 11, 24, 10, 0, 0) });
  mockProps = null;
  mockFocus = null;
  mockUser = { nickname: "동환" };
  jest.clearAllMocks();
});
afterEach(() => jest.useRealTimers());

it("여행이 없고 목록을 불러오는 중이면 tripLoading, 도시는 기본 도쿄·유튜버 픽은 빈 지역", () => {
  mockTrip = base({ tripsState: { status: "loading" } });
  render(<HomeScreenContainer />);
  expect(mockProps.tripLoading).toBe(true);
  expect(mockProps.tripLoadFailed).toBe(false);
  expect(mockProps.city).toBe("Tokyo");
  expect(mockWeatherCity).toHaveBeenCalledWith("Tokyo");
  expect(mockPicksRegion).toHaveBeenCalledWith("");
  expect(mockProps.tripPhase).toBeNull();
});

it("idle도 불러오는 중으로 봄(첫 실행에 '여행 없음'이 잠깐 뜨지 않게)", () => {
  mockTrip = base({ tripsState: { status: "idle" } });
  render(<HomeScreenContainer />);
  expect(mockProps.tripLoading).toBe(true);
});

it("목록 실패면 tripLoadFailed, 다시 시도는 loadTrips를 부름", () => {
  mockTrip = base({ tripsState: { status: "error" } });
  render(<HomeScreenContainer />);
  expect(mockProps.tripLoadFailed).toBe(true);
  expect(mockProps.tripLoading).toBe(false);
  mockProps.onRetryTrip();
  expect(mockLoadTrips).toHaveBeenCalledTimes(1);
});

it("활성 여행 불러오기 실패(activeTripState error)도 실패로", () => {
  mockTrip = base({ activeTripState: { status: "error" } });
  render(<HomeScreenContainer />);
  expect(mockProps.tripLoadFailed).toBe(true);
});

it("여행이 있으면 실패 상태여도 실패·로딩을 띄우지 않음", () => {
  mockTrip = base({
    activeTrip: { id: 1, city: "Osaka", start_date: "2026-12-20", end_date: "2026-12-26" },
    tripsState: { status: "error" },
    activeTripState: { status: "loading" },
  });
  render(<HomeScreenContainer />);
  expect(mockProps.tripLoadFailed).toBe(false);
  expect(mockProps.tripLoading).toBe(false);
  expect(mockProps.city).toBe("Osaka");
  expect(mockPicksRegion).toHaveBeenCalledWith("Osaka");
});

it("여행 중이면 오늘 날짜의 일정만, sort_order 순서로", () => {
  mockTrip = base({
    activeTrip: { id: 1, city: "Tokyo", start_date: "2026-12-23", end_date: "2026-12-25" },
    tripDays: [
      { id: 10, date: "2026-12-23" },
      { id: 11, date: "2026-12-24T00:00:00" },
      { id: 12, date: "2026-12-25" },
    ],
    schedules: [sc(1, 10), sc(2, 11, 1), sc(3, 11, 0), sc(4, 12)],
  });
  render(<HomeScreenContainer />);
  expect(mockProps.todaySchedules.map((s: any) => s.id)).toEqual([3, 2]);
  expect(mockProps.dayDate).toBe("2026-12-24T00:00:00");
  expect(mockProps.plannedCount).toBe(4);
  expect(mockProps.filledDays).toBe(3);
  expect(mockProps.tripPhase.status).toBe("ONGOING");
});

it("떠나기 전이면 첫날 일정을 보여 줌", () => {
  mockTrip = base({
    activeTrip: { id: 1, city: "Tokyo", start_date: "2026-12-30", end_date: "2027-01-01" },
    tripDays: [
      { id: 20, date: "2026-12-30" },
      { id: 21, date: "2026-12-31" },
    ],
    schedules: [sc(7, 20), sc(8, 21)],
  });
  render(<HomeScreenContainer />);
  expect(mockProps.todaySchedules.map((s: any) => s.id)).toEqual([7]);
  expect(mockProps.dayDate).toBe("2026-12-30");
  expect(mockProps.filledDays).toBe(2);
});

it("다녀온 뒤(POST)엔 오늘 날도 첫날도 아니라 빈 일정·dayDate null", () => {
  mockTrip = base({
    activeTrip: { id: 1, city: "Tokyo", start_date: "2026-12-01", end_date: "2026-12-03" },
    tripDays: [{ id: 30, date: "2026-12-01" }],
    schedules: [sc(9, 30)],
  });
  render(<HomeScreenContainer />);
  expect(mockProps.todaySchedules).toEqual([]);
  expect(mockProps.dayDate).toBeNull();
});

it("닉네임이 없으면 빈 문자열, 환율·날씨 값은 훅 그대로", () => {
  mockUser = null;
  mockTrip = base();
  render(<HomeScreenContainer />);
  expect(mockProps.nickname).toBe("");
  expect(mockProps.exchangeRate).toBe(9.1);
  expect(mockProps.exchangeRateFailed).toBe(true);
  expect(mockProps.temperature).toBe(3);
  expect(mockProps.youtuberPicksLoading).toBe(true);
});

it("화면에 돌아오면(포커스) 날씨·환율을 오래됐을 때만 다시 받음", () => {
  mockTrip = base();
  render(<HomeScreenContainer />);
  act(() => mockFocus!());
  expect(mockRefreshWeather).toHaveBeenCalledTimes(1);
  expect(mockRefreshRate).toHaveBeenCalledTimes(1);
});

it("리뷰 버튼: 여행이 있으면 지난 여행 화면으로 여행 정보와 함께, 없으면 일정 탭만", () => {
  mockTrip = base({ activeTrip: { id: 3, city: "Kyoto", start_date: "2026-12-01", end_date: "2026-12-02" } });
  render(<HomeScreenContainer />);
  mockProps.onPressReview();
  expect(mockStack.navigate).toHaveBeenLastCalledWith("일정", {
    screen: "PastTripScreen",
    params: { tripId: 3, city: "Kyoto", start_date: "2026-12-01", end_date: "2026-12-02" },
    initial: false,
  });
  mockTrip = base();
  render(<HomeScreenContainer />);
  mockProps.onPressReview();
  expect(mockStack.navigate).toHaveBeenLastCalledWith("일정");
});

it("날씨 상세는 도시 한국어 이름으로, 장소는 source를 넘겨 상세로, 글은 타비톡 상세로", () => {
  mockTrip = base({ activeTrip: { id: 3, city: "Osaka", start_date: "2026-12-20", end_date: "2026-12-26" } });
  render(<HomeScreenContainer />);
  mockProps.onPressWeather();
  expect(mockStack.navigate).toHaveBeenLastCalledWith("WeatherDetail", { city: "오사카" });
  mockProps.onPressPlace({ id: 77, source: "youtuber" });
  expect(mockStack.navigate).toHaveBeenLastCalledWith("검색", { screen: "DetailScreen", params: { placeId: 77, source: "youtuber" }, initial: false });
  mockProps.onPressTaviTalkPost(42);
  expect(mockStack.navigate).toHaveBeenLastCalledWith("타비톡", { screen: "PostDetailScreen", params: { postId: 42 }, initial: false });
  mockProps.onPressCity("Sapporo");
  expect(mockStack.navigate).toHaveBeenLastCalledWith("일정", { screen: "SchedulingScreen", params: { createCity: "Sapporo", from: "home" } });
  mockProps.onPressEmergency();
  expect(mockStack.navigate).toHaveBeenLastCalledWith("EmergencyContacts");
});
