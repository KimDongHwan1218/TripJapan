// useNow — 일정 '지금 갈 곳' 강조가 그린 시각에 멈추던 문제(2026-12-26) 방지용 시계 훅.
// 1분마다 갱신, 앱이 다시 active가 되면 바로 갱신, 언마운트 시 타이머·구독 정리.
import { renderHook, act } from "@testing-library/react-native";
import { AppState } from "react-native";
import { useNow } from "@/hooks/useNow";

let listeners: ((s: string) => void)[] = [];
const remove = jest.fn();

beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(new Date("2026-12-10T09:00:00"));
  listeners = [];
  remove.mockClear();
  jest.spyOn(AppState, "addEventListener").mockImplementation(((_: string, fn: (s: string) => void) => {
    listeners.push(fn);
    return { remove };
  }) as any);
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

it("처음엔 지금 시각", () => {
  const { result } = renderHook(() => useNow());
  expect(result.current.toISOString()).toBe(new Date("2026-12-10T09:00:00").toISOString());
});

it("1분이 지나면 갱신", () => {
  const { result } = renderHook(() => useNow());
  act(() => {
    jest.advanceTimersByTime(60_000);
  });
  expect(result.current.getTime()).toBe(new Date("2026-12-10T09:01:00").getTime());
});

it("앱이 active로 돌아오면 타이머를 기다리지 않고 바로 갱신", () => {
  const { result } = renderHook(() => useNow());
  // 백그라운드에서 타이머가 멈춘 채 시계만 몇 시간 흐른 상황
  jest.setSystemTime(new Date("2026-12-10T15:30:00"));
  act(() => listeners.forEach((fn) => fn("background")));
  expect(result.current.getHours()).toBe(9);
  act(() => listeners.forEach((fn) => fn("active")));
  expect(result.current.getHours()).toBe(15);
  expect(result.current.getMinutes()).toBe(30);
});

it("언마운트하면 타이머와 AppState 구독을 정리", () => {
  const clear = jest.spyOn(global, "clearInterval");
  const { unmount } = renderHook(() => useNow(1000));
  unmount();
  expect(remove).toHaveBeenCalledTimes(1);
  expect(clear).toHaveBeenCalled();
});
