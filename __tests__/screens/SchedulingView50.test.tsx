// 일정 탭 view(SchedulingScreen.view) 갈래 — 로딩/여행 바꾸는 중이면 전체 빙글이(다시 시도 연결), 실패 + 여행 없음이면 오류,
// 여행 없음이면 EmptyTrip(받은 props 그대로), 여행 있으면 TripMap. 아래 부품은 가짜로 바꿔 갈래만 본다.
// 2026-12-25 오토파일럿(tests-screens-50). 공통 목은 __tests__/jest.setup.tsx
import React from "react";
import { render, screen, fireEvent } from "@testing-library/react-native";
import SchedulingScreenView from "@/screens/schedules/SchedulingScreen.view";

const mockEmpty = jest.fn();
const mockMap = jest.fn();
jest.mock("@/screens/schedules/components/ScheduleViews", () => {
  const { Text: T } = jest.requireActual("react-native");
  return {
    EmptyTrip: (p: any) => {
      mockEmpty(p);
      return <T>EmptyTrip</T>;
    },
    TripMap: (p: any) => {
      mockMap(p);
      return <T>TripMap</T>;
    },
  };
});
jest.mock("@/components/ui/Spinner", () => {
  const { Text: T } = jest.requireActual("react-native");
  return { __esModule: true, default: (p: any) => <T onPress={p.onRetry}>{`spinner:${p.fullscreen ? "full" : "inline"}`}</T> };
});

const trip = { id: 1, city: "TOKYO", start_date: "2026-12-20", end_date: "2026-12-22" } as any;
const base = () => ({
  activeTrip: null,
  initialLoading: false,
  switchingTrip: false,
  loadFailed: false,
  onRetryLoad: jest.fn(),
  schedulesByDay: [],
  currentDayIndex: 0,
  onSelectDay: jest.fn(),
  mapRef: { current: null },
  mapSchedules: [],
  routeInfo: null,
  categoryLabels: {},
  onEditDay: jest.fn(),
  onPressViewHistory: jest.fn(),
  onPressCity: jest.fn(),
  onPressOtherCity: jest.fn(),
  hasTrips: false,
  onPublishTripReview: jest.fn(),
  recentlyEndedTrip: null,
  visitedPlaces: [],
  visitedPlacesLoading: false,
  visitedPlacesError: false,
  onRetryVisitedPlaces: jest.fn(),
  onWriteVisitedReview: jest.fn(),
});

beforeEach(() => jest.clearAllMocks());

describe("SchedulingScreenView 갈래", () => {
  test("첫 로딩 + 여행 없음이면 전체 빙글이, 다시 시도는 onRetryLoad", () => {
    const p = { ...base(), initialLoading: true };
    render(<SchedulingScreenView {...p} />);
    fireEvent.press(screen.getByText("spinner:full"));
    expect(p.onRetryLoad).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("EmptyTrip")).toBeNull();
  });

  test("첫 로딩 중이어도 보던 여행이 있으면 지도(빙글이 아님)", () => {
    render(<SchedulingScreenView {...base()} initialLoading activeTrip={trip} />);
    expect(screen.getByText("TripMap")).toBeTruthy();
    expect(screen.queryByText(/spinner/)).toBeNull();
  });

  test("다른 여행으로 바꾸는 중이면 여행이 있어도 빙글이(예전 일정을 안 보여 줌)", () => {
    render(<SchedulingScreenView {...base()} switchingTrip activeTrip={trip} />);
    expect(screen.getByText("spinner:full")).toBeTruthy();
    expect(mockMap).not.toHaveBeenCalled();
  });

  test("실패 + 여행 없음이면 오류(새 여행 만들기 화면이 아님), 다시 시도는 onRetryLoad", () => {
    const p = { ...base(), loadFailed: true };
    render(<SchedulingScreenView {...p} />);
    expect(screen.getByText("여행을 불러오지 못했어요")).toBeTruthy();
    fireEvent.press(screen.getByText("다시 시도"));
    expect(p.onRetryLoad).toHaveBeenCalledTimes(1);
    expect(mockEmpty).not.toHaveBeenCalled();
  });

  test("실패했어도 보던 여행이 있으면 그 여행 지도", () => {
    render(<SchedulingScreenView {...base()} loadFailed activeTrip={trip} />);
    expect(screen.getByText("TripMap")).toBeTruthy();
    expect(screen.queryByText("여행을 불러오지 못했어요")).toBeNull();
  });

  test("여행 없음이면 EmptyTrip에 도시·지난 여행·리뷰 props를 그대로 넘김(지도 props는 안 넘김)", () => {
    const p = { ...base(), hasTrips: true, visitedPlacesLoading: true };
    render(<SchedulingScreenView {...p} />);
    expect(screen.getByText("EmptyTrip")).toBeTruthy();
    const got = mockEmpty.mock.calls[0][0];
    expect(got).toMatchObject({ hasTrips: true, visitedPlacesLoading: true, recentlyEndedTrip: null });
    expect(got.onPressCity).toBe(p.onPressCity);
    expect(got.onWriteVisitedReview).toBe(p.onWriteVisitedReview);
    expect(got.mapRef).toBeUndefined();
  });

  test("여행이 있으면 TripMap에 지도·일정 props를 넘김(리뷰 props는 안 넘김)", () => {
    const p = { ...base(), activeTrip: trip, currentDayIndex: 2, categoryLabels: { 5: "관광" } };
    render(<SchedulingScreenView {...p} />);
    const got = mockMap.mock.calls[0][0];
    expect(got).toMatchObject({ activeTrip: trip, currentDayIndex: 2, categoryLabels: { 5: "관광" } });
    expect(got.mapRef).toBe(p.mapRef);
    expect(got.onEditDay).toBe(p.onEditDay);
    expect(got.visitedPlaces).toBeUndefined();
  });
});
