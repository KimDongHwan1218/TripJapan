// 고객센터·긴급 연락처 — 정적 화면: 질문을 누르면 답이 펼쳐지고 다시 누르면 접힘, 문의 메일에 회원 번호를 넣고 메일 앱이 없으면 주소를 알림,
// 119·110·영사콜센터를 누르면 tel: 링크(번호의 하이픈은 빼고 +는 둠). 2026-12-24 오토파일럿(tests-screens-4). 공통 목은 __tests__/jest.setup.tsx
import React from "react";
import { Alert, Linking } from "react-native";
import { render, screen, fireEvent, waitFor } from "@testing-library/react-native";
import SupportScreen from "@/screens/settings/SupportScreen";
import EmergencyContactsScreen from "@/screens/settings/EmergencyContactsScreen";

const mockNav = { goBack: jest.fn(), navigate: jest.fn() };
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useNavigation: () => mockNav,
}));
let mockUser: { id: number } | null = { id: 42 };
jest.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: mockUser }) }));

let openURL: jest.SpyInstance;
beforeEach(() => {
  jest.clearAllMocks();
  mockUser = { id: 42 };
  openURL = jest.spyOn(Linking, "openURL").mockResolvedValue(true);
});
afterEach(() => openURL.mockRestore());

describe("SupportScreen", () => {
  const Q = "리뷰를 고치거나 지울 수 있나요?";
  const A = /쓴 날부터 7일 안에/;

  test("질문을 누르면 답이 펼쳐지고 다시 누르면 접힘", () => {
    render(<SupportScreen />);
    expect(screen.queryByText(A)).toBeNull();
    fireEvent.press(screen.getByText(Q));
    expect(screen.getByText(A)).toBeTruthy();
    fireEvent.press(screen.getByText(Q));
    expect(screen.queryByText(A)).toBeNull();
  });

  test("다른 질문을 누르면 앞 답은 접힘(한 번에 하나)", () => {
    render(<SupportScreen />);
    fireEvent.press(screen.getByText(Q));
    fireEvent.press(screen.getByText("회원 탈퇴는 어떻게 하나요?"));
    expect(screen.queryByText(A)).toBeNull();
    expect(screen.getByText(/맨 아래 '회원 탈퇴'/)).toBeTruthy();
  });

  test("문의 메일: mailto에 회원 번호, 비로그인이면 '로그인 안 함'", () => {
    const { unmount } = render(<SupportScreen />);
    fireEvent.press(screen.getByText("이메일로 문의하기"));
    const url = openURL.mock.calls[0][0] as string;
    expect(url.startsWith("mailto:support@tavi.app?")).toBe(true);
    expect(decodeURIComponent(url)).toContain("회원 번호: 42");
    unmount();

    mockUser = null;
    render(<SupportScreen />);
    fireEvent.press(screen.getByText("이메일로 문의하기"));
    expect(decodeURIComponent(openURL.mock.calls[1][0] as string)).toContain("로그인 안 함");
  });

  test("메일 앱이 없으면 주소를 알려 줌", async () => {
    openURL.mockRejectedValueOnce(new Error("no app"));
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    render(<SupportScreen />);
    fireEvent.press(screen.getByText("이메일로 문의하기"));
    await waitFor(() => expect(alert).toHaveBeenCalledWith("열 수 없어요", expect.stringContaining("support@tavi.app")));
    alert.mockRestore();
  });
});

describe("EmergencyContactsScreen", () => {
  test("119·110 큰 버튼이 바로 전화", () => {
    render(<EmergencyContactsScreen />);
    fireEvent.press(screen.getByLabelText("119 구급·화재 전화"));
    fireEvent.press(screen.getByLabelText("110 경찰 전화"));
    expect(openURL.mock.calls.map((c) => c[0])).toEqual(["tel:119", "tel:110"]);
  });

  test("영사콜센터는 하이픈을 뺀 국제번호로", () => {
    render(<EmergencyContactsScreen />);
    fireEvent.press(screen.getByText("외교부 영사콜센터"));
    expect(openURL).toHaveBeenCalledWith("tel:+82232100404");
  });

  test("전화를 걸 수 없는 기기면 번호를 알려 줌", async () => {
    openURL.mockRejectedValueOnce(new Error("no tel"));
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    render(<EmergencyContactsScreen />);
    fireEvent.press(screen.getByLabelText("119 구급·화재 전화"));
    await waitFor(() => expect(alert).toHaveBeenCalledWith("열 수 없어요", expect.stringContaining("119")));
    alert.mockRestore();
  });
});
