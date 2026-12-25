// 일정 탭 container(SchedulingScreen.container)가 view·새 여행 시트에 넘기는 값 — view와 AddTripModal은 목으로 props만 받음.
// 기존 SchedulingScreen.test.tsx는 실제 view + fetch 목으로 '다녀온 곳' 실패·다시 시도만 봄. 여기선:
// 리뷰 목록 여행 고르기(7일 안 끝난 여행 중 끝난 날 가장 늦은 것, 진행 중 여행·토큰 없으면 안 받음), 늦게 온 옛 응답 무시,
// 배열 아닌 응답, 로딩·실패·여행 바꾸는 중 갈래와 실패 토스트(로딩 → 실패로 바뀔 때 한 번), 처음 여는 날(오늘 날짜 > 일차),
// 지도 일정(좌표 없는 것 빼기)·도보 경로 인자·종류 이름, 각 이동, 홈에서 넘어온 도시로 시트 열기·닫으면 홈으로(만들었으면 안 감).
// 2026-12-25 오토파일럿(tests-screens-40). 공통 목은 __tests__/jest.setup.tsx
import React from "react";
import { render, act, waitFor } from "@testing-library/react-native";
import SchedulingContainer from "@/screens/schedules/SchedulingScreen.container";
import type { Trip, TripDay, Schedule } from "@/contexts/TripContext";

const mockParent = { navigate: jest.fn() };
const mockNav = { navigate: jest.fn(), setParams: jest.fn(), getParent: () => mockParent };
const mockRoute: { params: Record<string, unknown> } = { params: {} };
jest.mock("@react-navigation/native", () => {
  const R = jest.requireActual("react");
  return {
    ...jest.requireActual("@react-navigation/native"),
    useNavigation: () => mockNav,
    useRoute: () => mockRoute,
    // 포커스 = 처음 그릴 때와 콜백이 바뀔 때
    useFocusEffect: (cb: () => void) => R.useEffect(() => cb(), [cb]),
  };
});
let mockProps: any = null;
jest.mock("@/screens/schedules/SchedulingScreen.view", () => ({
  __esModule: true,
  default: (p: unknown) => {
    mockProps = p;
    return null;
  },
}));
let mockModal: any = null;
jest.mock("@/screens/schedules/components/AddTripModal", () => ({
  __esModule: true,
  default: (p: unknown) => {
    mockModal = p;
    return null;
  },
}));
const mockRouteArgs: unknown[][] = [];
jest.mock("@/hooks/useRouteInfo", () => ({
  useRouteInfo: (...a: unknown[]) => {
    mockRouteArgs.push(a);
    return { distanceText: "1.2km" };
  },
}));
// 일정 id → 장소 종류(서버 조회는 따로 테스트됨)
const mockCats: Record<number, string> = {};
jest.mock("@/screens/schedules/hooks/useScheduleCategories", () => ({
  useScheduleCategories: () => (s: { id: number }) => mockCats[s.id] ?? null,
}));
const mockToast = jest.fn();
jest.mock("@/contexts/ToastContext", () => ({ useToast: () => ({ showToast: mockToast }) }));
const mockAuth = { user: { id: "u1" } as unknown, accessToken: "tok" as string | null };
jest.mock("@/contexts/AuthContext", () => ({ useAuth: () => mockAuth }));
const mockTrip = {
  activeTrip: null as Trip | null,
  tripDays: [] as TripDay[],
  schedules: [] as Schedule[],
  trips: [] as Trip[],
  tripsState: { status: "success" } as { status: string },
  activeTripState: { status: "success" } as { status: string },
  loadTrips: jest.fn(),
  resyncIfFailed: jest.fn(),
};
jest.mock("@/contexts/TripContext", () => ({ useTrip: () => mockTrip }));

// 오늘 기준 n일 뒤(로컬 YYYY-MM-DD)
const ymd = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const trip = (id: number, s: number, e: number): Trip => ({ id, city: "Tokyo", start_date: ymd(s), end_date: ymd(e) }) as Trip;
const sch = (id: number, dayId: number, lat: number | null, extra: Partial<Schedule> = {}): Schedule =>
  ({ id, trip_day_id: dayId, activity: `일정${id}`, notes: null, time: "10:00", place_name: "", latitude: lat, longitude: lat, place_id: null, ...extra }) as Schedule;
const ok = (body: unknown) => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(body) } as Response);
const fail = (status: number) => Promise.resolve({ ok: false, status, json: () => Promise.resolve({}) } as Response);

let fetchMock: jest.Mock;
beforeEach(() => {
  jest.clearAllMocks();
  mockProps = null;
  mockModal = null;
  mockRouteArgs.length = 0;
  for (const k of Object.keys(mockCats)) delete mockCats[Number(k)];
  mockRoute.params = {};
  mockAuth.accessToken = "tok";
  Object.assign(mockTrip, {
    activeTrip: null,
    tripDays: [],
    schedules: [],
    trips: [],
    tripsState: { status: "success" },
    activeTripState: { status: "success" },
  });
  fetchMock = jest.fn(() => ok([]));
  global.fetch = fetchMock as unknown as typeof fetch;
});

describe("다녀온 곳 리뷰 목록", () => {
  test("7일 안에 끝난 여행 중 끝난 날이 가장 늦은 여행을 골라 토큰을 붙여 받음(8일 전 끝난 여행은 제외)", async () => {
    mockTrip.trips = [trip(1, -12, -8), trip(2, -6, -4), trip(3, -3, -1)];
    fetchMock.mockImplementation(() => ok([{ id: 7, name: "센소지" }]));
    render(<SchedulingContainer />);
    expect(mockProps.recentlyEndedTrip.id).toBe(3);
    expect(mockProps.hasTrips).toBe(true);
    expect(mockProps.visitedPlacesLoading).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith("https://api.test/trips/3/visited-places", {
      headers: { Authorization: "Bearer tok" },
    });
    await waitFor(() => expect(mockProps.visitedPlacesLoading).toBe(false));
    expect(mockProps.visitedPlaces).toEqual([{ id: 7, name: "센소지" }]);
    expect(mockProps.visitedPlacesError).toBe(false);
  });

  test("진행 중 여행이 있으면 리뷰 목록 여행 없음, 요청 안 함", () => {
    mockTrip.trips = [trip(3, -3, -1), trip(4, 0, 2)];
    mockTrip.activeTrip = trip(4, 0, 2);
    render(<SchedulingContainer />);
    expect(mockProps.recentlyEndedTrip).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(mockProps.visitedPlaces).toEqual([]);
  });

  test("토큰이 없으면 요청 안 하고 빈 목록·실패 아님", () => {
    mockTrip.trips = [trip(3, -3, -1)];
    mockAuth.accessToken = null;
    render(<SchedulingContainer />);
    expect(mockProps.recentlyEndedTrip.id).toBe(3);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(mockProps.visitedPlacesError).toBe(false);
    expect(mockProps.visitedPlacesLoading).toBe(false);
  });

  test("서버가 배열이 아닌 값을 주면 빈 목록(실패 아님)", async () => {
    mockTrip.trips = [trip(3, -3, -1)];
    fetchMock.mockImplementation(() => ok({ error: null }));
    render(<SchedulingContainer />);
    await waitFor(() => expect(mockProps.visitedPlacesLoading).toBe(false));
    expect(mockProps.visitedPlaces).toEqual([]);
    expect(mockProps.visitedPlacesError).toBe(false);
  });

  test("다시 받기가 겹치면 늦게 온 옛 응답은 무시, 실패 응답도 무시", async () => {
    mockTrip.trips = [trip(3, -3, -1)];
    let resolveFirst!: (r: Response) => void;
    let resolveSecond!: (r: Response) => void;
    fetchMock
      .mockImplementationOnce(() => new Promise<Response>((r) => (resolveFirst = r)))
      .mockImplementationOnce(() => new Promise<Response>((r) => (resolveSecond = r)));
    render(<SchedulingContainer />);
    act(() => mockProps.onRetryVisitedPlaces());
    expect(fetchMock).toHaveBeenCalledTimes(2);
    await act(async () => resolveSecond({ ok: true, status: 200, json: () => Promise.resolve([{ id: 2, name: "새" }]) } as Response));
    await waitFor(() => expect(mockProps.visitedPlacesLoading).toBe(false));
    await act(async () => resolveFirst({ ok: false, status: 500, json: () => Promise.resolve({}) } as Response));
    expect(mockProps.visitedPlaces).toEqual([{ id: 2, name: "새" }]);
    expect(mockProps.visitedPlacesError).toBe(false);
  });

  test("실패하면 빈 목록 + 실패, 다시 시도가 성공하면 실패 해제", async () => {
    mockTrip.trips = [trip(3, -3, -1)];
    fetchMock.mockImplementationOnce(() => fail(401));
    render(<SchedulingContainer />);
    await waitFor(() => expect(mockProps.visitedPlacesError).toBe(true));
    expect(mockProps.visitedPlaces).toEqual([]);
    fetchMock.mockImplementationOnce(() => ok([{ id: 9, name: "돈키호테" }]));
    act(() => mockProps.onRetryVisitedPlaces());
    expect(mockProps.visitedPlacesError).toBe(false);
    await waitFor(() => expect(mockProps.visitedPlaces).toHaveLength(1));
  });

  test("리뷰 쓰기를 누르면 장소 id·이름으로 ReviewWrite", () => {
    render(<SchedulingContainer />);
    mockProps.onWriteVisitedReview({ id: 7, name: "센소지" });
    expect(mockNav.navigate).toHaveBeenCalledWith("ReviewWrite", { placeId: 7, placeName: "센소지" });
  });
});

describe("로딩·실패·여행 바꾸는 중", () => {
  test("들어오면 resyncIfFailed를 부르고, 목록 로딩이면 initialLoading, 다시 시도는 loadTrips", () => {
    mockTrip.tripsState = { status: "loading" };
    render(<SchedulingContainer />);
    expect(mockTrip.resyncIfFailed).toHaveBeenCalledTimes(1);
    expect(mockProps.initialLoading).toBe(true);
    expect(mockProps.switchingTrip).toBe(false);
    expect(mockProps.hasTrips).toBe(false);
    mockProps.onRetryLoad();
    expect(mockTrip.loadTrips).toHaveBeenCalledTimes(1);
  });

  test("보던 여행이 있는데 상세가 로딩이면 여행 바꾸는 중, 실패로 바뀌면 토스트 한 번 + loadFailed", () => {
    mockTrip.activeTrip = trip(1, 0, 2);
    mockTrip.trips = [trip(1, 0, 2)];
    mockTrip.activeTripState = { status: "loading" };
    const { rerender } = render(<SchedulingContainer />);
    expect(mockProps.switchingTrip).toBe(true);
    expect(mockProps.initialLoading).toBe(true);
    mockTrip.activeTripState = { status: "error" };
    rerender(<SchedulingContainer />);
    expect(mockProps.switchingTrip).toBe(false);
    expect(mockProps.loadFailed).toBe(true);
    expect(mockToast).toHaveBeenCalledTimes(1);
    expect(mockToast).toHaveBeenCalledWith("여행을 불러오지 못했어요. 잠시 후 다시 골라 주세요", "error");
    rerender(<SchedulingContainer />);
    expect(mockToast).toHaveBeenCalledTimes(1);
  });

  test("보던 여행 없이 로딩 → 실패면 토스트 없이 loadFailed만(첫 진입 실패 화면)", () => {
    mockTrip.activeTripState = { status: "loading" };
    const { rerender } = render(<SchedulingContainer />);
    expect(mockProps.switchingTrip).toBe(false);
    mockTrip.activeTripState = { status: "error" };
    rerender(<SchedulingContainer />);
    expect(mockProps.loadFailed).toBe(true);
    expect(mockToast).not.toHaveBeenCalled();
  });
});

describe("Day·지도·종류 이름", () => {
  const days = (dates: string[]): TripDay[] => dates.map((date, i) => ({ id: 10 + i, trip_id: 1, date }));

  test("처음 열 때 오늘 날짜와 같은 날을 고름(일차 계산보다 우선)", () => {
    mockTrip.activeTrip = trip(1, -1, 1);
    mockTrip.tripDays = days([ymd(-2), ymd(-1), ymd(0)]);
    render(<SchedulingContainer />);
    expect(mockProps.currentDayIndex).toBe(2);
  });

  test("오늘 날짜인 날이 없으면 여행 몇 일차로, 고른 날은 다시 그려도 유지", () => {
    mockTrip.activeTrip = trip(1, -1, 1); // 2일차
    mockTrip.tripDays = days(["2000-01-01", "2000-01-02", "2000-01-03"]);
    const { rerender } = render(<SchedulingContainer />);
    expect(mockProps.currentDayIndex).toBe(1);
    act(() => mockProps.onSelectDay(0));
    rerender(<SchedulingContainer />);
    expect(mockProps.currentDayIndex).toBe(0);
  });

  test("시작 전 여행은 첫날", () => {
    mockTrip.activeTrip = trip(1, 5, 7);
    mockTrip.tripDays = days([ymd(5), ymd(6), ymd(7)]);
    render(<SchedulingContainer />);
    expect(mockProps.currentDayIndex).toBe(0);
  });

  test("지도 일정은 좌표 있는 것만, 도보 경로는 그 좌표로, 종류 이름은 표에 있는 것만", () => {
    mockTrip.activeTrip = trip(1, 5, 6);
    mockTrip.tripDays = days([ymd(5), ymd(6)]);
    mockTrip.schedules = [sch(1, 10, 35.1, { sort_order: 1 }), sch(2, 10, null), sch(3, 10, 35.2, { sort_order: 0 }), sch(4, 11, 34)];
    Object.assign(mockCats, { 1: "restaurant", 2: "coin_locker", 3: "attraction" });
    render(<SchedulingContainer />);
    expect(mockProps.schedulesByDay).toHaveLength(2);
    expect(mockProps.mapSchedules.map((s: Schedule) => s.id)).toEqual([3, 1]);
    expect(mockRouteArgs[mockRouteArgs.length - 1]).toEqual([
      [
        { latitude: 35.2, longitude: 35.2 },
        { latitude: 35.1, longitude: 35.1 },
      ],
      "walking",
    ]);
    expect(mockProps.routeInfo).toEqual({ distanceText: "1.2km" });
    expect(mockProps.categoryLabels).toEqual({ 1: "맛집", 3: "관광" });
  });

  test("여행이 없으면 Day 없음·지도 일정 빈 배열", () => {
    render(<SchedulingContainer />);
    expect(mockProps.schedulesByDay).toEqual([]);
    expect(mockProps.mapSchedules).toEqual([]);
    expect(mockProps.categoryLabels).toEqual({});
  });
});

describe("이동·새 여행 시트", () => {
  test("Day 편집·여행 기록·여행후기 쓰기", () => {
    render(<SchedulingContainer />);
    mockProps.onEditDay(11, "2026-12-30");
    expect(mockNav.navigate).toHaveBeenCalledWith("TripEditScreen", { tripDayId: 11, date: "2026-12-30" });
    mockProps.onPressViewHistory();
    expect(mockNav.navigate).toHaveBeenCalledWith("TripHistoryScreen");
    mockProps.onPublishTripReview();
    expect(mockParent.navigate).toHaveBeenCalledWith("타비톡", {
      screen: "PostCreateScreen",
      params: { boardType: "review" },
      initial: false,
    });
  });

  test("처음엔 시트 닫힘, 사진 밖 도시는 도시 고르기부터(initialCity 없음)", () => {
    render(<SchedulingContainer />);
    expect(mockModal.visible).toBe(false);
    act(() => mockProps.onPressOtherCity());
    expect(mockModal.visible).toBe(true);
    expect(mockModal.initialCity).toBeNull();
    act(() => mockModal.onClose(false));
    expect(mockModal.visible).toBe(false);
    expect(mockParent.navigate).not.toHaveBeenCalled();
  });

  test("도시 사진을 누르면 그 도시로 시트", () => {
    render(<SchedulingContainer />);
    act(() => mockProps.onPressCity("Osaka"));
    expect(mockModal).toEqual(expect.objectContaining({ visible: true, initialCity: "Osaka" }));
  });

  test("홈에서 넘어온 도시: 시트를 열고 파라미터를 지움, 취소로 닫으면 홈으로", () => {
    mockRoute.params = { createCity: "Kyoto", from: "home" };
    render(<SchedulingContainer />);
    expect(mockModal).toEqual(expect.objectContaining({ visible: true, initialCity: "Kyoto" }));
    expect(mockNav.setParams).toHaveBeenCalledWith({ createCity: undefined, from: undefined });
    act(() => mockModal.onClose(false));
    expect(mockParent.navigate).toHaveBeenCalledWith("홈");
  });

  test("홈에서 넘어왔어도 여행을 만들고 닫으면 홈으로 안 감(방금 만든 일정을 보게)", () => {
    mockRoute.params = { createCity: "Kyoto", from: "home" };
    render(<SchedulingContainer />);
    act(() => mockModal.onClose(true));
    expect(mockParent.navigate).not.toHaveBeenCalled();
    expect(mockModal.visible).toBe(false);
  });
});
