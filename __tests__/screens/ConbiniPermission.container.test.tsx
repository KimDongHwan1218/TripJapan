// 편의점 container·권한 안내 container 직접 테스트(35차). 편의점은 view를 가짜로 바꿔 칩 상태 → filterKonbini 결과가
// 그대로 넘어가는지, 권한 안내는 실제 view로 그려 항목 5개(필수 없음)·확인 버튼을 본다.
import React from "react";
import { render, act, screen, fireEvent } from "@testing-library/react-native";
import { KONBINI_ITEMS, KONBINI_TIPS, filterKonbini } from "@/constants/konbini";

const mockGoBack = jest.fn();
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useNavigation: () => ({ goBack: mockGoBack }),
}));

let mockLast: any = null;
jest.mock("@/screens/search/ConbiniScreen.view", () => ({
  __esModule: true,
  default: (props: any) => {
    mockLast = props;
    return null;
  },
}));

import ConbiniScreenContainer from "@/screens/search/ConbiniScreen.container";
import PermissionNoticeContainer from "@/screens/auth/PermissionNoticeScreen.container";

beforeEach(() => {
  jest.clearAllMocks();
  mockLast = null;
});

describe("ConbiniScreen.container", () => {
  test("처음엔 꿀템 탭·전체 칩 — 모든 상품(인기 먼저)과 팁", () => {
    render(<ConbiniScreenContainer />);
    expect(mockLast.tab).toBe(0);
    expect(mockLast.chain).toBe("any");
    expect(mockLast.category).toBe("any");
    expect(mockLast.items).toHaveLength(KONBINI_ITEMS.length);
    expect(mockLast.items).toEqual(filterKonbini(KONBINI_ITEMS, "any", "any"));
    expect(mockLast.tips).toBe(KONBINI_TIPS);
    const firstPlain = mockLast.items.findIndex((it: any) => !it.tags.includes("popular"));
    if (firstPlain >= 0) {
      expect(mockLast.items.slice(firstPlain).some((it: any) => it.tags.includes("popular"))).toBe(false);
    }
  });

  test("체인 칩 — 그 체인 상품만", () => {
    render(<ConbiniScreenContainer />);
    act(() => mockLast.onChain("seven"));
    expect(mockLast.chain).toBe("seven");
    expect(mockLast.items.length).toBeGreaterThan(0);
    expect(mockLast.items.every((it: any) => it.chain === "seven")).toBe(true);
  });

  test("체인 + 종류 칩을 함께 거름", () => {
    render(<ConbiniScreenContainer />);
    act(() => mockLast.onChain("lawson"));
    act(() => mockLast.onCategory("hotsnack"));
    expect(mockLast.items).toEqual(filterKonbini(KONBINI_ITEMS, "lawson", "hotsnack"));
    expect(mockLast.items.every((it: any) => it.chain === "lawson" && it.category === "hotsnack")).toBe(true);
  });

  test("종류만 고르면 모든 체인에서 그 종류", () => {
    render(<ConbiniScreenContainer />);
    act(() => mockLast.onCategory("drink"));
    expect(mockLast.items.every((it: any) => it.category === "drink")).toBe(true);
    expect(mockLast.items).toHaveLength(KONBINI_ITEMS.filter((it) => it.category === "drink").length);
  });

  test("탭을 바꿔도 칩 선택은 남음", () => {
    render(<ConbiniScreenContainer />);
    act(() => mockLast.onChain("family"));
    act(() => mockLast.onTab(1));
    expect(mockLast.tab).toBe(1);
    expect(mockLast.chain).toBe("family");
  });

  test("뒤로", () => {
    render(<ConbiniScreenContainer />);
    mockLast.onBack();
    expect(mockGoBack).toHaveBeenCalledTimes(1);
  });
});

describe("PermissionNoticeScreen.container", () => {
  test("선택 권한 5개(위치·알림·사진·마이크·카메라), 필수 권한은 없음", () => {
    render(<PermissionNoticeContainer onConfirm={() => {}} />);
    for (const name of ["위치", "알림", "사진", "마이크", "카메라"]) expect(screen.getByText(name)).toBeTruthy();
    expect(screen.getByText("필수 접근 권한")).toBeTruthy();
    expect(screen.getByText("없어요")).toBeTruthy();
    expect(screen.getByText("음성 번역")).toBeTruthy();
  });

  test("확인을 누르면 onConfirm", () => {
    const onConfirm = jest.fn();
    render(<PermissionNoticeContainer onConfirm={onConfirm} />);
    fireEvent.press(screen.getByText("확인"));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  test("화면에 일본어 가나 없음", () => {
    const { toJSON } = render(<PermissionNoticeContainer onConfirm={() => {}} />);
    expect(JSON.stringify(toJSON())).not.toMatch(/[\u3040-\u30ff]/);
  });
});
