// 여행 기록 container(TripHistoryScreen.container)가 view에 넘기는 묶음·문구 — view는 목으로 props만 받음.
// 기존 TripHistoryScreen.test.tsx가 안 본 것: 묶음 안 순서(앞으로 = 가까운 순, 다녀온 여행 = 끝난 날 최근 순), 줄 날짜 모양
// (시작일엔 늘 연도, 여행 중 카드는 'N박 N+1일'·당일치기), 오늘 시작은 D-DAY, 모르는 도시 이름 그대로, 지우기 실패 Alert,
// 일정 화면 전환 실패를 삼킴, 내 정보에서 왔으면 뒤로 = useReturnToTab, 새 여행 시트가 열리면 폰 뒤로를 시트에 양보.
// 2026-12-25 오토파일럿(tests-screens-39). 공통 목은 __tests__/jest.setup.tsx
import React from "react";
import { Alert } from "react-native";
import { render, act } from "@testing-library/react-native";
import TripHistoryContainer from "@/screens/schedules/TripHistoryScreen.container";
import type { Trip } from "@/contexts/TripContext";

const mockNav = { goBack: jest.fn(), navigate: jest.fn() };
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useNavigation: () => mockNav,
}));
let mockBack: (() => void) | null = null;
const mockReturnArgs: boolean[] = [];
jest.mock("@/hooks/useReturnToTab", () => ({
  useReturnToTab: (enabled: boolean) => {
    mockReturnArgs.push(enabled);
    return mockBack;
  },
}));
let mockProps: any = null;
jest.mock("@/screens/schedules/TripHistoryScreen.view", () => ({
  __esModule: true,
  default: (p: unknown) => {
    mockProps = p;
    return null;
  },
}));
const mockTrip = {
  trips: [] as Trip[],
  tripsState: { status: "success" } as { status: string },
  deleteTrip: jest.fn((_id: number) => Promise.resolve()),
  loadTrips: jest.fn(() => Promise.resolve()),
  setActiveTripById: jest.fn((_id: number) => Promise.resolve()),
};
jest.mock("@/contexts/TripContext", () => ({ useTrip: () => mockTrip }));

// 오늘 기준 n일 뒤(로컬) — 문자열과 Date 둘 다
const dayOf = (n: number) => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + n);
  return d;
};
const ymd = (n: number) => {
  const d = dayOf(n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const md = (n: number) => `${dayOf(n).getMonth() + 1}.${dayOf(n).getDate()}`;
const ymdDot = (n: number) => `${dayOf(n).getFullYear()}.${md(n)}`;
const trip = (id: number, city: string, s: number, e: number): Trip => ({ id, city, start_date: ymd(s), end_date: ymd(e) }) as Trip;

let alertSpy: jest.SpyInstance;
beforeEach(() => {
  jest.clearAllMocks();
  mockProps = null;
  mockBack = null;
  mockReturnArgs.length = 0;
  mockTrip.trips = [];
  mockTrip.tripsState = { status: "success" };
  alertSpy = jest.spyOn(Alert, "alert").mockImplementation(() => {});
});
afterEach(() => alertSpy.mockRestore());

describe("묶음 순서·문구", () => {
  test("앞으로는 가까운 순, 다녀온 여행은 끝난 날 최근 순(서버 순서와 상관없이)", () => {
    mockTrip.trips = [
      trip(1, "Tokyo", -60, -58),
      trip(2, "Osaka", 30, 32),
      trip(3, "Kyoto", -10, -8),
      trip(4, "Fukuoka", 3, 4),
      trip(5, "Sapporo", -100, -5), // 시작은 가장 이르지만 끝난 날은 가장 최근
    ];
    render(<TripHistoryContainer />);
    expect(mockProps.status).toBe("ready");
    expect(mockProps.upcoming.map((x: { key: string }) => x.key)).toEqual(["4", "2"]);
    expect(mockProps.past.map((x: { key: string }) => x.key)).toEqual(["5", "3", "1"]);
    expect(mockProps.ongoing).toEqual([]);
  });

  test("줄 날짜: 시작일엔 늘 연도, 끝 날은 월.일 / 앞으로 D-숫자, 다녀온 여행 값 없음, 사진은 도시 이미지", () => {
    mockTrip.trips = [trip(2, "Osaka", 30, 32), trip(1, "Tokyo", -60, -58)];
    render(<TripHistoryContainer />);
    const up = mockProps.upcoming[0];
    expect(up).toEqual(expect.objectContaining({ title: "오사카", sub: `${ymdDot(30)} – ${md(32)}`, value: "D-30" }));
    expect(up.image).toBeTruthy();
    expect(mockProps.past[0]).toEqual(expect.objectContaining({ title: "도쿄", sub: `${ymdDot(-60)} – ${md(-58)}`, value: null }));
  });

  test("여행 중 카드: '시작 – 끝 · N박 N+1일'(연도 없음) + 'N일째'", () => {
    mockTrip.trips = [trip(7, "Tokyo", -2, 2)];
    render(<TripHistoryContainer />);
    expect(mockProps.ongoing).toHaveLength(1);
    expect(mockProps.ongoing[0]).toEqual(expect.objectContaining({ sub: `${md(-2)} – ${md(2)} · 4박 5일`, value: "3일째" }));
  });

  test("오늘 하루짜리 여행은 여행 중 '당일치기'", () => {
    mockTrip.trips = [trip(8, "Kyoto", 0, 0)];
    render(<TripHistoryContainer />);
    expect(mockProps.ongoing[0].sub).toBe(`${md(0)} – ${md(0)} · 당일치기`);
    expect(mockProps.ongoing[0].value).toBe("1일째");
  });

  test("CITY_META에 없는 도시는 코드 이름 그대로, 사진 없음", () => {
    mockTrip.trips = [trip(9, "Atlantis", -20, -18)];
    render(<TripHistoryContainer />);
    expect(mockProps.past[0].title).toBe("Atlantis");
    expect(mockProps.past[0].image).toBeUndefined();
  });
});

describe("동작", () => {
  test("지우기 확인 → deleteTrip이 실패하면 '지우지 못했어요' Alert, 확인 문구에 도시 이름", async () => {
    mockTrip.deleteTrip.mockImplementationOnce(() => Promise.reject(new Error("500")));
    mockTrip.trips = [trip(3, "Kyoto", -10, -8)];
    render(<TripHistoryContainer />);
    act(() => mockProps.past[0].onDelete());
    expect(alertSpy).toHaveBeenCalledWith("여행을 지울까요?", "교토 여행의 일정도 함께 지워져요.", expect.any(Array));
    const buttons = alertSpy.mock.calls[0][2] as { text: string; onPress?: () => void }[];
    expect(buttons.map((b) => b.text)).toEqual(["닫기", "지우기"]);
    await act(async () => buttons[1].onPress!());
    expect(mockTrip.deleteTrip).toHaveBeenCalledWith(3);
    expect(alertSpy).toHaveBeenLastCalledWith("지우지 못했어요", "잠시 후 다시 해주세요.");
  });

  test("여행 중 카드를 누르면 그 여행으로 바꾸고 일정 화면 — 바꾸기가 실패해도 이동은 그대로(오류 안 남)", async () => {
    mockTrip.setActiveTripById.mockImplementationOnce(() => Promise.reject(new Error("x")));
    mockTrip.trips = [trip(7, "Tokyo", -1, 1)];
    render(<TripHistoryContainer />);
    await act(async () => mockProps.ongoing[0].onPress());
    expect(mockTrip.setActiveTripById).toHaveBeenCalledWith(7);
    expect(mockNav.navigate).toHaveBeenCalledWith("SchedulingScreen");
  });

  test("다녀온 여행은 지난 여행 화면에 날짜까지 넘김", () => {
    mockTrip.trips = [trip(1, "Tokyo", -60, -58)];
    render(<TripHistoryContainer />);
    mockProps.past[0].onPress();
    expect(mockNav.navigate).toHaveBeenCalledWith("PastTripScreen", { tripId: 1, city: "Tokyo", start_date: ymd(-60), end_date: ymd(-58) });
  });

  test("returnTo가 없으면 뒤로 = goBack, 있으면 useReturnToTab이 준 함수", () => {
    const { unmount } = render(<TripHistoryContainer />);
    mockProps.onBack();
    expect(mockNav.goBack).toHaveBeenCalledTimes(1);
    unmount();
    mockBack = jest.fn();
    render(<TripHistoryContainer />);
    expect(mockProps.onBack).toBe(mockBack);
  });

  test("새 여행 시트를 열면 creating=true이고 폰 뒤로 가로채기를 끔(useReturnToTab(false)), 닫으면 다시 켬", () => {
    render(<TripHistoryContainer />);
    expect(mockReturnArgs.at(-1)).toBe(true);
    act(() => mockProps.onCreate());
    expect(mockProps.creating).toBe(true);
    expect(mockReturnArgs.at(-1)).toBe(false);
    act(() => mockProps.onCloseCreate());
    expect(mockProps.creating).toBe(false);
    expect(mockReturnArgs.at(-1)).toBe(true);
  });

  test("받는 중이어도 받아 둔 여행이 있으면 목록(ready), 다시 시도는 loadTrips", () => {
    mockTrip.tripsState = { status: "loading" };
    mockTrip.trips = [trip(1, "Tokyo", -60, -58)];
    render(<TripHistoryContainer />);
    expect(mockProps.status).toBe("ready");
    mockProps.onRetry();
    expect(mockTrip.loadTrips).toHaveBeenCalledTimes(1);
  });
});
