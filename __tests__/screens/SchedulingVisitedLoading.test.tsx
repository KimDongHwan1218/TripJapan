// 일정 탭 '다녀온 곳'(리뷰할 여행) 로딩이 받는 중 대상이 없어지면 계속 돌던 것 — 테스트 40차에서 찾음.
// 대상 여행·토큰이 없어지는 갈래는 요청 번호만 올려서 옛 요청의 finally가 건너뛰었고, loading이 true로 남았음.
// view·새 여행 시트는 목으로 props만 받음. 2026-12-25 오토파일럿(sched-review-loading). 공통 목은 __tests__/jest.setup.tsx
import React from "react";
import { render, act, waitFor } from "@testing-library/react-native";
import SchedulingContainer from "@/screens/schedules/SchedulingScreen.container";
import type { Trip } from "@/contexts/TripContext";

const mockNav = { navigate: jest.fn(), setParams: jest.fn(), getParent: () => ({ navigate: jest.fn() }) };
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
let mockProps: any = null;
jest.mock("@/screens/schedules/SchedulingScreen.view", () => ({
  __esModule: true,
  default: (p: unknown) => {
    mockProps = p;
    return null;
  },
}));
jest.mock("@/screens/schedules/components/AddTripModal", () => ({ __esModule: true, default: () => null }));
jest.mock("@/hooks/useRouteInfo", () => ({ useRouteInfo: () => ({ distanceText: "" }) }));
jest.mock("@/screens/schedules/hooks/useScheduleCategories", () => ({ useScheduleCategories: () => () => null }));
jest.mock("@/contexts/ToastContext", () => ({ useToast: () => ({ showToast: jest.fn() }) }));
const mockAuth = { user: { id: "u1" } as unknown, accessToken: "tok" as string | null };
jest.mock("@/contexts/AuthContext", () => ({ useAuth: () => mockAuth }));
const mockTrip = {
  activeTrip: null as Trip | null,
  tripDays: [],
  schedules: [],
  trips: [] as Trip[],
  tripsState: { status: "success" },
  activeTripState: { status: "success" },
  loadTrips: jest.fn(),
  resyncIfFailed: jest.fn(),
};
jest.mock("@/contexts/TripContext", () => ({ useTrip: () => mockTrip }));

const ymd = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const trip = (id: number, s: number, e: number): Trip => ({ id, city: "Tokyo", start_date: ymd(s), end_date: ymd(e) }) as Trip;
const ok = (body: unknown) => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(body) } as Response);

let fetchMock: jest.Mock;
beforeEach(() => {
  jest.clearAllMocks();
  mockProps = null;
  mockAuth.accessToken = "tok";
  mockTrip.activeTrip = null;
  mockTrip.trips = [trip(3, -3, -1)];
  fetchMock = jest.fn(() => ok([]));
  global.fetch = fetchMock as unknown as typeof fetch;
});

describe("다녀온 곳 로딩 — 받는 중 대상이 없어질 때", () => {
  test("받는 중 토큰만 없어지면(여행 목록은 남음) 로딩이 꺼지고, 늦게 온 응답은 무시", async () => {
    let resolve!: (r: Response) => void;
    fetchMock.mockImplementation(() => new Promise<Response>((r) => (resolve = r)));
    const view = render(<SchedulingContainer />);
    expect(mockProps.visitedPlacesLoading).toBe(true);

    mockAuth.accessToken = null;
    view.rerender(<SchedulingContainer />);
    expect(mockProps.recentlyEndedTrip.id).toBe(3);
    expect(mockProps.visitedPlacesLoading).toBe(false);
    expect(mockProps.visitedPlacesError).toBe(false);

    await act(async () => {
      resolve({ ok: true, status: 200, json: () => Promise.resolve([{ id: 7, name: "센소지" }]) } as Response);
    });
    expect(mockProps.visitedPlacesLoading).toBe(false);
    expect(mockProps.visitedPlaces).toEqual([]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  test("받는 중 여행이 시작돼 대상 여행이 없어져도 로딩이 꺼짐, 토큰이 돌아오면 다시 받음", async () => {
    let resolve!: (r: Response) => void;
    fetchMock.mockImplementation(() => new Promise<Response>((r) => (resolve = r)));
    const view = render(<SchedulingContainer />);
    expect(mockProps.visitedPlacesLoading).toBe(true);

    mockTrip.activeTrip = trip(4, 0, 2);
    view.rerender(<SchedulingContainer />);
    expect(mockProps.recentlyEndedTrip).toBeNull();
    expect(mockProps.visitedPlacesLoading).toBe(false);
    await act(async () => {
      resolve({ ok: true, status: 200, json: () => Promise.resolve([{ id: 7, name: "센소지" }]) } as Response);
    });
    expect(mockProps.visitedPlacesLoading).toBe(false);

    // 다시 대상이 생기면 정상으로 받음
    mockTrip.activeTrip = null;
    fetchMock.mockImplementation(() => ok([{ id: 8, name: "아사쿠사" }]));
    view.rerender(<SchedulingContainer />);
    expect(mockProps.visitedPlacesLoading).toBe(true);
    await waitFor(() => expect(mockProps.visitedPlacesLoading).toBe(false));
    expect(mockProps.visitedPlaces).toEqual([{ id: 8, name: "아사쿠사" }]);
  });
});
