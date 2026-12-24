// 약관·정책(PolicyScreen) — 목록 → 문서 화면. 줄을 빨리 두 번 눌러도 한 번만 쌓임(지금 라우트 이름으로 push — 로그인 전 "Policy"),
// 문서는 조항 제목을 나눠 그리고 개인정보 처리방침의 첫 줄 중복 제목은 뺌, 없는 doc 값이면 목록. 화면에 가나 없음.
// 정적 화면이라 로딩·오류 상태는 없음. 2026-12-24 오토파일럿(tests-screens-8). 공통 목은 __tests__/jest.setup.tsx
import React from "react";
import { render, screen, fireEvent } from "@testing-library/react-native";
import PolicyScreen from "@/screens/settings/PolicyScreen";

const mockNav = { goBack: jest.fn(), navigate: jest.fn(), push: jest.fn() };
let mockRoute: { name: string; params?: Record<string, unknown> } = { name: "PolicyScreen" };
jest.mock("@react-navigation/native", () => {
  const R = jest.requireActual("react");
  return {
    ...jest.requireActual("@react-navigation/native"),
    useNavigation: () => mockNav,
    useRoute: () => mockRoute,
    useFocusEffect: (cb: () => void) => R.useEffect(cb, [cb]),
  };
});

const KANA = /[\u3040-\u30ff]/;

beforeEach(() => {
  jest.clearAllMocks();
  mockRoute = { name: "PolicyScreen" };
});

describe("PolicyScreen", () => {
  test("목록: 문서 두 줄, 빨리 두 번 눌러도 push는 한 번", () => {
    render(<PolicyScreen />);
    expect(screen.getByText("약관·정책")).toBeTruthy();
    fireEvent.press(screen.getByText("이용약관"));
    fireEvent.press(screen.getByText("이용약관"));
    fireEvent.press(screen.getByText("개인정보 처리방침"));
    expect(mockNav.push).toHaveBeenCalledTimes(1);
    expect(mockNav.push).toHaveBeenCalledWith("PolicyScreen", { doc: "terms" });
    expect(screen.queryAllByText(KANA)).toHaveLength(0);
  });

  test("로그인 전 스택(라우트 이름 Policy)에선 그 이름으로 push", () => {
    mockRoute = { name: "Policy" };
    render(<PolicyScreen />);
    fireEvent.press(screen.getByText("개인정보 처리방침"));
    expect(mockNav.push).toHaveBeenCalledWith("Policy", { doc: "privacy" });
  });

  test("이용약관: 제목 + 조항 제목이 따로", () => {
    mockRoute = { name: "PolicyScreen", params: { doc: "terms" } };
    render(<PolicyScreen />);
    expect(screen.getByText("이용약관")).toBeTruthy();
    expect(screen.getByText("제 1조 (목적)")).toBeTruthy();
    expect(screen.getByText("제 7조 (약관의 변경)")).toBeTruthy();
    expect(screen.queryAllByText(KANA)).toHaveLength(0);
  });

  test("개인정보 처리방침: 본문 첫 줄의 같은 제목은 한 번만", () => {
    mockRoute = { name: "PolicyScreen", params: { doc: "privacy" } };
    render(<PolicyScreen />);
    expect(screen.getAllByText("개인정보 처리방침")).toHaveLength(1);
    expect(screen.getByText("1. 수집하는 개인정보 항목")).toBeTruthy();
    expect(screen.getByText("7. 문의처")).toBeTruthy();
  });

  test("모르는 doc 값이면 목록으로", () => {
    mockRoute = { name: "PolicyScreen", params: { doc: "location" } };
    render(<PolicyScreen />);
    expect(screen.getByText("약관·정책")).toBeTruthy();
    expect(screen.getByText("이용약관")).toBeTruthy();
  });
});
