// 인트로(시작 화면) — 로그인 확인 중이면 대기, 확인 끝 + 비로그인이면 0.3초 뒤 Login으로 replace,
// 로그인 상태면 이동하지 않음(RootStackNavigator가 MainTabs로 바꿈). 화면을 떠나면 예약된 이동 취소.
// 2026-12-24 오토파일럿(tests-screens-12). 공통 목은 __tests__/jest.setup.tsx
import React from "react";
import { render, act, screen } from "@testing-library/react-native";
import IntroScreen from "@/screens/auth/IntroScreen";

const mockNav = { replace: jest.fn(), navigate: jest.fn() };
jest.mock("@react-navigation/native", () => ({ useNavigation: () => mockNav }));
const mockAuth = { user: null as null | { id: number }, loading: true };
jest.mock("@/contexts/AuthContext", () => ({ useAuth: () => mockAuth }));

beforeEach(() => {
  jest.clearAllMocks();
  jest.useFakeTimers();
  mockAuth.user = null;
  mockAuth.loading = true;
});
afterEach(() => jest.useRealTimers());

describe("IntroScreen", () => {
  test("로그인 확인 중이면 시간이 지나도 이동하지 않음", () => {
    render(<IntroScreen />);
    act(() => jest.advanceTimersByTime(5000));
    expect(mockNav.replace).not.toHaveBeenCalled();
  });

  test("확인 끝 + 비로그인이면 0.3초 뒤 Login으로 replace(그 전엔 이동 없음)", () => {
    mockAuth.loading = false;
    render(<IntroScreen />);
    act(() => jest.advanceTimersByTime(299));
    expect(mockNav.replace).not.toHaveBeenCalled();
    act(() => jest.advanceTimersByTime(1));
    expect(mockNav.replace).toHaveBeenCalledWith("Login");
    expect(mockNav.replace).toHaveBeenCalledTimes(1);
  });

  test("로딩이 끝나는 순간(true → false) 비로그인이면 그때부터 0.3초 뒤 이동", () => {
    const { rerender } = render(<IntroScreen />);
    act(() => jest.advanceTimersByTime(1000));
    mockAuth.loading = false;
    rerender(<IntroScreen />);
    act(() => jest.advanceTimersByTime(300));
    expect(mockNav.replace).toHaveBeenCalledWith("Login");
  });

  test("로그인 상태면 이동하지 않음", () => {
    mockAuth.loading = false;
    mockAuth.user = { id: 1 };
    render(<IntroScreen />);
    act(() => jest.advanceTimersByTime(5000));
    expect(mockNav.replace).not.toHaveBeenCalled();
  });

  test("이동 전에 화면을 떠나면(unmount) 예약된 이동 취소", () => {
    mockAuth.loading = false;
    const { unmount } = render(<IntroScreen />);
    unmount();
    act(() => jest.advanceTimersByTime(1000));
    expect(mockNav.replace).not.toHaveBeenCalled();
  });

  test("진행 막대는 화면 읽기에 '시작하는 중' 진행 표시로 읽힘(디자인 깎기)", () => {
    render(<IntroScreen />);
    const bar = screen.getByLabelText("niru 시작하는 중");
    expect(bar.props.accessibilityRole).toBe("progressbar");
    expect(bar.props.accessibilityState).toEqual({ busy: true });
  });
});
