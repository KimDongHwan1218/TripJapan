// 일정 탭(여행 만들기 빈 화면·Day 일정) — view(로딩·실패·다시 시도·여행 없음·다녀온 곳 리뷰 목록·Day 칩)와
// container(useTrip·useAuth 목 + fetch 목: 끝난 지 7일 안 여행의 /trips/:id/visited-places가 401·500이면 '다녀온 곳을 불러오지 못했어요'
// → 다시 시도가 다시 요청, 토큰 붙임, 목록 실패면 '여행 없음' 대신 실패 화면 → 다시 시도가 loadTrips).
// 2026-12-24 오토파일럿(tests-screens-11). 공통 목은 __tests__/jest.setup.tsx
import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react-native";
import SchedulingView from "@/screens/schedules/SchedulingScreen.view";
import SchedulingContainer from "@/screens/schedules/SchedulingScreen.container";
import type { Trip, TripDay, Schedule } from "@/contexts/TripContext";

const mockNav = { goBack: jest.fn(), navigate: jest.fn(), setParams: jest.fn(), getParent: () => ({ navigate: jest.fn() }) };
jest.mock("@react-navigation/native", () => {
  const R = jest.requireActual("react");
  return {
    ...jest.requireActual("@react-navigation/native"),
    useNavigation: () => mockNav,
    useRoute: () => ({ params: {} }),
    // 포커스 = 처음 그릴 때와 콜백이 바뀔 때
    useFocusEffect: (cb: () => void) => R.useEffect(() => cb(), [cb]),
  };
});
// 새 여행 시트는 따로 — 여기선 열림 여부만
jest.mock("@/screens/schedules/components/AddTripModal", () => {
  const { Text } = jest.requireActual("react-native");
  return { __esModule: true, default: ({ visible }: { visible: boolean }) => (visible ? <Text>새 여행 시트</Text> : null) };
});
const mockTaviPick = jest.fn((..._args: unknown[]) => ({ places: [], openPlace: jest.fn() }));
// '가볼 곳' 사진 줄은 장소 목록(usePlaces·supabase)을 받음 — 이 테스트 범위 밖
jest.mock("@/screens/home/components/sections/shared", () => ({
  ...jest.requireActual("@/screens/home/components/sections/shared"),
  useTaviPick: (...args: unknown[]) => mockTaviPick(...args),
}));
jest.mock("@/hooks/useRouteInfo", () => ({ useRouteInfo: () => null }));
// 작은 지도(ScheduleMap)가 내 위치 권한을 물음 — 거절로
jest.mock("expo-location", () => ({
  requestForegroundPermissionsAsync: async () => ({ status: "denied" }),
  getCurrentPositionAsync: jest.fn(),
  Accuracy: { Balanced: 3 },
}));
const mockToast = jest.fn();
jest.mock("@/contexts/ToastContext", () => ({ useToast: () => ({ showToast: mockToast }) }));
jest.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { id: 1 }, accessToken: "tok" }) }));
const mockResync = () => {};
const mockTrip = {
  activeTrip: null as Trip | null,
  tripDays: [] as TripDay[],
  schedules: [] as Schedule[],
  trips: [] as Trip[],
  tripsState: { status: "success" } as { status: string },
  activeTripState: { status: "success" } as { status: string },
  loadTrips: jest.fn(() => Promise.resolve()),
  resyncIfFailed: mockResync,
};
jest.mock("@/contexts/TripContext", () => ({ useTrip: () => mockTrip }));

// 오늘 기준 n일 뒤(로컬) "YYYY-MM-DD"
const ymd = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const ended: Trip = { id: 9, city: "Osaka", start_date: ymd(-5), end_date: ymd(-3) };
const place = (id: number, name: string, reviewed: boolean) => ({ id, name, address: "Osaka", category: "attraction", thumbnail_url: null, reviewed });

const ok = (body: unknown) => ({ ok: true, status: 200, json: async () => body });
const fail = (status: number) => ({ ok: false, status, json: async () => ({ error: "x" }) });
const fetchMock = jest.fn();

const viewBase = {
  activeTrip: null as Trip | null,
  initialLoading: false,
  switchingTrip: false,
  loadFailed: false,
  onRetryLoad: jest.fn(),
  schedulesByDay: [] as { day: TripDay; schedules: Schedule[] }[],
  currentDayIndex: 0,
  onSelectDay: jest.fn(),
  mapRef: { current: null },
  mapSchedules: [] as Schedule[],
  routeInfo: null,
  categoryLabels: {} as Record<number, string>,
  onEditDay: jest.fn(),
  onPressViewHistory: jest.fn(),
  onPressCity: jest.fn(),
  onPressOtherCity: jest.fn(),
  hasTrips: false,
  onPublishTripReview: jest.fn(),
  recentlyEndedTrip: null as Trip | null,
  visitedPlaces: [] as ReturnType<typeof place>[],
  visitedPlacesLoading: false,
  visitedPlacesError: false,
  onRetryVisitedPlaces: jest.fn(),
  onWriteVisitedReview: jest.fn(),
};

beforeEach(() => {
  jest.clearAllMocks();
  global.fetch = fetchMock as unknown as typeof fetch;
  fetchMock.mockReset();
  Object.assign(mockTrip, {
    activeTrip: null,
    tripDays: [],
    schedules: [],
    trips: [],
    tripsState: { status: "success" },
    activeTripState: { status: "success" },
  });
});

describe("SchedulingView", () => {
  test("처음 불러오는 중이면 로딩만, '여행 없음' 화면을 번쩍이지 않음", () => {
    render(<SchedulingView {...viewBase} initialLoading />);
    expect(screen.getByLabelText("불러오는 중")).toBeTruthy();
    expect(screen.queryByText(/떠날까요/)).toBeNull();
  });

  test("실패면 '여행을 불러오지 못했어요' + 다시 시도가 onRetryLoad", () => {
    render(<SchedulingView {...viewBase} loadFailed />);
    expect(screen.getByText("여행을 불러오지 못했어요")).toBeTruthy();
    expect(screen.queryByText(/떠날까요/)).toBeNull();
    fireEvent.press(screen.getByText("다시 시도"));
    expect(viewBase.onRetryLoad).toHaveBeenCalledTimes(1);
  });

  test("여행 없음: 도시 사진을 누르면 onPressCity, '다른 도시'는 onPressOtherCity, 여행기록은 여행이 있을 때만", () => {
    const { rerender } = render(<SchedulingView {...viewBase} />);
    expect(screen.getByText("어디로\n떠날까요?")).toBeTruthy();
    expect(screen.queryByText("여행기록")).toBeNull();
    fireEvent.press(screen.getByText("도쿄"));
    expect(viewBase.onPressCity).toHaveBeenCalledWith("Tokyo");
    fireEvent.press(screen.getByText("다른 도시"));
    expect(viewBase.onPressOtherCity).toHaveBeenCalledTimes(1);
    rerender(<SchedulingView {...viewBase} hasTrips />);
    fireEvent.press(screen.getByText("여행기록"));
    expect(viewBase.onPressViewHistory).toHaveBeenCalledTimes(1);
  });

  test("다녀온 곳 0곳이면 '여행은 어떠셨나요?' 구역을 통째로 숨김", () => {
    render(<SchedulingView {...viewBase} recentlyEndedTrip={ended} />);
    expect(screen.queryByText(/어떠셨나요/)).toBeNull();
    expect(screen.getByText("다음엔 어디로\n떠날까요?")).toBeTruthy();
  });

  test("다녀온 곳 오류면 안내 + '다시 시도'가 onRetryVisitedPlaces", () => {
    render(<SchedulingView {...viewBase} recentlyEndedTrip={ended} visitedPlacesError />);
    expect(screen.getByText("오사카 여행은 어떠셨나요?")).toBeTruthy();
    expect(screen.getByText("다녀온 곳을 불러오지 못했어요")).toBeTruthy();
    fireEvent.press(screen.getByText("다시 시도"));
    expect(viewBase.onRetryVisitedPlaces).toHaveBeenCalledTimes(1);
  });

  test("다녀온 곳 목록: 리뷰 n/m곳, '리뷰 쓰기'가 그 장소로, 하나라도 썼으면 여행후기 버튼", () => {
    const places = [place(1, "오사카성", true), place(2, "도톤보리", false)];
    render(<SchedulingView {...viewBase} recentlyEndedTrip={ended} visitedPlaces={places} />);
    expect(screen.getByText("리뷰 1/2곳")).toBeTruthy();
    expect(screen.getByText("작성 완료")).toBeTruthy();
    fireEvent.press(screen.getByText("리뷰 쓰기"));
    expect(viewBase.onWriteVisitedReview).toHaveBeenCalledWith(places[1]);
    fireEvent.press(screen.getByText("리뷰 모아 여행후기로 올리기"));
    expect(viewBase.onPublishTripReview).toHaveBeenCalledTimes(1);
  });

  test("여행이 있으면 Day 칩·일정, 칩을 누르면 onSelectDay, '+ 장소 추가'는 그날 편집으로", () => {
    const trip: Trip = { id: 1, city: "Tokyo", start_date: "2027-01-10", end_date: "2027-01-11" };
    const days: TripDay[] = [
      { id: 11, trip_id: 1, date: "2027-01-10" },
      { id: 12, trip_id: 1, date: "2027-01-11" },
    ];
    const sc = { id: 101, trip_day_id: 11, activity: "센소지", time: "10:00:00", latitude: null, longitude: null } as unknown as Schedule;
    render(
      <SchedulingView
        {...viewBase}
        activeTrip={trip}
        schedulesByDay={[{ day: days[0], schedules: [sc] }, { day: days[1], schedules: [] }]}
        categoryLabels={{ 101: "관광" }}
      />
    );
    expect(screen.getByText("센소지")).toBeTruthy();
    expect(screen.getByText("관광")).toBeTruthy();
    expect(screen.getByText("10:00")).toBeTruthy();
    fireEvent.press(screen.getByLabelText("2일째 1.11"));
    expect(viewBase.onSelectDay).toHaveBeenCalledWith(1);
    fireEvent.press(screen.getByText("+ 장소 추가"));
    expect(viewBase.onEditDay).toHaveBeenCalledWith(11, "2027-01-10");
    // '가볼 곳' 줄은 홈 훅을 쓰지만 검색 지도 미리 받기는 끔(12-26 코드 리뷰 일정 4번)
    expect(mockTaviPick).toHaveBeenCalledWith("Tokyo", false, { prefetch: false });
  });

  test("다른 여행으로 바꾸는 중이면 보던 여행 대신 로딩", () => {
    const trip: Trip = { id: 1, city: "Tokyo", start_date: "2027-01-10", end_date: "2027-01-11" };
    render(<SchedulingView {...viewBase} activeTrip={trip} switchingTrip />);
    expect(screen.getByLabelText("불러오는 중")).toBeTruthy();
    expect(screen.queryByText("+ 장소 추가")).toBeNull();
  });
});

describe("SchedulingContainer (useTrip 목 + fetch 목)", () => {
  test("여행 목록 실패(tripsState error)면 실패 화면, 다시 시도가 loadTrips", () => {
    mockTrip.tripsState = { status: "error" };
    render(<SchedulingContainer />);
    expect(screen.getByText("여행을 불러오지 못했어요")).toBeTruthy();
    fireEvent.press(screen.getByText("다시 시도"));
    expect(mockTrip.loadTrips).toHaveBeenCalledTimes(1);
  });

  test.each([401, 500])("다녀온 곳 API가 %i이면 오류 줄 → 다시 시도하면 다시 요청해서 목록", async (status) => {
    mockTrip.trips = [ended];
    fetchMock.mockResolvedValueOnce(fail(status));
    render(<SchedulingContainer />);
    expect(await screen.findByText("다녀온 곳을 불러오지 못했어요")).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledWith("https://api.test/trips/9/visited-places", { headers: { Authorization: "Bearer tok" } });

    fetchMock.mockResolvedValueOnce(ok([place(1, "오사카성", false)]));
    fireEvent.press(screen.getByText("다시 시도"));
    expect(await screen.findByText("오사카성")).toBeTruthy();
    expect(screen.queryByText("다녀온 곳을 불러오지 못했어요")).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  test("'리뷰 쓰기'를 누르면 ReviewWrite로 장소 id·이름", async () => {
    mockTrip.trips = [ended];
    fetchMock.mockResolvedValueOnce(ok([place(5, "도톤보리", false)]));
    render(<SchedulingContainer />);
    fireEvent.press(await screen.findByText("리뷰 쓰기"));
    expect(mockNav.navigate).toHaveBeenCalledWith("ReviewWrite", { placeId: 5, placeName: "도톤보리" });
  });

  test("끝난 지 7일이 넘은 여행만 있으면 다녀온 곳을 요청하지 않음", async () => {
    mockTrip.trips = [{ id: 3, city: "Kyoto", start_date: ymd(-20), end_date: ymd(-18) }];
    render(<SchedulingContainer />);
    expect(screen.getByText("어디로\n떠날까요?")).toBeTruthy();
    await waitFor(() => expect(fetchMock).not.toHaveBeenCalled());
  });

  test("도시 사진을 누르면 여행 만들기 시트가 열림", () => {
    render(<SchedulingContainer />);
    expect(screen.queryByText("새 여행 시트")).toBeNull();
    fireEvent.press(screen.getByText("도쿄"));
    expect(screen.getByText("새 여행 시트")).toBeTruthy();
  });
});
