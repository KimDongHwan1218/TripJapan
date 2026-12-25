// 편의점 container(ConbiniScreen.container) — view 목으로 넘긴 props를 잡아:
// 처음엔 전체 꿀템(한국인 인기 먼저)·팁, 체인·종류 칩으로 거르기, 탭 상태, 뒤로. 2026-12-25 오토파일럿(tests-screens-46)
import React from "react";
import { render, act } from "@testing-library/react-native";
import ConbiniScreenContainer from "@/screens/search/ConbiniScreen.container";
import { KONBINI_ITEMS, KONBINI_TIPS } from "@/constants/konbini";

const mockNav = { goBack: jest.fn() };
jest.mock("@react-navigation/native", () => ({ useNavigation: () => mockNav }));

let mockProps: any = null;
jest.mock("@/screens/search/ConbiniScreen.view", () => ({
  __esModule: true,
  default: (p: any) => {
    mockProps = p;
    return null;
  },
}));

beforeEach(() => {
  jest.clearAllMocks();
  mockProps = null;
});

test("처음: 탭 0, 칩 any, 꿀템 전체와 팁 그대로", () => {
  render(<ConbiniScreenContainer />);
  expect(mockProps.tab).toBe(0);
  expect(mockProps.chain).toBe("any");
  expect(mockProps.category).toBe("any");
  expect(mockProps.items).toHaveLength(KONBINI_ITEMS.length);
  expect(mockProps.tips).toBe(KONBINI_TIPS);
});

test("한국인 인기 꿀템이 먼저", () => {
  render(<ConbiniScreenContainer />);
  const flags: boolean[] = mockProps.items.map((it: any) => it.tags.includes("popular"));
  const firstNonPopular = flags.indexOf(false);
  if (firstNonPopular >= 0) expect(flags.slice(firstNonPopular).includes(true)).toBe(false);
  expect(flags[0]).toBe(true);
});

test("체인 칩: seven이면 세븐 전용 상품만(3사 공통은 빠짐)", () => {
  render(<ConbiniScreenContainer />);
  act(() => mockProps.onChain("seven"));
  expect(mockProps.chain).toBe("seven");
  expect(mockProps.items.length).toBeGreaterThan(0);
  expect(mockProps.items.every((it: any) => it.chain === "seven")).toBe(true);
});

test("체인 값 'all'은 모든 체인이 아니라 3사 공통(chain=all) 상품만(공통 상품)", () => {
  render(<ConbiniScreenContainer />);
  act(() => mockProps.onChain("all"));
  expect(mockProps.items.every((it: any) => it.chain === "all")).toBe(true);
  expect(mockProps.items.length).toBe(KONBINI_ITEMS.filter((it) => it.chain === "all").length);
  expect(mockProps.items.length).toBeGreaterThan(0);
});

test("종류 칩과 체인 칩을 함께 거름", () => {
  render(<ConbiniScreenContainer />);
  act(() => mockProps.onCategory("onigiri"));
  expect(mockProps.items.every((it: any) => it.category === "onigiri")).toBe(true);
  act(() => mockProps.onChain("lawson"));
  const expected = KONBINI_ITEMS.filter((it) => it.category === "onigiri" && it.chain === "lawson").length;
  expect(mockProps.items).toHaveLength(expected);
});

test("탭 바꾸기·뒤로", () => {
  render(<ConbiniScreenContainer />);
  act(() => mockProps.onTab(1));
  expect(mockProps.tab).toBe(1);
  act(() => mockProps.onBack());
  expect(mockNav.goBack).toHaveBeenCalledTimes(1);
});
