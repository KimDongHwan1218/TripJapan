// 67차: 일정 탭 첫 화면 컨테이너(SchedulingScreen.container), 내 정보 컨테이너(SettingsScreen.container),
// 환율 상세 컨테이너(ExchangeRateDetailScreen.container) — view는 가짜로 두고 넘기는 props만 본다.
// 로딩·빈·오류·경계값(여행 바꾸는 중, 늦게 온 응답, 범위 밖 일차, 0.5 미만 결과) 위주. 코드 동작은 바꾸지 않음.
import React from "react";
import { Alert } from "react-native";
import { render, act, waitFor } from "@testing-library/react-native";

const mockNav: any = { navigate: jest.fn(), setParams: jest.fn(), getParent: jest.fn() };
let mockParams: any = {};
jest.mock("@react-navigation/native", () => {
  const R = require("react");
  return {
    ...jest.requireActual("@react-navigation/native"),
    useNavigation: () => mockNav,
    useRoute: () => ({ params: mockParams }),
    // 포커스 = 마운트로 본다(정리 함수는 언마운트·의존값 변화 때)
    useFocusEffect: (cb: () => void | (() => void)) => R.useEffect(cb, [cb]),
  };
});
jest.mock("@/contexts/TripContext", () => ({ useTrip: jest.fn() }));
jest.mock("@/contexts/AuthContext", () => ({ useAuth: jest.fn() }));
jest.mock("@/contexts/FavoritesContext", () => ({ useFavorites: jest.fn() }));
jest.mock("@/contexts/ToastContext", () => ({ useToast: jest.fn() }));
jest.mock("@/hooks/useRouteInfo", () => ({ useRouteInfo: jest.fn() }));
jest.mock("@/screens/schedules/hooks/useScheduleCategories", () => ({ useScheduleCategories: jest.fn() }));
jest.mock("@/utils/sessionFetch", () => ({ sessionFetch: jest.fn() }));
jest.mock("@/screens/home/hooks/useExchangeRate", () => ({ useExchangeRate: jest.fn() }));

let mockViewProps: any = null;
let mockModalProps: any = null;
jest.mock("@/screens/schedules/SchedulingScreen.view", () => (p: any) => {
  mockViewProps = p;
  return null;
});
jest.mock("@/screens/schedules/components/AddTripModal", () => (p: any) => {
  mockModalProps = p;
  return null;
});
jest.mock("@/screens/settings/SettingsScreen.view", () => (p: any) => {
  mockViewProps = p;
  return null;
});
jest.mock("@/screens/home/ExchangeRateDetailScreen.view", () => (p: any) => {
  mockViewProps = p;
  return null;
});

import { useTrip } from "@/contexts/TripContext";
import { useAuth } from "@/contexts/AuthContext";
import { useFavorites } from "@/contexts/FavoritesContext";
import { useToast } from "@/contexts/ToastContext";
import { useRouteInfo } from "@/hooks/useRouteInfo";
import { useScheduleCategories } from "@/screens/schedules/hooks/useScheduleCategories";
import { sessionFetch } from "@/utils/sessionFetch";
import { useExchangeRate } from "@/screens/home/hooks/useExchangeRate";
import SchedulingContainer from "@/screens/schedules/SchedulingScreen.container";
import SettingsContainer from "@/screens/settings/SettingsScreen.container";
import ExchangeRateDetailContainer from "@/screens/home/ExchangeRateDetailScreen.container";

const mUseTrip = useTrip as jest.Mock;
const mUseAuth = useAuth as jest.Mock;
const mUseFav = useFavorites as jest.Mock;
const mUseToast = useToast as jest.Mock;
const mRoute = useRouteInfo as jest.Mock;
const mCats = useScheduleCategories as jest.Mock;
const mSession = sessionFetch as jest.Mock;
const mRate = useExchangeRate as jest.Mock;

// 기기 시간대 기준 오늘 ± n일 "YYYY-MM-DD"
const day = (n: number) => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + n);
  const p = (v: number) => String(v).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};
const flush = () => act(async () => {});

let showToast: jest.Mock;
let fetchMock: jest.Mock;
const realFetch = global.fetch;
beforeEach(() => {
  mockViewProps = null;
  mockModalProps = null;
  mockParams = {};
  mockNav.navigate.mockReset();
  mockNav.setParams.mockReset();
  mockNav.getParent.mockReset();
  showToast = jest.fn();
  mUseToast.mockReturnValue({ showToast });
  mRoute.mockReset().mockReturnValue({ sentinel: "route" });
  mCats.mockReset().mockReturnValue(() => undefined);
  mSession.mockReset();
  fetchMock = jest.fn();
  (global as any).fetch = fetchMock;
});
afterEach(() => {
  (global as any).fetch = realFetch;
  jest.restoreAllMocks();
});

const okJson = (data: any) => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(data) });

// ───────────────────────── 일정 탭 ─────────────────────────
describe("SchedulingScreen.container", () => {
  const trip = (id: number, s: string, e: string) => ({ id, city: "Tokyo", start_date: s, end_date: e });
  const ctxOf = (extra: any = {}) => ({
    activeTrip: null,
    tripDays: [],
    schedules: [],
    tripsState: { status: "success" },
    activeTripState: { status: "success" },
    trips: [],
    loadTrips: jest.fn(),
    resyncIfFailed: jest.fn(),
    ...extra,
  });
  const setup = (extra: any = {}, auth: any = { user: { id: 1 }, accessToken: "tok" }) => {
    const ctx = ctxOf(extra);
    mUseTrip.mockReturnValue(ctx);
    mUseAuth.mockReturnValue(auth);
    const r = render(<SchedulingContainer />);
    return { ctx, ...r };
  };

  describe("로딩·오류", () => {
    it("목록 로딩 중 → initialLoading, 여행이 없으니 switchingTrip은 false", () => {
      setup({ tripsState: { status: "loading" } });
      expect(mockViewProps.initialLoading).toBe(true);
      expect(mockViewProps.switchingTrip).toBe(false);
    });

    it("상세만 로딩 중이어도 initialLoading(목록과 상세 사이 '여행 없음' 번쩍임 방지)", () => {
      setup({ activeTripState: { status: "loading" } });
      expect(mockViewProps.initialLoading).toBe(true);
    });

    it("보던 여행이 있는데 상세 로딩 중 → switchingTrip", () => {
      setup({ activeTrip: trip(1, day(3), day(5)), activeTripState: { status: "loading" } });
      expect(mockViewProps.switchingTrip).toBe(true);
    });

    it("목록 실패 → loadFailed, 다시 시도는 loadTrips", () => {
      const { ctx } = setup({ tripsState: { status: "error" } });
      expect(mockViewProps.loadFailed).toBe(true);
      act(() => mockViewProps.onRetryLoad());
      expect(ctx.loadTrips).toHaveBeenCalledTimes(1);
    });

    it("상세 실패만 있어도 loadFailed", () => {
      setup({ activeTripState: { status: "error" } });
      expect(mockViewProps.loadFailed).toBe(true);
    });

    it("포커스 때 resyncIfFailed를 부름", () => {
      const { ctx } = setup();
      expect(ctx.resyncIfFailed).toHaveBeenCalled();
    });

    it("여행을 바꾸다(loading → error) 실패하면 알림", () => {
      const a = trip(1, day(3), day(5));
      const { rerender } = setup({ activeTrip: a, activeTripState: { status: "loading" } });
      mUseTrip.mockReturnValue(ctxOf({ activeTrip: a, activeTripState: { status: "error" } }));
      rerender(<SchedulingContainer />);
      expect(showToast).toHaveBeenCalledWith("여행을 불러오지 못했어요. 잠시 후 다시 골라 주세요", "error");
    });

    it("처음부터 error면(직전이 loading 아님) 알림 없음", () => {
      setup({ activeTrip: trip(1, day(3), day(5)), activeTripState: { status: "error" } });
      expect(showToast).not.toHaveBeenCalled();
    });

    it("보던 여행이 없으면 loading → error여도 알림 없음", () => {
      const { rerender } = setup({ activeTripState: { status: "loading" } });
      mUseTrip.mockReturnValue(ctxOf({ activeTripState: { status: "error" } }));
      rerender(<SchedulingContainer />);
      expect(showToast).not.toHaveBeenCalled();
    });
  });

  describe("일차·지도", () => {
    const days3 = (s: number) => [0, 1, 2].map((i) => ({ id: 10 + i, date: day(s + i), day_number: i + 1 }));

    it("여행 없음 → 빈 묶음, currentDay 없음이라 지도 일정 []", () => {
      setup({ trips: [] });
      expect(mockViewProps.schedulesByDay).toEqual([]);
      expect(mockViewProps.mapSchedules).toEqual([]);
      expect(mockViewProps.hasTrips).toBe(false);
      expect(mRoute).toHaveBeenCalledWith([], "walking");
    });

    it("일정 없는 날도 빈 배열로, 하루 안은 sort_order → 시간순", () => {
      const tripDays = days3(5);
      const schedules = [
        { id: 1, trip_day_id: 10, time: "12:00", sort_order: null },
        { id: 2, trip_day_id: 10, time: "09:00", sort_order: null },
        { id: 3, trip_day_id: 10, time: "20:00", sort_order: 0 },
      ];
      setup({ activeTrip: trip(1, day(5), day(7)), tripDays, schedules });
      const g = mockViewProps.schedulesByDay;
      expect(g).toHaveLength(3);
      expect(g[0].schedules.map((s: any) => s.id)).toEqual([3, 2, 1]);
      expect(g[1].schedules).toEqual([]);
      expect(g[2].schedules).toEqual([]);
    });

    it("시작 전 여행 → 1일차(인덱스 0)", () => {
      setup({ activeTrip: trip(1, day(5), day(7)), tripDays: days3(5) });
      expect(mockViewProps.currentDayIndex).toBe(0);
    });

    it("여행 중이면 오늘 날짜의 일차가 열림", () => {
      setup({ activeTrip: trip(1, day(-1), day(1)), tripDays: days3(-1) });
      expect(mockViewProps.currentDayIndex).toBe(1);
    });

    it("tripDays 날짜가 오늘과 안 맞으면 N일째 - 1, 일수보다 크면 마지막 날로 자름", () => {
      // 여행 4일째인데 tripDays는 3개뿐이고 날짜도 엉뚱함
      const tripDays = [0, 1, 2].map((i) => ({ id: 10 + i, date: "2000-01-0" + (i + 1) }));
      setup({ activeTrip: trip(1, day(-3), day(2)), tripDays });
      expect(mockViewProps.currentDayIndex).toBe(2);
    });

    it("사용자가 고른 날은 다시 그려도 오늘로 되돌아가지 않음", () => {
      const ctx = { activeTrip: trip(1, day(-1), day(1)), tripDays: days3(-1) };
      const { rerender } = setup(ctx);
      act(() => mockViewProps.onSelectDay(2));
      mUseTrip.mockReturnValue(ctxOf({ ...ctx, schedules: [{ id: 9, trip_day_id: 12, time: null }] }));
      rerender(<SchedulingContainer />);
      expect(mockViewProps.currentDayIndex).toBe(2);
    });

    it("좌표가 null인 일정은 지도·경로에서 빠짐", () => {
      const schedules = [
        { id: 1, trip_day_id: 10, time: "09:00", latitude: 35.1, longitude: 139.1 },
        { id: 2, trip_day_id: 10, time: "10:00", latitude: null, longitude: 139.2 },
        { id: 3, trip_day_id: 10, time: "11:00", latitude: 35.3, longitude: null },
        { id: 4, trip_day_id: 10, time: "12:00", latitude: 0, longitude: 0 },
      ];
      setup({ activeTrip: trip(1, day(5), day(7)), tripDays: days3(5), schedules });
      expect(mockViewProps.mapSchedules.map((s: any) => s.id)).toEqual([1, 4]);
      expect(mRoute).toHaveBeenLastCalledWith(
        [
          { latitude: 35.1, longitude: 139.1 },
          { latitude: 0, longitude: 0 },
        ],
        "walking"
      );
      expect(mockViewProps.routeInfo).toEqual({ sentinel: "route" });
    });

    it("종류 이름: 표에 있는 종류만, 모르는 종류·없음은 빠짐", () => {
      const schedules = [
        { id: 1, trip_day_id: 10, time: "09:00", place_id: "a" },
        { id: 2, trip_day_id: 10, time: "10:00", place_id: "b" },
        { id: 3, trip_day_id: 10, time: "11:00", place_id: null },
      ];
      mCats.mockReturnValue((s: any) => ({ a: "restaurant", b: "facility" } as any)[s.place_id]);
      setup({ activeTrip: trip(1, day(5), day(7)), tripDays: days3(5), schedules });
      expect(mockViewProps.categoryLabels).toEqual({ 1: "맛집" });
    });

    it("일정 편집·여행 기록 이동", () => {
      setup();
      act(() => mockViewProps.onEditDay(11, "2027-01-02"));
      expect(mockNav.navigate).toHaveBeenCalledWith("TripEditScreen", { tripDayId: 11, date: "2027-01-02" });
      act(() => mockViewProps.onPressViewHistory());
      expect(mockNav.navigate).toHaveBeenCalledWith("TripHistoryScreen");
    });

    it("여행후기 올리기 → 부모로 타비톡 글쓰기(review, initial false)", () => {
      const parent = { navigate: jest.fn() };
      mockNav.getParent.mockReturnValue(parent);
      setup();
      act(() => mockViewProps.onPublishTripReview());
      expect(parent.navigate).toHaveBeenCalledWith("타비톡", {
        screen: "PostCreateScreen",
        params: { boardType: "review" },
        initial: false,
      });
    });

    it("부모 내비게이터가 없어도 여행후기 올리기가 터지지 않음", () => {
      mockNav.getParent.mockReturnValue(undefined);
      setup();
      expect(() => act(() => mockViewProps.onPublishTripReview())).not.toThrow();
    });
  });

  describe("다녀온 여행 리뷰 목록", () => {
    it("보던 여행이 있으면 recentlyEndedTrip은 null, 요청 없음", () => {
      setup({ activeTrip: trip(2, day(3), day(5)), trips: [trip(1, day(-4), day(-2))] });
      expect(mockViewProps.recentlyEndedTrip).toBeNull();
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it("7일 안에 끝난 여행이 여럿이면 가장 늦게 끝난 여행", async () => {
      fetchMock.mockReturnValue(okJson([]));
      setup({ trips: [trip(1, day(-6), day(-5)), trip(2, day(-3), day(-2)), trip(3, day(-20), day(-18))] });
      expect(mockViewProps.recentlyEndedTrip.id).toBe(2);
      await flush();
      expect(fetchMock).toHaveBeenCalledWith(expect.stringMatching(/\/trips\/2\/visited-places$/), {
        headers: { Authorization: "Bearer tok" },
      });
    });

    it("끝난 지 7일이 넘은 여행만 있으면 null, 목록은 빈 배열", () => {
      setup({ trips: [trip(1, day(-12), day(-10))] });
      expect(mockViewProps.recentlyEndedTrip).toBeNull();
      expect(mockViewProps.visitedPlaces).toEqual([]);
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it("토큰이 없으면 요청하지 않고 빈 목록·오류 없음", () => {
      setup({ trips: [trip(1, day(-3), day(-2))] }, { user: null, accessToken: null });
      expect(fetchMock).not.toHaveBeenCalled();
      expect(mockViewProps.visitedPlaces).toEqual([]);
      expect(mockViewProps.visitedPlacesError).toBe(false);
      expect(mockViewProps.visitedPlacesLoading).toBe(false);
    });

    it("받는 중 loading → 받으면 목록, loading 해제", async () => {
      let resolve: (v: any) => void = () => {};
      fetchMock.mockReturnValue(new Promise((r) => (resolve = r)));
      setup({ trips: [trip(1, day(-3), day(-2))] });
      expect(mockViewProps.visitedPlacesLoading).toBe(true);
      await act(async () => resolve({ ok: true, json: () => Promise.resolve([{ id: "p1", name: "센소지" }]) }));
      expect(mockViewProps.visitedPlaces).toEqual([{ id: "p1", name: "센소지" }]);
      expect(mockViewProps.visitedPlacesLoading).toBe(false);
      expect(mockViewProps.visitedPlacesError).toBe(false);
    });

    it("배열이 아닌 응답 → 빈 목록(오류 아님)", async () => {
      fetchMock.mockReturnValue(okJson({ items: [] }));
      setup({ trips: [trip(1, day(-3), day(-2))] });
      await flush();
      expect(mockViewProps.visitedPlaces).toEqual([]);
      expect(mockViewProps.visitedPlacesError).toBe(false);
    });

    it("HTTP 오류 → visitedPlacesError, 다시 시도하면 성공", async () => {
      fetchMock.mockReturnValueOnce(Promise.resolve({ ok: false, status: 500, json: () => Promise.resolve({}) }));
      setup({ trips: [trip(1, day(-3), day(-2))] });
      await flush();
      expect(mockViewProps.visitedPlacesError).toBe(true);
      expect(mockViewProps.visitedPlacesLoading).toBe(false);
      fetchMock.mockReturnValueOnce(okJson([{ id: "p2", name: "라멘" }]));
      await act(async () => mockViewProps.onRetryVisitedPlaces());
      expect(mockViewProps.visitedPlacesError).toBe(false);
      expect(mockViewProps.visitedPlaces).toHaveLength(1);
    });

    it("늦게 온 옛 응답은 새 응답을 덮지 않음", async () => {
      let first: (v: any) => void = () => {};
      fetchMock.mockReturnValueOnce(new Promise((r) => (first = r)));
      setup({ trips: [trip(1, day(-3), day(-2))] });
      fetchMock.mockReturnValueOnce(okJson([{ id: "new", name: "새" }]));
      await act(async () => mockViewProps.onRetryVisitedPlaces());
      await act(async () => first({ ok: true, json: () => Promise.resolve([{ id: "old", name: "옛" }]) }));
      expect(mockViewProps.visitedPlaces).toEqual([{ id: "new", name: "새" }]);
    });

    it("리뷰 쓰기 → ReviewWrite(placeId·placeName)", () => {
      setup();
      act(() => mockViewProps.onWriteVisitedReview({ id: "p9", name: "도톤보리" }));
      expect(mockNav.navigate).toHaveBeenCalledWith("ReviewWrite", { placeId: "p9", placeName: "도톤보리" });
    });
  });

  describe("여행 만들기 모달", () => {
    it("route.params.createCity → 그 도시로 열리고 params는 비움", () => {
      mockParams = { createCity: "Osaka" };
      setup();
      expect(mockModalProps.visible).toBe(true);
      expect(mockModalProps.initialCity).toBe("Osaka");
      expect(mockNav.setParams).toHaveBeenCalledWith({ createCity: undefined, from: undefined });
    });

    it("다른 도시 → 도시 고르기부터(initialCity null)", () => {
      setup();
      act(() => mockViewProps.onPressOtherCity());
      expect(mockModalProps.visible).toBe(true);
      expect(mockModalProps.initialCity).toBeNull();
    });

    it("사진 도시 누르기 → 그 도시로 열림, 닫으면 둘 다 닫힘", () => {
      setup();
      act(() => mockViewProps.onPressCity("Kyoto"));
      expect(mockModalProps.initialCity).toBe("Kyoto");
      act(() => mockModalProps.onClose(false));
      expect(mockModalProps.visible).toBe(false);
      expect(mockNav.getParent).not.toHaveBeenCalled();
    });

    it("홈에서 와서 취소하면 홈으로 돌아감", () => {
      const parent = { navigate: jest.fn() };
      mockNav.getParent.mockReturnValue(parent);
      mockParams = { createCity: "Tokyo", from: "home" };
      setup();
      act(() => mockModalProps.onClose(false));
      expect(parent.navigate).toHaveBeenCalledWith("홈");
    });

    it("홈에서 와서 여행을 만들면 홈으로 튕기지 않음", () => {
      const parent = { navigate: jest.fn() };
      mockNav.getParent.mockReturnValue(parent);
      mockParams = { createCity: "Tokyo", from: "home" };
      setup();
      act(() => mockModalProps.onClose(true));
      expect(parent.navigate).not.toHaveBeenCalled();
    });
  });
});

// ───────────────────────── 내 정보 ─────────────────────────
describe("SettingsScreen.container", () => {
  const trip = (id: number, s: string, e: string) => ({ id, city: "Tokyo", start_date: s, end_date: e });
  const setup = (opts: { user?: any; trips?: any[]; tripsStatus?: string; favorites?: any[]; favState?: string } = {}) => {
    const auth = {
      user: "user" in opts ? opts.user : { id: 7, nickname: "니루", name: "김", profile_image: null },
      logout: jest.fn(),
      deleteAccount: jest.fn().mockResolvedValue(undefined),
    };
    mUseAuth.mockReturnValue(auth);
    mUseTrip.mockReturnValue({ trips: opts.trips ?? [], tripsState: { status: opts.tripsStatus ?? "success" } });
    mUseFav.mockReturnValue({ favorites: opts.favorites ?? [], loadState: opts.favState ?? "done" });
    const r = render(<SettingsContainer />);
    return { auth, ...r };
  };
  beforeEach(() => {
    mSession.mockReturnValue(okJson({ post_count: 3 }));
  });

  it("여행 목록 로딩 중 + 0개 → 여행·지난 여행 개수 숨김(null)", () => {
    setup({ tripsStatus: "loading" });
    expect(mockViewProps.tripCount).toBeNull();
    expect(mockViewProps.pastCount).toBeNull();
  });

  it("로딩 중이어도 여행이 있으면 개수 표시", () => {
    setup({ tripsStatus: "loading", trips: [trip(1, day(3), day(4))] });
    expect(mockViewProps.tripCount).toBe(1);
  });

  it("지난 여행은 끝난(POST) 여행만 셈, 날짜 없는 여행은 지난 여행 아님", () => {
    setup({ trips: [trip(1, day(-10), day(-8)), trip(2, day(-1), day(1)), trip(3, day(5), day(6)), trip(4, "", "")] });
    expect(mockViewProps.tripCount).toBe(4);
    expect(mockViewProps.pastCount).toBe(1);
  });

  it("저장한 곳: 로그인 상태에서 받는 중·0개 → null", () => {
    setup({ favState: "loading" });
    expect(mockViewProps.savedCount).toBeNull();
  });

  it("저장한 곳: 받는 중이어도 기기 사본이 있으면 개수", () => {
    setup({ favState: "loading", favorites: [{ id: 1 }, { id: 2 }] });
    expect(mockViewProps.savedCount).toBe(2);
  });

  it("로그아웃 상태: 저장 0 표시·이름 null·내 글 요청 없음·내 프로필 줄 없음", async () => {
    setup({ user: null, favState: "loading" });
    await flush();
    expect(mockViewProps.savedCount).toBe(0);
    expect(mockViewProps.name).toBeNull();
    expect(mockViewProps.postCount).toBeNull();
    expect(mockViewProps.onMyProfile).toBeNull();
    expect(mSession).not.toHaveBeenCalled();
  });

  it("이름은 닉네임 > 이름 > 빈 문자열", () => {
    setup({ user: { id: 1, nickname: "", name: "홍길동" } });
    expect(mockViewProps.name).toBe("홍길동");
    setup({ user: { id: 1, nickname: null, name: null } });
    expect(mockViewProps.name).toBe("");
  });

  it("내 글 개수: 받기 전 null → 받으면 숫자, 주소는 /community/users/:id/profile", async () => {
    setup();
    expect(mockViewProps.postCount).toBeNull();
    await flush();
    expect(mockViewProps.postCount).toBe(3);
    expect(mSession.mock.calls[0][0]).toMatch(/\/community\/users\/7\/profile$/);
  });

  it("내 글 개수: 숫자가 아니면 null(틀린 0 대신 숨김)", async () => {
    mSession.mockReturnValue(okJson({ post_count: "3" }));
    setup();
    await flush();
    expect(mockViewProps.postCount).toBeNull();
  });

  it("내 글 개수: HTTP 실패·네트워크 실패 → null", async () => {
    mSession.mockReturnValue(Promise.resolve({ ok: false, json: () => Promise.resolve({ post_count: 9 }) }));
    setup();
    await flush();
    expect(mockViewProps.postCount).toBeNull();
    mSession.mockReturnValue(Promise.reject(new Error("net")));
    setup();
    await flush();
    expect(mockViewProps.postCount).toBeNull();
  });

  it("언마운트 뒤 온 응답은 무시(경고 없이)", async () => {
    let resolve: (v: any) => void = () => {};
    mSession.mockReturnValue(new Promise((r) => (resolve = r)));
    const { unmount } = setup();
    unmount();
    await act(async () => resolve({ ok: true, json: () => Promise.resolve({ post_count: 5 }) }));
    expect(mockViewProps.postCount).toBeNull();
  });

  it("아바타: 프로필 API의 새 주소가 저장된 사진보다 우선", async () => {
    mSession.mockReturnValue(okJson({ post_count: 1, profile_image_url: "https://cdn/x.jpg" }));
    setup({ user: { id: 7, nickname: "a", profile_image: "https://old/y.jpg" } });
    expect(mockViewProps.avatarUri).toBe("https://old/y.jpg");
    await flush();
    expect(mockViewProps.avatarUri).toBe("https://cdn/x.jpg");
  });

  it("아바타: 서명 전 경로·기본 그림 주소는 null", () => {
    setup({ user: { id: 7, nickname: "a", profile_image: "u1/profile/a.jpg" } });
    expect(mockViewProps.avatarUri).toBeNull();
    setup({
      user: {
        id: 7,
        nickname: "a",
        profile_image: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRbFQcO-4Xn3BmOajGASg21cqBAAQvPz7zYpw",
      },
    });
    expect(mockViewProps.avatarUri).toBeNull();
  });

  it("이동: 내 프로필(숫자 id)·지난 여행·저장한 곳·내 글은 returnTo 설정", () => {
    setup({ user: { id: "7", nickname: "a" } });
    act(() => mockViewProps.onMyProfile());
    expect(mockNav.navigate).toHaveBeenCalledWith("타비톡", {
      screen: "ProfileScreen",
      params: { userId: 7, returnTo: "설정" },
      initial: false,
    });
    act(() => mockViewProps.onPastTrips());
    expect(mockNav.navigate).toHaveBeenCalledWith("일정", { screen: "TripHistoryScreen", params: { returnTo: "설정" }, initial: false });
    act(() => mockViewProps.onSaved());
    expect(mockNav.navigate).toHaveBeenCalledWith("검색", { screen: "FavoritesScreen", params: { returnTo: "설정" }, initial: false });
    act(() => mockViewProps.onMyPosts());
    expect(mockNav.navigate).toHaveBeenCalledWith("타비톡", { screen: "MyPostsScreen", params: { returnTo: "설정" }, initial: false });
  });

  it("이동: 같은 스택 설정 화면들", () => {
    setup();
    const pairs: Array<[string, string]> = [
      ["onProfileEdit", "ProfileEditScreen"],
      ["onNotification", "NotificationSettingsScreen"],
      ["onEmergency", "EmergencyContactsScreen"],
      ["onNotice", "NoticeScreen"],
      ["onSupport", "SupportScreen"],
      ["onPolicy", "PolicyScreen"],
    ];
    for (const [k, screen] of pairs) {
      act(() => mockViewProps[k]());
      expect(mockNav.navigate).toHaveBeenLastCalledWith(screen);
    }
  });

  it("로그아웃 확인: 왼쪽은 '닫기', '로그아웃'을 누르면 logout", () => {
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    const { auth } = setup();
    act(() => mockViewProps.onLogout());
    const buttons = alert.mock.calls[0][2] as any[];
    expect(buttons[0]).toEqual({ text: "닫기", style: "cancel" });
    buttons[1].onPress();
    expect(auth.logout).toHaveBeenCalledTimes(1);
  });

  it("탈퇴 성공 → 추가 안내 없음", async () => {
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    const { auth } = setup();
    act(() => mockViewProps.onDelete());
    const btn = (alert.mock.calls[0][2] as any[]).find((b) => b.text === "탈퇴하기");
    expect(btn.style).toBe("destructive");
    await act(async () => btn.onPress());
    expect(auth.deleteAccount).toHaveBeenCalledTimes(1);
    expect(alert).toHaveBeenCalledTimes(1);
  });

  it("탈퇴 실패 → '탈퇴하지 못했어요' 안내", async () => {
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    const { auth } = setup();
    auth.deleteAccount.mockRejectedValue(new Error("x"));
    act(() => mockViewProps.onDelete());
    const btn = (alert.mock.calls[0][2] as any[]).find((b) => b.text === "탈퇴하기");
    await act(async () => btn.onPress());
    await waitFor(() => expect(alert).toHaveBeenLastCalledWith("탈퇴하지 못했어요", "잠시 후 다시 해주세요."));
  });
});

// ───────────────────────── 환율 상세 ─────────────────────────
describe("ExchangeRateDetailScreen.container", () => {
  const setup = (rate: number | null = 900, extra: any = {}) => {
    const hook = { exchangeRate: rate, exchangeRateDiff: 1.5, history: [1, 2], failed: false, retry: jest.fn(), ...extra };
    mRate.mockReturnValue(hook);
    render(<ExchangeRateDetailContainer />);
    return hook;
  };

  it("처음: 3,000엔 → 원, 100엔 900원이면 27,000원, 엔 프리셋", () => {
    setup();
    expect(mockViewProps.amount).toBe(3000);
    expect(mockViewProps.result).toBe(27000);
    expect(mockViewProps.fromUnit).toBe("엔");
    expect(mockViewProps.toUnit).toBe("원");
    expect(mockViewProps.presets).toEqual([1000, 3000, 5000, 10000]);
  });

  it("환율·전일 대비·추이·실패·다시 시도는 그대로 넘김", () => {
    const hook = setup(900, { failed: true });
    expect(mockViewProps.rate).toBe(900);
    expect(mockViewProps.diff).toBe(1.5);
    expect(mockViewProps.history).toEqual([1, 2]);
    expect(mockViewProps.failed).toBe(true);
    expect(mockViewProps.onRetry).toBe(hook.retry);
  });

  it("환율 없음(null)·0 → 결과 null(Infinity 없음)", () => {
    setup(null);
    expect(mockViewProps.result).toBeNull();
    setup(0);
    expect(mockViewProps.result).toBeNull();
  });

  it("붙여넣기 '¥1,280.50' → 1,280(소수점 뒤 버림)", () => {
    setup();
    act(() => mockViewProps.onChangeAmount("¥1,280.50"));
    expect(mockViewProps.amount).toBe(1280);
  });

  it("프리셋 누르기 → 그 금액", () => {
    setup();
    act(() => mockViewProps.onPreset(5000));
    expect(mockViewProps.amount).toBe(5000);
    expect(mockViewProps.result).toBe(45000);
  });

  it("바꾸기 → 원 → 엔, 지금 결과가 새 입력, 원 프리셋", () => {
    setup();
    act(() => mockViewProps.onSwap());
    expect(mockViewProps.fromUnit).toBe("원");
    expect(mockViewProps.toUnit).toBe("엔");
    expect(mockViewProps.amount).toBe(27000);
    expect(mockViewProps.result).toBeCloseTo(3000);
    expect(mockViewProps.presets).toEqual([10000, 50000, 100000, 300000]);
  });

  it("결과가 0.5 미만이면 바꿔도 입력 유지(친 금액이 0이 되지 않음)", () => {
    setup();
    act(() => mockViewProps.onSwap()); // 원 → 엔
    act(() => mockViewProps.onChangeAmount("4")); // 4원 = 0.44엔
    act(() => mockViewProps.onSwap());
    expect(mockViewProps.fromUnit).toBe("엔");
    expect(mockViewProps.amount).toBe(4);
  });

  it("환율이 없을 때 바꾸기 → 방향만 바뀌고 입력 유지", () => {
    setup(null);
    act(() => mockViewProps.onSwap());
    expect(mockViewProps.fromUnit).toBe("원");
    expect(mockViewProps.amount).toBe(3000);
    expect(mockViewProps.result).toBeNull();
  });
});
