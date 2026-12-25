// ToastProvider — 메시지 표시·바꿔치기, 아주 긴 메시지, value 안정성(토스트 때문에 화면이 다시 그려지지 않게),
// 연달아 띄우면 앞 타이머 취소. 2026-12-25 오토파일럿(tests-screens-78)
import React from "react";
import { Text } from "react-native";
import { render, screen, act, renderHook } from "@testing-library/react-native";
import { ToastProvider, useToast } from "@/contexts/ToastContext";

let api: ReturnType<typeof useToast>;
let renders = 0;
function Probe() {
  api = useToast();
  renders += 1;
  return <Text>probe</Text>;
}
const Child = React.memo(Probe);
const setup = () => render(<ToastProvider><Child /></ToastProvider>);

beforeEach(() => {
  renders = 0;
  jest.useFakeTimers();
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

it("Provider 밖에서 쓰면 알 수 있는 오류", () => {
  jest.spyOn(console, "error").mockImplementation(() => {});
  expect(() => renderHook(() => useToast())).toThrow("useToast must be used within ToastProvider");
});

it("자식을 그대로 그리고, 처음엔 빈 메시지", () => {
  setup();
  expect(screen.getByText("probe")).toBeTruthy();
  expect(screen.queryByText("저장했어요")).toBeNull();
});

it("showToast → 메시지가 보인다", () => {
  setup();
  act(() => api.showToast("저장했어요", "success"));
  expect(screen.getByText("저장했어요")).toBeTruthy();
});

it("연달아 띄우면 마지막 메시지만", () => {
  setup();
  act(() => api.showToast("첫째"));
  act(() => api.showToast("둘째", "error"));
  expect(screen.queryByText("첫째")).toBeNull();
  expect(screen.getByText("둘째")).toBeTruthy();
});

it("연달아 띄우면 앞 숨김 타이머를 취소한다", () => {
  const clear = jest.spyOn(global, "clearTimeout");
  setup();
  act(() => api.showToast("하나"));
  act(() => api.showToast("둘"));
  expect(clear).toHaveBeenCalled();
});

it("아주 긴 메시지(500자)도 자르지 않고 그대로 넣는다", () => {
  setup();
  const long = "가".repeat(500);
  act(() => api.showToast(long));
  expect(screen.getByText(long)).toBeTruthy();
});

it("토스트를 띄워도 useToast 값은 같은 객체 — memo 자식은 다시 안 그려짐", () => {
  setup();
  const first = api;
  const before = renders;
  act(() => api.showToast("다시 그리기 확인"));
  act(() => jest.advanceTimersByTime(3000));
  expect(api).toBe(first);
  expect(renders).toBe(before);
});

it("2.4초 뒤 숨김 애니메이션이 돌아도 오류 없이, 메시지 글자는 남겨 둔다(투명으로만)", () => {
  setup();
  act(() => api.showToast("사라질 말"));
  expect(() => act(() => jest.advanceTimersByTime(2400 + 300))).not.toThrow();
  expect(screen.getByText("사라질 말")).toBeTruthy();
});
