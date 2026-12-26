// 홈 container(HomeScreen.container) — view를 가짜로 바꿔 넘기는 props만 본다(테스트 93차).
// 여행 상태(읽는 중·실패·없음·있음) → tripLoading/tripLoadFailed, 오늘/첫날 일정 고르기, 채운 날 수,
// 각 onPress가 어느 탭·스택으로 가는지, 포커스 때 날씨·환율 refreshIfStale, 도시 없으면 도쿄.
// 2026-12-26 오토파일럿(tests-screens-93). 공통 목은 __tests__/jest.setup.tsx
import React from "react";
import { render } from "@testing-library/react-native";
import HomeScreenContainer from "@/screens/home/HomeScreen.container";
import { ymd } from "@/domain/scheduleStatus";

const mockNav = { navigate: jest.fn(), goBack: jest.fn() };
jest.mock("@react-navigation/native", () => {
  const R = jest.requireActual("react");
  return {
    ...jest.requireActual("@react-navigation/native"),
    useNavigation: () => mockNav,
    // 포커스 = 마운트 한 번으로 봄(NavigationContainer 없이)
    useFocusEffect: (cb: () => void) => R.useEffect(cb, [cb]),
  };
});

let mockUser: Record<string, unknown> | null = { id: "1", nickname: "여행자" };
jest.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: mockUser }) }));

type St = { status: string };
let mockTrip: {
  activeTrip: Record<string, unknown> | null;
  tripDays: { id: number; trip_id: number; date: string }[];
  schedules: Record<string, unknown>[];
  tripsState: St;
  activeTripState: St;
  loadTrips: jest.Mock;
};
jest.mock("@/contexts/TripContext", () => ({ useTrip: () => mockTrip }));

const mockWeatherRefresh = jest.fn();
const mockRateRefresh = jest.fn();
let mockWeather = { weatherCode: 1, temperature: 12, failed: false, refreshIfStale: mockWeatherRefresh };
let mockRate = { exchangeRate: 9.1, exchangeRateDiff: 0.2, failed: false, refreshIfStale: mockRateRefresh };
const mockWeatherCity = jest.fn();
const mockPicksCity = jest.fn();
jest.mock("@/screens/home/hooks/useWeather", () => ({
  useWeather: (c: string) => {
    mockWeatherCity(c);
    return mockWeather;
  },
}));
jest.mock("@/screens/home/hooks/useExchangeRate", () => ({ useExchangeRate: () => mockRate }));
let mockPicks = { places: [] as unknown[], loading: false };
jest.mock("@/screens/home/hooks/useYoutuberPicks", () => ({
  useYoutuberPicks: (c: string) => {
    mockPicksCity(c);
    return mockPicks;
  },
}));

// view는 props만 잡음
let props: Record<string, any> = {};
jest.mock("@/screens/home/HomeScreen.view", () => (p: Record<string, unknown>) => {
  props = p;
  return null;
});

const DAY = 24 * 60 * 60 * 1000;
const dayStr = (offset: number) => ymd(new Date(Date.now() + offset * DAY));
const sch = (id: number, dayId: number, extra: Record<string, unknown> = {}) => ({
  id,
  trip_day_id: dayId,
  activity: `일정${id}`,
  notes: null,
  time: "10:00",
  place_name: `장소${id}`,
  latitude: null,
  longitude: null,
  place_id: null,
  sort_order: null,
  ...extra,
});

beforeEach(() => {
  jest.clearAllMocks();
  props = {};
  mockUser = { id: "1", nickname: "여행자" };
  mockWeather = { weatherCode: 1, temperature: 12, failed: false, refreshIfStale: mockWeatherRefresh };
  mockRate = { exchangeRate: 9.1, exchangeRateDiff: 0.2, failed: false, refreshIfStale: mockRateRefresh };
  mockPicks = { places: [], loading: false };
  mockTrip = {
    activeTrip: null,
    tripDays: [],
    schedules: [],
    tripsState: { status: "success" },
    activeTripState: { status: "success" },
    loadTrips: jest.fn(),
  };
});

const withTrip = (startOffset: number, endOffset: number, city = "Osaka") => {
  mockTrip.activeTrip = { id: 7, city, start_date: dayStr(startOffset), end_date: dayStr(endOffset) };
  const days = [];
  for (let o = startOffset, id = 100; o <= endOffset; o++, id++) days.push({ id, trip_id: 7, date: dayStr(o) });
  mockTrip.tripDays = days;
};

describe("여행 상태 → 읽는 중·실패", () => {
  test("여행 목록 idle이면 읽는 중, 실패 아님", () => {
    mockTrip.tripsState = { status: "idle" };
    render(<HomeScreenContainer />);
    expect(props.tripLoading).toBe(true);
    expect(props.tripLoadFailed).toBe(false);
  });

  test("여행 목록 loading이면 읽는 중", () => {
    mockTrip.tripsState = { status: "loading" };
    render(<HomeScreenContainer />);
    expect(props.tripLoading).toBe(true);
  });

  test("목록은 다 읽고 activeTrip을 읽는 중이어도 읽는 중", () => {
    mockTrip.activeTripState = { status: "loading" };
    render(<HomeScreenContainer />);
    expect(props.tripLoading).toBe(true);
    expect(props.tripLoadFailed).toBe(false);
  });

  test("목록 error면 실패, 읽는 중 아님", () => {
    mockTrip.tripsState = { status: "error" };
    render(<HomeScreenContainer />);
    expect(props.tripLoadFailed).toBe(true);
    expect(props.tripLoading).toBe(false);
  });

  test("activeTrip error도 실패", () => {
    mockTrip.activeTripState = { status: "error" };
    render(<HomeScreenContainer />);
    expect(props.tripLoadFailed).toBe(true);
  });

  test("의심점: 목록 loading + activeTrip error면 읽는 중·실패가 동시에 true", () => {
    // 의심점: tripLoading과 tripLoadFailed가 서로를 배제하지 않음 — 다시 시도(loadTrips) 중에 이전 activeTrip 오류가 남아 있으면
    // view가 둘 중 무엇을 먼저 보느냐에 따라 오류 문구와 자리표시가 섞일 수 있음. 현재 동작대로 둘 다 true
    mockTrip.tripsState = { status: "loading" };
    mockTrip.activeTripState = { status: "error" };
    render(<HomeScreenContainer />);
    expect(props.tripLoading).toBe(true);
    expect(props.tripLoadFailed).toBe(true);
  });

  test("둘 다 success면 여행 없음(읽는 중·실패 둘 다 false)", () => {
    render(<HomeScreenContainer />);
    expect(props.tripLoading).toBe(false);
    expect(props.tripLoadFailed).toBe(false);
    expect(props.activeTrip).toBeNull();
    expect(props.tripPhase).toBeNull();
  });

  test("activeTrip이 있으면 목록이 error여도 읽는 중·실패 아님", () => {
    withTrip(3, 5);
    mockTrip.tripsState = { status: "error" };
    render(<HomeScreenContainer />);
    expect(props.tripLoading).toBe(false);
    expect(props.tripLoadFailed).toBe(false);
  });

  test("다시 시도(onRetryTrip)는 loadTrips를 인자 없이 부름", () => {
    mockTrip.tripsState = { status: "error" };
    render(<HomeScreenContainer />);
    props.onRetryTrip();
    expect(mockTrip.loadTrips).toHaveBeenCalledTimes(1);
    expect(mockTrip.loadTrips).toHaveBeenCalledWith();
  });
});

describe("도시·닉네임·훅 인자", () => {
  test("여행이 없으면 도시는 Tokyo, 유튜버 PICK은 빈 도시로", () => {
    render(<HomeScreenContainer />);
    expect(props.city).toBe("Tokyo");
    expect(mockWeatherCity).toHaveBeenCalledWith("Tokyo");
    expect(mockPicksCity).toHaveBeenCalledWith("");
  });

  test("여행 도시가 있으면 날씨·PICK 모두 그 도시", () => {
    withTrip(2, 4, "Osaka");
    render(<HomeScreenContainer />);
    expect(props.city).toBe("Osaka");
    expect(mockWeatherCity).toHaveBeenCalledWith("Osaka");
    expect(mockPicksCity).toHaveBeenCalledWith("Osaka");
  });

  test("비로그인이면 닉네임은 빈 문자열", () => {
    mockUser = null;
    render(<HomeScreenContainer />);
    expect(props.nickname).toBe("");
  });

  test("날씨·환율 값과 실패 여부를 그대로 넘김", () => {
    mockWeather = { ...mockWeather, failed: true, temperature: -3 };
    mockRate = { ...mockRate, failed: true, exchangeRate: 0, exchangeRateDiff: -0.5 };
    render(<HomeScreenContainer />);
    expect(props.weatherFailed).toBe(true);
    expect(props.temperature).toBe(-3);
    expect(props.exchangeRateFailed).toBe(true);
    expect(props.exchangeRate).toBe(0);
    expect(props.exchangeRateDiff).toBe(-0.5);
  });

  test("유튜버 PICK 목록·로딩을 그대로 넘김", () => {
    mockPicks = { places: [{ id: "y1" }], loading: true };
    render(<HomeScreenContainer />);
    expect(props.youtuberPicks).toEqual([{ id: "y1" }]);
    expect(props.youtuberPicksLoading).toBe(true);
  });

  test("포커스 때 날씨·환율 refreshIfStale을 한 번씩", () => {
    render(<HomeScreenContainer />);
    expect(mockWeatherRefresh).toHaveBeenCalledTimes(1);
    expect(mockRateRefresh).toHaveBeenCalledTimes(1);
  });
});

describe("오늘/첫날 일정", () => {
  test("여행 중이면 오늘 날짜의 일정만, dayDate는 오늘", () => {
    withTrip(-1, 1);
    mockTrip.schedules = [sch(1, 100), sch(2, 101), sch(3, 101), sch(4, 102)];
    render(<HomeScreenContainer />);
    expect(props.tripPhase.status).toBe("ONGOING");
    expect(props.tripPhase.dayNumber).toBe(2);
    expect(props.todaySchedules.map((s: { id: number }) => s.id)).toEqual([2, 3]);
    expect(props.dayDate).toBe(dayStr(0));
  });

  test("떠나기 전이면 첫날(tripDays[0]) 일정", () => {
    withTrip(5, 7);
    mockTrip.schedules = [sch(1, 100), sch(2, 102)];
    render(<HomeScreenContainer />);
    expect(props.tripPhase.status).toBe("PRE");
    expect(props.todaySchedules.map((s: { id: number }) => s.id)).toEqual([1]);
    expect(props.dayDate).toBe(dayStr(5));
  });

  test("의심점: 떠나기 전 tripDays 순서가 뒤섞이면 첫날이 아닌 배열 첫 칸을 보여 줌", () => {
    // 의심점: HomeScreen.container의 todayDay 대체값이 tripDays[0] — 날짜순 정렬을 가정함.
    // TripContext가 정렬해 주지 않으면 셋째 날 일정이 '첫날 일정'으로 보임. 현재 동작대로 배열 첫 칸
    withTrip(5, 7);
    mockTrip.tripDays = [...mockTrip.tripDays].reverse();
    mockTrip.schedules = [sch(1, 100), sch(2, 102)];
    render(<HomeScreenContainer />);
    expect(props.dayDate).toBe(dayStr(7));
    expect(props.todaySchedules.map((s: { id: number }) => s.id)).toEqual([2]);
  });

  test("끝난 여행이면 오늘 일정 없음, dayDate null", () => {
    withTrip(-5, -3);
    mockTrip.schedules = [sch(1, 100)];
    render(<HomeScreenContainer />);
    expect(props.tripPhase.status).toBe("POST");
    expect(props.todaySchedules).toEqual([]);
    expect(props.dayDate).toBeNull();
  });

  test("여행 중인데 오늘 날짜의 tripDay가 없으면 일정 없음(첫날로 대체하지 않음)", () => {
    withTrip(-1, 1);
    mockTrip.tripDays = mockTrip.tripDays.filter((d) => d.date !== dayStr(0));
    mockTrip.schedules = [sch(1, 100)];
    render(<HomeScreenContainer />);
    expect(props.todaySchedules).toEqual([]);
    expect(props.dayDate).toBeNull();
  });

  test("tripDay.date에 시간이 붙어 와도 앞 10자리로 오늘을 찾음", () => {
    withTrip(0, 1);
    mockTrip.tripDays = mockTrip.tripDays.map((d) => ({ ...d, date: `${d.date}T00:00:00.000Z` }));
    mockTrip.schedules = [sch(9, 100)];
    render(<HomeScreenContainer />);
    expect(props.todaySchedules.map((s: { id: number }) => s.id)).toEqual([9]);
  });

  test("plannedCount는 전체 일정 수, filledDays는 일정이 하나라도 있는 날 수", () => {
    withTrip(2, 5);
    mockTrip.schedules = [sch(1, 100), sch(2, 100), sch(3, 103), sch(4, 999)];
    render(<HomeScreenContainer />);
    expect(props.plannedCount).toBe(4);
    // 999는 여행에 없는 날 — 채운 날에 안 셈
    expect(props.filledDays).toBe(2);
  });

  test("여행이 없으면 일정 0, 채운 날 0", () => {
    render(<HomeScreenContainer />);
    expect(props.plannedCount).toBe(0);
    expect(props.filledDays).toBe(0);
    expect(props.todaySchedules).toEqual([]);
  });
});

describe("이동", () => {
  test("내 여행·니루톡 → 탭 이름으로", () => {
    render(<HomeScreenContainer />);
    props.onPressMyTrip();
    props.onPressTaviTalk();
    expect(mockNav.navigate).toHaveBeenNthCalledWith(1, "일정");
    expect(mockNav.navigate).toHaveBeenNthCalledWith(2, "타비톡");
  });

  test("검색 → 검색 탭 SearchHomeScreen(빈 검색어)", () => {
    render(<HomeScreenContainer />);
    props.onPressSearch();
    expect(mockNav.navigate).toHaveBeenCalledWith("검색", { screen: "SearchHomeScreen", params: { query: "" } });
  });

  test("후기 남기기: 여행이 있으면 PastTripScreen(여행 정보, initial false)", () => {
    withTrip(-5, -3, "Osaka");
    render(<HomeScreenContainer />);
    props.onPressReview();
    expect(mockNav.navigate).toHaveBeenCalledWith("일정", {
      screen: "PastTripScreen",
      params: { tripId: 7, city: "Osaka", start_date: dayStr(-5), end_date: dayStr(-3) },
      initial: false,
    });
  });

  test("후기 남기기: 여행이 없으면 일정 탭만", () => {
    render(<HomeScreenContainer />);
    props.onPressReview();
    expect(mockNav.navigate).toHaveBeenCalledWith("일정");
  });

  test("도시 추천 → SchedulingScreen(createCity, from home)", () => {
    render(<HomeScreenContainer />);
    props.onPressCity("Fukuoka");
    expect(mockNav.navigate).toHaveBeenCalledWith("일정", { screen: "SchedulingScreen", params: { createCity: "Fukuoka", from: "home" } });
  });

  test("날씨 → WeatherDetail에 도시 한국어 이름", () => {
    withTrip(1, 2, "Osaka");
    render(<HomeScreenContainer />);
    props.onPressWeather();
    expect(mockNav.navigate).toHaveBeenCalledWith("WeatherDetail", { city: "오사카" });
  });

  test("날씨: 모르는 도시면 '도쿄'로", () => {
    withTrip(1, 2, "Atlantis");
    render(<HomeScreenContainer />);
    props.onPressWeather();
    expect(mockNav.navigate).toHaveBeenCalledWith("WeatherDetail", { city: "도쿄" });
  });

  test("환율·번역·여행경보·긴급 연락처 → 홈 스택 화면", () => {
    render(<HomeScreenContainer />);
    props.onPressExchange();
    props.onPressTranslation();
    props.onPressTravelAlert();
    props.onPressEmergency();
    expect(mockNav.navigate.mock.calls.map((c) => c[0])).toEqual(["ExchangeRateDetail", "TextTranslation", "TravelAlertDetail", "EmergencyContacts"]);
  });

  test("니루톡 글 → PostDetailScreen(postId, initial false)", () => {
    render(<HomeScreenContainer />);
    props.onPressTaviTalkPost(42);
    expect(mockNav.navigate).toHaveBeenCalledWith("타비톡", { screen: "PostDetailScreen", params: { postId: 42 }, initial: false });
  });

  test("장소 → 검색 탭 DetailScreen(placeId·source 그대로)", () => {
    render(<HomeScreenContainer />);
    props.onPressPlace({ id: "yt-3", source: "youtuber" });
    expect(mockNav.navigate).toHaveBeenCalledWith("검색", { screen: "DetailScreen", params: { placeId: "yt-3", source: "youtuber" }, initial: false });
  });
});
