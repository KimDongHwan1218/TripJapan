// ToastContext 세부 — 종류별 바탕색(기본 info=진회색, success=초록 글자색, error=빨강), 종류를 안 주면 info로 돌아감,
// 아래 여백(안전 영역 + 72), 누를 수 없음(pointerEvents none), 다시 부르면 앞 타이머 취소. 기본 경우는 ToastContext.test.tsx.
// 2026-12-25 오토파일럿(tests-screens-50). 공통 목은 __tests__/jest.setup.tsx
import React from "react";
import { StyleSheet, Text } from "react-native";
import { render, act, screen } from "@testing-library/react-native";
import { ToastProvider, useToast } from "@/contexts/ToastContext";
import { colors } from "@/styles";

beforeEach(() => jest.useFakeTimers());
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

let show!: ReturnType<typeof useToast>["showToast"];
const Child = () => {
  show = useToast().showToast;
  return <Text>본문</Text>;
};
const mount = () =>
  render(
    <ToastProvider>
      <Child />
    </ToastProvider>
  );

// 문구 Text에서 위로 올라가 pointerEvents="none"인 토스트 상자를 찾음
function toastBox(msg: string) {
  let n: any = screen.getByText(msg);
  while (n && n.props?.pointerEvents !== "none") n = n.parent;
  return n;
}
const bg = (msg: string) => StyleSheet.flatten(toastBox(msg).props.style).backgroundColor;

it("종류를 안 주면 info(진회색), success는 초록 글자색, error는 빨강", () => {
  mount();
  act(() => show("기본"));
  expect(bg("기본")).toBe(colors.neutral800);
  act(() => show("저장했어요", "success"));
  expect(bg("저장했어요")).toBe(colors.successText);
  act(() => show("실패했어요", "error"));
  expect(bg("실패했어요")).toBe(colors.danger);
});

it("error 다음에 종류 없이 부르면 info로 돌아감(앞 색이 남지 않음)", () => {
  mount();
  act(() => show("실패", "error"));
  act(() => show("다음"));
  expect(bg("다음")).toBe(colors.neutral800);
});

it("토스트 상자는 누를 수 없고(pointerEvents none), 아래 여백은 안전 영역 + 72", () => {
  mount();
  act(() => show("안내"));
  const box = toastBox("안내");
  expect(box.props.pointerEvents).toBe("none");
  // 공통 목의 안전 영역 아래쪽은 0
  expect(StyleSheet.flatten(box.props.style).bottom).toBe(72);
});

it("처음엔 빈 문구로 자리만 있고 자식은 그대로 그림", () => {
  mount();
  expect(screen.getByText("본문")).toBeTruthy();
  expect(screen.getByText("")).toBeTruthy();
});

it("다시 부르면 앞 숨김 타이머를 취소하고 새로 맞춤", () => {
  const clear = jest.spyOn(global, "clearTimeout");
  mount();
  act(() => show("하나"));
  const before = clear.mock.calls.length;
  act(() => show("둘"));
  expect(clear.mock.calls.length).toBeGreaterThan(before);
  expect(screen.getByText("둘")).toBeTruthy();
});

it("2.4초가 지나 숨겨져도 문구는 지우지 않음(다음 토스트 전까지 그대로)", () => {
  mount();
  act(() => show("남는 문구"));
  act(() => {
    jest.advanceTimersByTime(3000);
  });
  expect(screen.getByText("남는 문구")).toBeTruthy();
});
