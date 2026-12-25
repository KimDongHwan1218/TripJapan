// 로딩 점 세 개(components/ui/Spinner) — 가짜 타이머로: 접근성 이름, onRetry 없으면 다시 불러오기 안 나옴,
// 8초 뒤 나옴·누르면 onRetry 부르고 다시 8초 기다림, fullscreen 감싸기. 2026-12-25 오토파일럿(tests-screens-47)
import React from "react";
import { render, fireEvent, screen, act } from "@testing-library/react-native";
import Spinner from "@/components/ui/Spinner";

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

test("'불러오는 중' 진행 표시, 점 세 개", () => {
  render(<Spinner />);
  const bar = screen.getByLabelText("불러오는 중");
  expect(bar.props.accessibilityRole).toBe("progressbar");
  expect(bar.children).toHaveLength(3);
});

test("onRetry가 없으면 오래 지나도 '다시 불러오기' 없음", () => {
  render(<Spinner />);
  act(() => jest.advanceTimersByTime(20000));
  expect(screen.queryByLabelText("다시 불러오기")).toBeNull();
});

test("onRetry가 있으면 8초 뒤에 나오고, 누르면 onRetry 후 숨었다가 다시 8초 뒤 나옴", () => {
  const onRetry = jest.fn();
  render(<Spinner onRetry={onRetry} />);
  act(() => jest.advanceTimersByTime(7999));
  expect(screen.queryByLabelText("다시 불러오기")).toBeNull();
  act(() => jest.advanceTimersByTime(1));
  fireEvent.press(screen.getByLabelText("다시 불러오기"));
  expect(onRetry).toHaveBeenCalledTimes(1);
  expect(screen.queryByLabelText("다시 불러오기")).toBeNull();
  act(() => jest.advanceTimersByTime(8000));
  expect(screen.getByLabelText("다시 불러오기")).toBeTruthy();
});

test("렌더마다 새 onRetry를 줘도 타이머가 새로 시작하지 않음", () => {
  const { rerender } = render(<Spinner onRetry={() => {}} />);
  act(() => jest.advanceTimersByTime(5000));
  rerender(<Spinner onRetry={() => {}} />);
  act(() => jest.advanceTimersByTime(3000));
  expect(screen.getByLabelText("다시 불러오기")).toBeTruthy();
});

test("fullscreen이면 flex:1 가운데 정렬로 감쌈, 아니면 준 style만", () => {
  const { toJSON, rerender } = render(<Spinner fullscreen style={{ marginTop: 3 }} />);
  expect((toJSON() as any).props.style).toEqual(expect.arrayContaining([expect.objectContaining({ flex: 1, justifyContent: "center" }), { marginTop: 3 }]));
  rerender(<Spinner style={{ marginTop: 5 }} />);
  expect((toJSON() as any).props.style).toEqual({ marginTop: 5 });
});
