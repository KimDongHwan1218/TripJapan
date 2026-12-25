// 72차: 홈 컨테이너(HomeScreen.container) — view는 가짜로 두고 넘기는 props만 본다.
// 여행 불러오는 중·실패·빈 여행, 오늘/첫날 일정 고르기(여행 전·중·후 경계), 채운 일차 수, 도시 기본값,
// 포커스 때 날씨·환율 새로 받기, 화면 이동 인자 위주. 코드 동작은 바꾸지 않음.
import React from "react";
import { render } from "@testing-library/react-native";

const mockNav: any = { navigate: jest.fn() };
jest.mock("@react-navigation/native", () => {
  const R = require("react");
  return {
    ...jest.requireActual("@react-navigation/native"),
    useNavigation: () => mockNav,
    // 포커스 = 마운트로 본다
    useFocusEffect: (cb: () => void | (() => void)) => R.useEffect(cb, [cb]),
  };
});
jest.mock("@/contexts/TripContext", () => ({ useTrip: jest.fn() }));
jest.mock("@/contexts/AuthContext", () => ({ useAuth: jest.fn() }));
jest.mock("@/screens/home/hooks/useWeather", () => ({ useWeather: jest.fn() }));
jest.mock("@/screens/home/hooks/useExchangeRate", () => ({ useExchangeRate: jest.fn() }));
jest.mock("@/screens/home/hooks/useYoutuberPicks", () => ({ useYoutuberPicks: jest.fn() }));

let mockViewProps: any = null;
jest.mock("@/screens/home/HomeScreen.view", () => (p: any) => {
  mockViewProps = p;
  return null;
});

import { useTrip } from "@/contexts/TripContext";
import { useAuth } from "@/contexts/AuthContext";
import { useWeather } from "@/screens/home/hooks/useWeather";
import { useExchangeRate } from "@/screens/home/hooks/useExchangeRate";
import { useYoutuberPicks } from "@/screens/home/hooks/useYoutuberPicks";
import HomeContainer from "@/screens/home/HomeScreen.container";

const mUseTrip = useTrip as jest.Mock;
const mUseAuth = useAuth as jest.Mock;
const mWeather = useWeather as jest.Mock;
const mRate = useExchangeRate as jest.Mock;
const mPicks = useYoutuberPicks as jest.Mock;

// 기기 시간대 기준 오늘 ± n일 "YYYY-MM-DD"
const day = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const trip = (start: number, end: number, extra: any = {}) => ({ id: 7, city: "Osaka", start_date: day(start), end_date: day(end), ...extra });
const sch = (id: number, dayId: number, extra: any = {}) => ({ id, trip_day_id: dayId, activity: "", notes: null, time: "10:00", place_name: `p${id}`, latitude: null, ...extra });

let refreshWeather: jest.Mock;
let refreshRate: jest.Mock;
let loadTrips: jest.Mock;

const setTrip = (over: any = {}) =>
  mUseTrip.mockReturnValue({
    activeTrip: null,
    tripDays: [],
    schedules: [],
    tripsState: { status: "success" },
    activeTripState: { status: "success" },
    loadTrips,
    ...over,
  });

beforeEach(() => {
  jest.clearAllMocks();
  mockViewProps = null;
  refreshWeather = jest.fn();
  refreshRate = jest.fn();
  loadTrips = jest.fn();
  mUseAuth.mockReturnValue({ user: { id: "1", nickname: "동환" } });
  mWeather.mockReturnValue({ weatherCode: 3, temperature: 12, failed: false, refreshIfStale: refreshWeather });
  mRate.mockReturnValue({ exchangeRate: 912, exchangeRateDiff: 1.5, failed: false, refreshIfStale: refreshRate });
  mPicks.mockReturnValue({ places: [], loading: false });
  setTrip();
});

describe("여행 불러오기 상태", () => {
  it("처음(idle)이면 로딩", () => {
    setTrip({ tripsState: { status: "idle" } });
    render(<HomeContainer />);
    expect(mockViewProps.tripLoading).toBe(true);
    expect(mockViewProps.tripLoadFailed).toBe(false);
  });
  it("목록 받는 중이면 로딩", () => {
    setTrip({ tripsState: { status: "loading" } });
    render(<HomeContainer />);
    expect(mockViewProps.tripLoading).toBe(true);
  });
  it("다 받았는데 여행이 없으면 로딩도 실패도 아님(빈 여행)", () => {
    render(<HomeContainer />);
    expect(mockViewProps.tripLoading).toBe(false);
    expect(mockViewProps.tripLoadFailed).toBe(false);
    expect(mockViewProps.activeTrip).toBeNull();
    expect(mockViewProps.tripPhase).toBeNull();
  });
  it("목록 실패면 실패", () => {
    setTrip({ tripsState: { status: "error" } });
    render(<HomeContainer />);
    expect(mockViewProps.tripLoadFailed).toBe(true);
    expect(mockViewProps.tripLoading).toBe(false);
  });
  it("활성 여행 실패면 실패", () => {
    setTrip({ activeTripState: { status: "error" } });
    render(<HomeContainer />);
    expect(mockViewProps.tripLoadFailed).toBe(true);
  });
  it("여행이 이미 있으면 받는 중·실패여도 로딩·실패 아님", () => {
    setTrip({ activeTrip: trip(1, 3), tripsState: { status: "loading" }, activeTripState: { status: "error" } });
    render(<HomeContainer />);
    expect(mockViewProps.tripLoading).toBe(false);
    expect(mockViewProps.tripLoadFailed).toBe(false);
  });
  it("목록 받는 중 + 활성 실패면 로딩과 실패가 동시에 true(의심점)", () => {
    setTrip({ tripsState: { status: "loading" }, activeTripState: { status: "error" } });
    render(<HomeContainer />);
    expect(mockViewProps.tripLoading).toBe(true);
    expect(mockViewProps.tripLoadFailed).toBe(true);
  });
  it("다시 시도는 loadTrips를 인자 없이 부름", () => {
    setTrip({ tripsState: { status: "error" } });
    render(<HomeContainer />);
    mockViewProps.onRetryTrip();
    expect(loadTrips).toHaveBeenCalledTimes(1);
    expect(loadTrips).toHaveBeenCalledWith();
  });
});

describe("도시·닉네임·날씨·환율", () => {
  it("여행이 없으면 도시 Tokyo, 유튜버 추천은 빈 도시로", () => {
    render(<HomeContainer />);
    expect(mockViewProps.city).toBe("Tokyo");
    expect(mWeather).toHaveBeenCalledWith("Tokyo");
    expect(mPicks).toHaveBeenCalledWith("");
  });
  it("여행 도시를 날씨·추천에 넘김", () => {
    setTrip({ activeTrip: trip(1, 3) });
    render(<HomeContainer />);
    expect(mockViewProps.city).toBe("Osaka");
    expect(mWeather).toHaveBeenCalledWith("Osaka");
    expect(mPicks).toHaveBeenCalledWith("Osaka");
  });
  it("로그인 정보가 없으면 닉네임 빈 문자열", () => {
    mUseAuth.mockReturnValue({ user: null });
    render(<HomeContainer />);
    expect(mockViewProps.nickname).toBe("");
  });
  it("날씨·환율 값과 실패 표시를 그대로 넘김", () => {
    mWeather.mockReturnValue({ weatherCode: null, temperature: null, failed: true, refreshIfStale: refreshWeather });
    mRate.mockReturnValue({ exchangeRate: null, exchangeRateDiff: null, failed: true, refreshIfStale: refreshRate });
    render(<HomeContainer />);
    expect(mockViewProps).toMatchObject({ weatherCode: null, temperature: null, weatherFailed: true, exchangeRate: null, exchangeRateDiff: null, exchangeRateFailed: true });
  });
  it("마운트(포커스) 때 날씨·환율 refreshIfStale를 한 번씩", () => {
    render(<HomeContainer />);
    expect(refreshWeather).toHaveBeenCalledTimes(1);
    expect(refreshRate).toHaveBeenCalledTimes(1);
  });
});

describe("오늘 일정 고르기", () => {
  const days = (start: number, n: number) => Array.from({ length: n }, (_, i) => ({ id: 100 + i, trip_id: 7, date: day(start + i) }));

  it("여행 중이면 오늘 날짜의 일정(정렬된 것)", () => {
    const tripDays = days(-1, 3); // 어제·오늘·내일
    const schedules = [sch(1, 101, { time: "15:00" }), sch(2, 100), sch(3, 101, { time: "09:00" })];
    setTrip({ activeTrip: trip(-1, 1), tripDays, schedules });
    render(<HomeContainer />);
    expect(mockViewProps.todaySchedules.map((s: any) => s.id)).toEqual([3, 1]);
    expect(mockViewProps.dayDate).toBe(day(0));
    expect(mockViewProps.tripPhase.status).toBe("ONGOING");
  });
  it("떠나기 전이면 첫날 일정", () => {
    const tripDays = days(3, 2);
    setTrip({ activeTrip: trip(3, 4), tripDays, schedules: [sch(1, 100), sch(2, 101)] });
    render(<HomeContainer />);
    expect(mockViewProps.todaySchedules.map((s: any) => s.id)).toEqual([1]);
    expect(mockViewProps.dayDate).toBe(day(3));
    expect(mockViewProps.tripPhase.status).toBe("PRE");
  });
  it("떠나기 전인데 일차가 비면 일정 없음·날짜 null", () => {
    setTrip({ activeTrip: trip(3, 4), tripDays: [], schedules: [] });
    render(<HomeContainer />);
    expect(mockViewProps.todaySchedules).toEqual([]);
    expect(mockViewProps.dayDate).toBeNull();
  });
  it("끝난 여행이면 첫날로 대신하지 않음", () => {
    setTrip({ activeTrip: trip(-5, -3), tripDays: days(-5, 3), schedules: [sch(1, 100)] });
    render(<HomeContainer />);
    expect(mockViewProps.todaySchedules).toEqual([]);
    expect(mockViewProps.dayDate).toBeNull();
    expect(mockViewProps.tripPhase.status).toBe("POST");
  });
  it("여행 중인데 오늘 일차가 목록에 없으면 비움", () => {
    setTrip({ activeTrip: trip(-1, 1), tripDays: [{ id: 1, trip_id: 7, date: day(-1) }], schedules: [sch(1, 1)] });
    render(<HomeContainer />);
    expect(mockViewProps.todaySchedules).toEqual([]);
    expect(mockViewProps.dayDate).toBeNull();
  });
  it("날짜 없는 여행은 PRE로 보고 첫날 일정", () => {
    setTrip({ activeTrip: trip(0, 0, { start_date: "", end_date: "" }), tripDays: [{ id: 9, trip_id: 7, date: "" }], schedules: [sch(1, 9)] });
    render(<HomeContainer />);
    expect(mockViewProps.tripPhase).toEqual({ status: "PRE", dayNumber: null, totalDays: 0 });
    expect(mockViewProps.todaySchedules.map((s: any) => s.id)).toEqual([1]);
    expect(mockViewProps.dayDate).toBe("");
  });
  it("여행이 없어도 tripDays에 오늘 일차가 남아 있으면 그 일정을 고름", () => {
    // activeTrip 없이 tripDays가 남아 있는 순간(여행 바꾸는 중)에도 오늘 날짜면 그대로 고름
    setTrip({ activeTrip: null, tripDays: [{ id: 1, trip_id: 7, date: day(0) }], schedules: [sch(1, 1)] });
    render(<HomeContainer />);
    expect(mockViewProps.todaySchedules.map((s: any) => s.id)).toEqual([1]);
  });
});

describe("일정 수·채운 일차", () => {
  it("빈 일정이면 0·0", () => {
    setTrip({ activeTrip: trip(1, 2), tripDays: [{ id: 1, trip_id: 7, date: day(1) }] });
    render(<HomeContainer />);
    expect(mockViewProps.plannedCount).toBe(0);
    expect(mockViewProps.filledDays).toBe(0);
  });
  it("한 일차에 여러 일정이어도 그 일차는 한 번만 셈", () => {
    const tripDays = [1, 2, 3].map((id) => ({ id, trip_id: 7, date: day(id) }));
    setTrip({ activeTrip: trip(1, 3), tripDays, schedules: [sch(1, 1), sch(2, 1), sch(3, 3)] });
    render(<HomeContainer />);
    expect(mockViewProps.plannedCount).toBe(3);
    expect(mockViewProps.filledDays).toBe(2);
  });
  it("일차 목록에 없는 일정은 plannedCount엔 들어가고 filledDays엔 안 들어감", () => {
    setTrip({ activeTrip: trip(1, 1), tripDays: [{ id: 1, trip_id: 7, date: day(1) }], schedules: [sch(1, 99)] });
    render(<HomeContainer />);
    expect(mockViewProps.plannedCount).toBe(1);
    expect(mockViewProps.filledDays).toBe(0);
  });
});

describe("화면 이동", () => {
  it("날씨 상세는 한국어 도시 이름으로", () => {
    setTrip({ activeTrip: trip(1, 2) });
    render(<HomeContainer />);
    mockViewProps.onPressWeather();
    expect(mockNav.navigate).toHaveBeenCalledWith("WeatherDetail", { city: "오사카" });
  });
  it("모르는 도시면 날씨 상세는 '도쿄'", () => {
    setTrip({ activeTrip: trip(1, 2, { city: "Nowhere" }) });
    render(<HomeContainer />);
    mockViewProps.onPressWeather();
    expect(mockNav.navigate).toHaveBeenCalledWith("WeatherDetail", { city: "도쿄" });
  });
  it("리뷰: 여행이 있으면 지난 여행 화면에 여행 정보", () => {
    const t = trip(-3, -1);
    setTrip({ activeTrip: t });
    render(<HomeContainer />);
    mockViewProps.onPressReview();
    expect(mockNav.navigate).toHaveBeenCalledWith("일정", {
      screen: "PastTripScreen",
      params: { tripId: 7, city: "Osaka", start_date: t.start_date, end_date: t.end_date },
      initial: false,
    });
  });
  it("리뷰: 여행이 없으면 일정 탭만", () => {
    render(<HomeContainer />);
    mockViewProps.onPressReview();
    expect(mockNav.navigate).toHaveBeenCalledWith("일정");
  });
  it("도시 누르면 새 여행 만들기(from home)", () => {
    render(<HomeContainer />);
    mockViewProps.onPressCity("Fukuoka");
    expect(mockNav.navigate).toHaveBeenCalledWith("일정", { screen: "SchedulingScreen", params: { createCity: "Fukuoka", from: "home" } });
  });
  it("장소는 source를 그대로 넘겨 상세로", () => {
    render(<HomeContainer />);
    mockViewProps.onPressPlace({ id: 5, source: "youtuber" });
    expect(mockNav.navigate).toHaveBeenCalledWith("검색", { screen: "DetailScreen", params: { placeId: 5, source: "youtuber" }, initial: false });
  });
  it("비상연락처·환율·번역·여행경보는 홈 스택 안으로", () => {
    render(<HomeContainer />);
    mockViewProps.onPressEmergency();
    mockViewProps.onPressExchange();
    mockViewProps.onPressTranslation();
    mockViewProps.onPressTravelAlert();
    expect(mockNav.navigate.mock.calls.map((c: any[]) => c[0])).toEqual(["EmergencyContacts", "ExchangeRateDetail", "TextTranslation", "TravelAlertDetail"]);
  });
});
