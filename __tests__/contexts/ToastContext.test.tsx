// ToastContext — showToast가 문구를 그리고, 다시 부르면 문구가 바뀌며, value(showToast)는 렌더마다 같은 것.
// 2026-12-24 오토파일럿(tests-screens-14). 공통 목은 __tests__/jest.setup.tsx
import React from "react";
import { Text } from "react-native";
import { render, renderHook, act, screen } from "@testing-library/react-native";
import { ToastProvider, useToast } from "@/contexts/ToastContext";

beforeEach(() => jest.useFakeTimers());
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

it("Provider 밖에서 쓰면 알 수 있는 오류", () => {
  jest.spyOn(console, "error").mockImplementation(() => {});
  expect(() => renderHook(() => useToast())).toThrow("useToast must be used within ToastProvider");
});

it("showToast로 문구를 띄우고, 다시 부르면 새 문구로 바뀜(타이머가 지나도 에러 없음)", () => {
  let show!: ReturnType<typeof useToast>["showToast"];
  const Child = () => {
    show = useToast().showToast;
    return <Text>본문</Text>;
  };
  render(
    <ToastProvider>
      <Child />
    </ToastProvider>
  );
  expect(screen.getByText("본문")).toBeTruthy();
  act(() => show("저장했어요", "success"));
  expect(screen.getByText("저장했어요")).toBeTruthy();
  act(() => show("실패했어요", "error"));
  expect(screen.queryByText("저장했어요")).toBeNull();
  expect(screen.getByText("실패했어요")).toBeTruthy();
  act(() => jest.advanceTimersByTime(3000));
});

it("토스트를 띄워도 showToast는 같은 함수 — useToast 쓰는 화면이 다시 그려지지 않게", () => {
  const wrapper = ({ children }: { children: React.ReactNode }) => <ToastProvider>{children}</ToastProvider>;
  const { result } = renderHook(() => useToast(), { wrapper });
  const first = result.current.showToast;
  act(() => first("안녕"));
  expect(result.current.showToast).toBe(first);
});
