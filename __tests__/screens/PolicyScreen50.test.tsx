// 약관·정책(PolicyScreen) 세부 — 문서 화면의 뒤로·제목, 조항 제목(제 n조·n.), 본문 줄 앞 공백 제거, 지운 기능 문구 없음,
// 모르는 doc 값이면 목록, 개인정보 처리방침 제목 한 번만. 기본 경우는 PolicyScreen.test.tsx.
// 줄 앞 공백 검사는 테스트 라이브러리 기본 정규화(줄바꿈·공백을 한 칸으로)를 끄고 본다.
// 2026-12-25 오토파일럿(tests-screens-50). 공통 목은 __tests__/jest.setup.tsx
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

beforeEach(() => {
  jest.clearAllMocks();
  mockRoute = { name: "PolicyScreen" };
});
const openDoc = (doc: string) => {
  mockRoute = { name: "PolicyScreen", params: { doc } };
  return render(<PolicyScreen />);
};

describe("PolicyScreen 세부", () => {
  test("모르는 doc 값이면 문서 대신 목록", () => {
    openDoc("location");
    expect(screen.getByText("약관·정책")).toBeTruthy();
    expect(screen.getByText("이용약관")).toBeTruthy();
    expect(screen.getByText("개인정보 처리방침")).toBeTruthy();
  });

  test("목록·문서 둘 다 뒤로를 누르면 goBack", () => {
    const { unmount } = render(<PolicyScreen />);
    fireEvent.press(screen.getByLabelText("뒤로"));
    unmount();
    openDoc("terms");
    fireEvent.press(screen.getByLabelText("뒤로"));
    expect(mockNav.goBack).toHaveBeenCalledTimes(2);
  });

  test("이용약관: 1~7조 제목이 전부 따로 그려짐, 문서 화면엔 '약관·정책' 머리 제목 없음", () => {
    openDoc("terms");
    for (let n = 1; n <= 7; n++) expect(screen.getByText(new RegExp(`^제 ${n}조 \\(`))).toBeTruthy();
    expect(screen.queryByText("약관·정책")).toBeNull();
  });

  test("이용약관: 금지 행위 줄은 앞 공백을 지우고 그림, 지운 항공·숙박 중개 문구 없음", () => {
    openDoc("terms");
    expect(screen.getByText(/금지됩니다:\n- 욕설, 비방, 혐오 표현\n- 광고성/, { normalizer: (s: string) => s })).toBeTruthy();
    expect(screen.queryByText(/항공|숙박|중개/)).toBeNull();
  });

  test("개인정보 처리방침: 제목은 한 번만, '1.'~'7.' 조항 제목", () => {
    openDoc("privacy");
    expect(screen.getAllByText("개인정보 처리방침")).toHaveLength(1);
    expect(screen.getByText("1. 수집하는 개인정보 항목")).toBeTruthy();
    expect(screen.getByText("7. 문의처")).toBeTruthy();
  });

  test("개인정보 처리방침: 제목 없는 첫 덩어리(머리말)는 본문으로, 항목 줄 앞 공백 제거", () => {
    openDoc("privacy");
    expect(screen.getByText(/^niru\(이하 "회사"\)는 이용자의 개인정보를/)).toBeTruthy();
    expect(screen.getByText(/^- 필수: 소셜 로그인 정보/)).toBeTruthy();
  });

  test("현재 동작 고정: 개인정보 문의처가 옛 이름 주소(support@tavi.app)", () => {
    openDoc("privacy");
    expect(screen.getByText(/개인정보 관련 문의: support@tavi\.app/)).toBeTruthy();
  });
});
