// 환율 상세 view 51차 — 기존 테스트가 안 본 갈래: 전날 대비 경계(0.05)·내림 화살표, 결과 0·없음·0.01 미만, 입력칸 쉼표·0이면 빈칸,
// 7일 막대(날짜 두 개만·같은 값이면 가운데 높이·오늘만 진하게), 원 → 엔 단위 라벨.
import React from "react";
import { StyleSheet } from "react-native";
import { render, screen, fireEvent } from "@testing-library/react-native";
import ExchangeRateDetailView from "@/screens/home/ExchangeRateDetailScreen.view";


// SubTop의 뒤로 버튼이 useNavigation을 씀
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useNavigation: () => ({ goBack: jest.fn(), navigate: jest.fn() }),
}));

const viewBase = {
  rate: null as number | null,
  diff: null as number | null,
  history: [] as { date: string; rate: number }[],
  failed: false,
  onRetry: jest.fn(),
  fromUnit: "엔" as const,
  toUnit: "원" as const,
  amount: 3000,
  result: null as number | null,
  presets: [1000, 3000],
  onChangeAmount: jest.fn(),
  onPreset: jest.fn(),
  onSwap: jest.fn(),
};

beforeEach(() => jest.clearAllMocks());

const ready = { ...viewBase, rate: 905.4 };
const hist = (rates: number[]) => rates.map((rate, i) => ({ date: `2026-12-${String(18 + i).padStart(2, "0")}`, rate }));
// 막대 = 높이가 %인 View
const bars = (json: any): { height: string; backgroundColor: string }[] => {
  const out: any[] = [];
  const walk = (n: any) => {
    if (!n || typeof n !== "object") return;
    if (Array.isArray(n)) return n.forEach(walk);
    const st = n.props?.style ? StyleSheet.flatten(n.props.style) : null;
    if (st && typeof st.height === "string" && st.height.endsWith("%")) out.push(st);
    walk(n.children);
  };
  walk(json);
  return out;
};

describe("ExchangeRateDetailView 51 — 전날 대비", () => {
  test("오르면 소수 한 자리 + ↑", () => {
    render(<ExchangeRateDetailView {...ready} diff={2.34} />);
    expect(screen.getByText("전날보다 2.3원 ↑")).toBeTruthy();
  });

  test("내리면 절댓값 + ↓", () => {
    render(<ExchangeRateDetailView {...ready} diff={-1.26} />);
    expect(screen.getByText("전날보다 1.3원 ↓")).toBeTruthy();
  });

  test("-0.049는 '전날과 같아요'", () => {
    render(<ExchangeRateDetailView {...ready} diff={-0.049} />);
    expect(screen.getByText("전날과 같아요")).toBeTruthy();
  });

  test("diff가 null이면 전날 대비 줄이 없음", () => {
    render(<ExchangeRateDetailView {...ready} diff={null} />);
    expect(screen.queryByText(/전날/)).toBeNull();
    expect(screen.getByText("100엔 = 905원")).toBeTruthy();
  });
});

describe("ExchangeRateDetailView 51 — 계산기", () => {
  test("결과가 없으면 '—'", () => {
    render(<ExchangeRateDetailView {...ready} result={null} />);
    expect(screen.getByText("—")).toBeTruthy();
  });

  test("결과 0은 '0', 0.01보다 작으면 '0.01 미만'", () => {
    const { rerender } = render(<ExchangeRateDetailView {...ready} result={0} />);
    expect(screen.getByText("0")).toBeTruthy();
    rerender(<ExchangeRateDetailView {...ready} fromUnit="원" toUnit="엔" result={0.004} />);
    expect(screen.getByText("0.01 미만")).toBeTruthy();
  });

  test("1 이상 결과는 반올림한 정수 + 쉼표", () => {
    render(<ExchangeRateDetailView {...ready} result={27162.6} />);
    expect(screen.getByText("27,163")).toBeTruthy();
  });

  test("입력칸은 금액에 쉼표, 금액 0이면 빈칸(자리 표시 0) — 라벨은 '<단위> 금액'", () => {
    const { rerender } = render(<ExchangeRateDetailView {...ready} amount={12345} />);
    expect(screen.getByLabelText("엔 금액").props.value).toBe("12,345");
    rerender(<ExchangeRateDetailView {...ready} fromUnit="원" toUnit="엔" amount={0} />);
    const input = screen.getByLabelText("원 금액");
    expect(input.props.value).toBe("");
    expect(input.props.placeholder).toBe("0");
  });

  test("입력을 바꾸면 글자 그대로 onChangeAmount", () => {
    render(<ExchangeRateDetailView {...ready} />);
    fireEvent.changeText(screen.getByLabelText("엔 금액"), "5,000");
    expect(viewBase.onChangeAmount).toHaveBeenCalledWith("5,000");
  });
});

describe("ExchangeRateDetailView 51 — 최근 7일", () => {
  test("두 날 이상이면 '최근 7일'과 처음·끝 날짜만(앞 0 없이)", () => {
    render(<ExchangeRateDetailView {...ready} history={hist([900, 905, 910])} />);
    expect(screen.getByText("최근 7일")).toBeTruthy();
    expect(screen.getByText("12.18")).toBeTruthy();
    expect(screen.getByText("12.20")).toBeTruthy();
    expect(screen.queryByText("12.19")).toBeNull();
  });

  test("막대 높이는 최저 20% ~ 최고 100%, 오늘(마지막)만 색이 다름", () => {
    const { toJSON } = render(<ExchangeRateDetailView {...ready} history={hist([900, 950, 1000])} />);
    const b = bars(toJSON());
    expect(b.map((x) => x.height)).toEqual(["20%", "60%", "100%"]);
    expect(b[0].backgroundColor).toBe(b[1].backgroundColor);
    expect(b[2].backgroundColor).not.toBe(b[0].backgroundColor);
  });

  test("모든 날 값이 같으면 막대가 모두 가운데 높이(60%)", () => {
    const { toJSON } = render(<ExchangeRateDetailView {...ready} history={hist([905, 905])} />);
    expect(bars(toJSON()).map((x) => x.height)).toEqual(["60%", "60%"]);
  });
});
