// 로그인 버튼(카카오·구글)·권한 안내 container — useOAuthPolling에 넘기는 공급자·이름, 버튼 글, 누르면 start,
// 진행 중이면 버튼 비활성, 권한 안내 다섯 줄·확인. 2026-12-25 오토파일럿(tests-screens-59)
import React from "react";
import { render, screen, fireEvent } from "@testing-library/react-native";
import KakaoLoginButton from "@/screens/auth/components/KakaoLogin";
import GoogleLoginButton from "@/screens/auth/components/GoogleLogin";
import PermissionNoticeContainer from "@/screens/auth/PermissionNoticeScreen.container";

const mockStart = jest.fn();
let mockLoading = false;
jest.mock("@/screens/auth/hooks/useOAuthPolling", () => ({
  useOAuthPolling: jest.fn(() => ({ loading: mockLoading, start: mockStart })),
}));
const useOAuthPolling = (jest.requireMock("@/screens/auth/hooks/useOAuthPolling") as { useOAuthPolling: jest.Mock }).useOAuthPolling;

beforeEach(() => {
  mockLoading = false;
  jest.clearAllMocks();
});

describe("KakaoLoginButton", () => {
  it("kakao·카카오로 훅을 부르고, 누르면 start", () => {
    const onSuccess = jest.fn();
    const onError = jest.fn();
    render(<KakaoLoginButton onSuccess={onSuccess} onError={onError} />);
    expect(useOAuthPolling).toHaveBeenCalledWith("kakao", "카카오", onSuccess, onError);
    fireEvent.press(screen.getByText("카카오로 시작하기"));
    expect(mockStart).toHaveBeenCalledTimes(1);
  });

  it("진행 중이면 눌러도 start 안 부름", () => {
    mockLoading = true;
    render(<KakaoLoginButton onSuccess={jest.fn()} />);
    const label = screen.queryByText("카카오로 시작하기");
    if (label) fireEvent.press(label);
    expect(mockStart).not.toHaveBeenCalled();
  });
});

describe("GoogleLoginButton", () => {
  it("google·구글로 훅을 부르고, 누르면 start", () => {
    const onSuccess = jest.fn();
    render(<GoogleLoginButton onSuccess={onSuccess} />);
    expect(useOAuthPolling).toHaveBeenCalledWith("google", "구글", onSuccess, undefined);
    fireEvent.press(screen.getByText("Google로 시작하기"));
    expect(mockStart).toHaveBeenCalledTimes(1);
  });
});

describe("PermissionNoticeContainer", () => {
  it("권한 다섯 가지(위치·알림·사진·마이크·카메라)를 보여줌", () => {
    render(<PermissionNoticeContainer onConfirm={jest.fn()} />);
    for (const n of ["위치", "알림", "사진", "마이크", "카메라"]) expect(screen.getByText(n)).toBeTruthy();
    expect(screen.getByText("음성 번역")).toBeTruthy();
  });

  it("확인 버튼을 누르면 onConfirm", () => {
    const onConfirm = jest.fn();
    render(<PermissionNoticeContainer onConfirm={onConfirm} />);
    fireEvent.press(screen.getByText("확인"));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });
});
