// 고객센터(SupportScreen) 세부 — 질문 6개, 접힘/펼침 아이콘·접근성 이름, 뒤로, 문의 메일 제목·본문(앱 버전·기기),
// 회원 번호 0이면 비로그인으로 보는 현재 동작, 답 내용(탈퇴 경로), 화면에 가나 없음. 기본 경우는 SupportEmergencyScreen.test.tsx.
// 2026-12-25 오토파일럿(tests-screens-50). 공통 목은 __tests__/jest.setup.tsx
import React from "react";
import { Linking, Platform } from "react-native";
import { render, screen, fireEvent } from "@testing-library/react-native";
import SupportScreen from "@/screens/settings/SupportScreen";

const mockNav = { goBack: jest.fn(), navigate: jest.fn() };
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useNavigation: () => mockNav,
}));
let mockUser: { id: number } | null = { id: 42 };
jest.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: mockUser }) }));

const KANA = /[\u3040-\u30ff]/;
const Q1 = "앱을 처음 켤 때 오래 걸려요.";
const QOUT = "회원 탈퇴는 어떻게 하나요?";

let openURL: jest.SpyInstance;
beforeEach(() => {
  jest.clearAllMocks();
  mockUser = { id: 42 };
  openURL = jest.spyOn(Linking, "openURL").mockResolvedValue(true);
});
afterEach(() => openURL.mockRestore());

const mailBody = () => {
  const url: string = openURL.mock.calls[0][0];
  return decodeURIComponent(url.split("&body=")[1]);
};

describe("SupportScreen 세부", () => {
  test("제목과 자주 묻는 질문 6개, 처음엔 전부 접힘(아래 화살표 6개)", () => {
    render(<SupportScreen />);
    expect(screen.getByText("고객센터")).toBeTruthy();
    expect(screen.getByText("자주 묻는 질문")).toBeTruthy();
    expect(screen.getAllByLabelText(/답 보기$/)).toHaveLength(6);
    expect(screen.getAllByText("icon:chevron-down")).toHaveLength(6);
    expect(screen.queryByText("icon:chevron-up")).toBeNull();
  });

  test("펼치면 접근성 이름이 '접기'로, 화살표가 위로 바뀜", () => {
    render(<SupportScreen />);
    fireEvent.press(screen.getByLabelText(`${Q1} 답 보기`));
    expect(screen.getByLabelText(`${Q1} 접기`)).toBeTruthy();
    expect(screen.getAllByText("icon:chevron-up")).toHaveLength(1);
    expect(screen.getByText(/30초~1분/)).toBeTruthy();
  });

  test("뒤로를 누르면 goBack", () => {
    render(<SupportScreen />);
    fireEvent.press(screen.getByLabelText("뒤로"));
    expect(mockNav.goBack).toHaveBeenCalledTimes(1);
  });

  test("탈퇴 답은 실제 경로(내 정보 탭 맨 아래)를 알려 줌", () => {
    render(<SupportScreen />);
    fireEvent.press(screen.getByText(QOUT));
    expect(screen.getByText(/내 정보 탭 맨 아래 '회원 탈퇴'/)).toBeTruthy();
  });

  test("문의 메일: 받는 주소·제목 '[niru 문의] ', 본문에 앱 버전·기기 줄", () => {
    render(<SupportScreen />);
    fireEvent.press(screen.getByText("이메일로 문의하기"));
    const url: string = openURL.mock.calls[0][0];
    expect(url.startsWith("mailto:support@tavi.app?subject=")).toBe(true);
    expect(url).toContain(`subject=${encodeURIComponent("[niru 문의] ")}`);
    const body = mailBody();
    expect(body).toContain("---- 아래 정보는 지우지 말아 주세요 ----");
    expect(body).toMatch(/앱 버전: \S+/);
    expect(body).toContain(`기기: ${Platform.OS} ${String(Platform.Version)}`);
    expect(body).toContain("회원 번호: 42");
  });

  test("현재 동작 고정: 회원 번호가 0이면 거짓으로 봐서 '로그인 안 함'으로 적힘", () => {
    mockUser = { id: 0 };
    render(<SupportScreen />);
    fireEvent.press(screen.getByText("이메일로 문의하기"));
    expect(mailBody()).toContain("로그인 안 함");
    expect(mailBody()).not.toContain("회원 번호");
  });

  test("현재 동작 고정: 문의 주소가 옛 이름(tavi.app) 그대로, 화면에 가나 없음", () => {
    render(<SupportScreen />);
    expect(screen.getByText(/support@tavi\.app · 앱 버전·기기 정보가 함께 가요/)).toBeTruthy();
    for (const q of screen.getAllByLabelText(/답 보기$/)) fireEvent.press(q);
    expect(screen.queryAllByText(KANA)).toHaveLength(0);
  });
});
