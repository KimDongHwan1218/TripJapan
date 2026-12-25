// 스플래시 로고·한 줄 소개(components/Brand)와 카카오·구글 로그인 버튼(screens/auth/components).
// 로그인 흐름은 useOAuthPolling 하나 — 버튼은 제공자·이름을 넘기고 start·loading만 씀. 2026-12-25 오토파일럿(tests-screens-49)
import React from "react";
import { ActivityIndicator, Image, Text } from "react-native";
import { render, fireEvent, screen } from "@testing-library/react-native";
import { SplashMark, Tagline } from "@/components/Brand";
import KakaoLoginButton from "@/screens/auth/components/KakaoLogin";
import GoogleLoginButton from "@/screens/auth/components/GoogleLogin";
import { brand } from "@/styles/foundation";

const mockPolling = { loading: false, start: jest.fn() };
const mockUse = jest.fn((..._args: unknown[]) => mockPolling);
jest.mock("@/screens/auth/hooks/useOAuthPolling", () => ({ useOAuthPolling: (...a: unknown[]) => mockUse(...a) }));

beforeEach(() => {
  mockPolling.loading = false;
  mockPolling.start = jest.fn();
  mockUse.mockClear();
});

test("SplashMark: 로고 그림 하나 + 아래 자식, 터치는 통과", () => {
  render(
    <SplashMark>
      <Text>소개</Text>
    </SplashMark>,
  );
  expect(screen.UNSAFE_getAllByType(Image)).toHaveLength(1);
  expect(screen.getByText("소개")).toBeTruthy();
  expect((screen.toJSON() as any).props.pointerEvents).toBe("none");
});

test("Tagline은 foundation brand.tagline 글자", () => {
  render(<Tagline />);
  expect(screen.getByText(brand.tagline)).toBeTruthy();
  expect(brand.tagline).toBe("일본 여행, niru 하나로");
});

test("카카오 버튼: kakao·'카카오'로 폴링 훅, 글자·말풍선 아이콘, 누르면 start", () => {
  const onSuccess = jest.fn();
  const onError = jest.fn();
  render(<KakaoLoginButton onSuccess={onSuccess} onError={onError} />);
  expect(mockUse).toHaveBeenCalledWith("kakao", "카카오", onSuccess, onError);
  expect(screen.getByText("카카오로 시작하기")).toBeTruthy();
  expect(screen.getByText("icon:chatbubble")).toBeTruthy();
  fireEvent.press(screen.getByText("카카오로 시작하기"));
  expect(mockPolling.start).toHaveBeenCalledTimes(1);
});

test("구글 버튼: google·'구글', 글자·구글 아이콘, onError 없이도 그림", () => {
  const onSuccess = jest.fn();
  render(<GoogleLoginButton onSuccess={onSuccess} />);
  expect(mockUse).toHaveBeenCalledWith("google", "구글", onSuccess, undefined);
  expect(screen.getByText("Google로 시작하기")).toBeTruthy();
  expect(screen.getByText("icon:logo-google")).toBeTruthy();
  fireEvent.press(screen.getByText("Google로 시작하기"));
  expect(mockPolling.start).toHaveBeenCalled();
});

test("로그인 중이면 글자 대신 빙글이 — 두 버튼 다", () => {
  mockPolling.loading = true;
  render(
    <>
      <KakaoLoginButton onSuccess={jest.fn()} />
      <GoogleLoginButton onSuccess={jest.fn()} />
    </>,
  );
  expect(screen.queryByText("카카오로 시작하기")).toBeNull();
  expect(screen.queryByText("Google로 시작하기")).toBeNull();
  expect(screen.UNSAFE_getAllByType(ActivityIndicator)).toHaveLength(2);
});
