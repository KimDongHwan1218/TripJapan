// 환율 상세 container(ExchangeRateDetailScreen.container)가 view에 넘기는 값 — useExchangeRate와 view를 목으로.
// 기존 ExchangeRateDetailScreen.test.tsx(fetch 목)가 안 본 것: 100엔 기준 환율 → 1엔 단가 계산, 방향별 단위·칩 목록,
// 바꾸기에서 결과가 0.5 미만이면 입력 유지(방향만), 결과가 12자리를 넘어도 입력 유지, 환율 없으면 결과 null·바꾸기도 입력 유지,
// 칩은 숫자 문자열로 입력, 쉼표·전각 입력 파싱, 훅의 diff·history·failed·retry를 그대로 전달.
// 2026-12-25 오토파일럿(tests-screens-39). 공통 목은 __tests__/jest.setup.tsx
import React from "react";
import { render, act } from "@testing-library/react-native";
import ExchangeRateDetailContainer from "@/screens/home/ExchangeRateDetailScreen.container";

const mockRate = {
  exchangeRate: 900 as number | null, // 100엔 = 900원
  exchangeRateDiff: 3.5 as number | null,
  history: [{ date: "2026-12-24", rate: 900 }] as unknown[],
  failed: false,
  retry: jest.fn(),
};
jest.mock("@/screens/home/hooks/useExchangeRate", () => ({ useExchangeRate: () => mockRate }));
let mockProps: any = null;
jest.mock("@/screens/home/ExchangeRateDetailScreen.view", () => ({
  __esModule: true,
  default: (p: unknown) => {
    mockProps = p;
    return null;
  },
}));

beforeEach(() => {
  jest.clearAllMocks();
  mockProps = null;
  mockRate.exchangeRate = 900;
  mockRate.exchangeRateDiff = 3.5;
  mockRate.failed = false;
});

test("처음: 3,000엔 → 27,000원, 엔 칩 네 개, 훅 값(diff·history·failed·retry) 그대로", () => {
  render(<ExchangeRateDetailContainer />);
  expect(mockProps).toEqual(
    expect.objectContaining({ rate: 900, diff: 3.5, history: mockRate.history, failed: false, onRetry: mockRate.retry }),
  );
  expect(mockProps.fromUnit).toBe("엔");
  expect(mockProps.toUnit).toBe("원");
  expect(mockProps.amount).toBe(3000);
  expect(mockProps.result).toBe(27000);
  expect(mockProps.presets).toEqual([1000, 3000, 5000, 10000]);
});

test("바꾸기: 결과(27,000)가 새 입력이 되고 원 → 엔, 원 칩으로 바뀜. 다시 바꾸면 3,000엔으로 돌아옴", () => {
  render(<ExchangeRateDetailContainer />);
  act(() => mockProps.onSwap());
  expect(mockProps.fromUnit).toBe("원");
  expect(mockProps.toUnit).toBe("엔");
  expect(mockProps.amount).toBe(27000);
  expect(mockProps.result).toBeCloseTo(3000);
  expect(mockProps.presets).toEqual([10000, 50000, 100000, 300000]);
  act(() => mockProps.onSwap());
  expect(mockProps.fromUnit).toBe("엔");
  expect(mockProps.amount).toBe(3000);
});

test("원 → 엔에서 4원(결과 0.44엔)을 바꾸면 입력은 그대로 두고 방향만(0으로 사라지지 않음)", () => {
  render(<ExchangeRateDetailContainer />);
  act(() => mockProps.onSwap()); // 원 → 엔
  act(() => mockProps.onChangeAmount("4"));
  expect(mockProps.result).toBeCloseTo(0.444, 2);
  act(() => mockProps.onSwap());
  expect(mockProps.fromUnit).toBe("엔");
  expect(mockProps.amount).toBe(4);
  expect(mockProps.result).toBe(36);
});

test("결과가 12자리를 넘으면(약 1조 엔 → 9조 원) 바꿔도 입력 유지", () => {
  render(<ExchangeRateDetailContainer />);
  act(() => mockProps.onChangeAmount("999,999,999,999")); // 12자리 → 결과 13자리
  expect(mockProps.amount).toBe(999999999999);
  act(() => mockProps.onSwap());
  expect(mockProps.fromUnit).toBe("원");
  expect(mockProps.amount).toBe(999999999999);
});

test("환율이 없으면 결과 null, 바꾸기를 눌러도 입력 유지(방향만)", () => {
  mockRate.exchangeRate = null;
  render(<ExchangeRateDetailContainer />);
  expect(mockProps.rate).toBeNull();
  expect(mockProps.result).toBeNull();
  act(() => mockProps.onSwap());
  expect(mockProps.amount).toBe(3000);
  expect(mockProps.fromUnit).toBe("원");
});

test("칩은 그 금액으로, 쉼표·전각 숫자 입력도 정수로 읽음, 빈 입력은 0", () => {
  render(<ExchangeRateDetailContainer />);
  act(() => mockProps.onPreset(10000));
  expect(mockProps.amount).toBe(10000);
  expect(mockProps.result).toBe(90000);
  act(() => mockProps.onChangeAmount("¥１,２８０"));
  expect(mockProps.amount).toBe(1280);
  expect(mockProps.result).toBeCloseTo(11520);
  act(() => mockProps.onChangeAmount(""));
  expect(mockProps.amount).toBe(0);
  expect(mockProps.result).toBe(0);
});

test("입력 0에서 바꾸기는 입력 그대로(0 → 0), 방향만", () => {
  render(<ExchangeRateDetailContainer />);
  act(() => mockProps.onChangeAmount(""));
  act(() => mockProps.onSwap());
  expect(mockProps.fromUnit).toBe("원");
  expect(mockProps.amount).toBe(0);
});
