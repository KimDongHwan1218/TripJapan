// 환율 상세 — view(로딩·실패·다시 시도·7일 막대 숨김·결과 없음)와 container(fetch 목: Frankfurter가 500·빈 응답이면 실패 화면,
// 다시 시도하면 다시 받아 계산기·오늘 환율을 그림, 바꾸기). 2026-12-24 오토파일럿. 공통 목은 __tests__/jest.setup.tsx
// 주의: useExchangeRate는 성공한 결과를 모듈에 1시간 캐시함 → container 실패 테스트를 성공 테스트보다 먼저 둠.
import React from "react";
import { render, screen, fireEvent } from "@testing-library/react-native";
import ExchangeRateDetailView from "@/screens/home/ExchangeRateDetailScreen.view";
import ExchangeRateDetailContainer from "@/screens/home/ExchangeRateDetailScreen.container";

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

describe("ExchangeRateDetailView", () => {
  test("환율이 아직 없으면 로딩 표시만, 실패 문구 없음", () => {
    render(<ExchangeRateDetailView {...viewBase} />);
    expect(screen.getByLabelText("불러오는 중")).toBeTruthy();
    expect(screen.queryByText("환율을 불러오지 못했어요.")).toBeNull();
  });

  test("실패면 안내 + 눌러서 다시 시도가 onRetry", () => {
    render(<ExchangeRateDetailView {...viewBase} failed />);
    expect(screen.getByText("환율을 불러오지 못했어요.")).toBeTruthy();
    fireEvent.press(screen.getByLabelText("환율 다시 불러오기"));
    expect(viewBase.onRetry).toHaveBeenCalledTimes(1);
  });

  test("받았으면 계산 결과·100엔 기준, 기록이 하루뿐이면 7일 막대 숨김", () => {
    render(<ExchangeRateDetailView {...viewBase} rate={905.4} diff={0.01} result={27162} history={[{ date: "2026-12-24", rate: 905.4 }]} />);
    expect(screen.getByText("27,162")).toBeTruthy();
    expect(screen.getByText("100엔 = 905원")).toBeTruthy();
    expect(screen.getByText("전날과 같아요")).toBeTruthy();
    expect(screen.queryByText("최근 7일")).toBeNull();
  });

  test("1 미만 결과는 0 대신 소수 둘째 자리, 칩·바꾸기 버튼이 콜백을 부름", () => {
    render(<ExchangeRateDetailView {...viewBase} rate={900} fromUnit="원" toUnit="엔" amount={5} result={0.56} />);
    expect(screen.getByText("0.56")).toBeTruthy();
    fireEvent.press(screen.getByText("1,000"));
    expect(viewBase.onPreset).toHaveBeenCalledWith(1000);
    fireEvent.press(screen.getByLabelText("엔·원 바꾸기"));
    expect(viewBase.onSwap).toHaveBeenCalledTimes(1);
  });
});

describe("ExchangeRateDetailContainer (fetch 목)", () => {
  const json = (status: number, body: unknown) =>
    Promise.resolve({ ok: status >= 200 && status < 300, status, json: () => Promise.resolve(body) } as Response);
  const ok = { rates: { "2026-12-23": { KRW: 8.9 }, "2026-12-24": { KRW: 9.0 } } };
  let fetchMock: jest.Mock;
  beforeEach(() => {
    fetchMock = jest.fn();
    global.fetch = fetchMock as unknown as typeof fetch;
    // 실패는 훅이 console.error로 남김 — 테스트 출력만 조용히
    jest.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => jest.restoreAllMocks());

  test("500이면 실패 화면(계산기 안 보임)", async () => {
    fetchMock.mockImplementation(() => json(500, null));
    render(<ExchangeRateDetailContainer />);
    expect(screen.getByLabelText("불러오는 중")).toBeTruthy();
    expect(await screen.findByText("환율을 불러오지 못했어요.")).toBeTruthy();
    expect(String(fetchMock.mock.calls[0][0])).toContain("api.frankfurter.app");
    expect(screen.queryByLabelText("엔 금액")).toBeNull();
  });

  test("200인데 환율이 0일치면 실패, 다시 시도하면 다시 받아 3,000엔 → 27,000원", async () => {
    fetchMock.mockImplementation(() => json(200, { rates: {} }));
    render(<ExchangeRateDetailContainer />);
    expect(await screen.findByText("환율을 불러오지 못했어요.")).toBeTruthy();

    fetchMock.mockImplementation(() => json(200, ok));
    fireEvent.press(screen.getByLabelText("환율 다시 불러오기"));
    expect(await screen.findByText("100엔 = 900원")).toBeTruthy();
    expect(screen.getByText("27,000")).toBeTruthy();
    expect(screen.getByText("전날보다 10.0원 ↑")).toBeTruthy();
    expect(screen.getByText("최근 7일")).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  test("(캐시된 환율로) 바꾸기를 누르면 결과가 새 입력이 되고 원 → 엔", async () => {
    render(<ExchangeRateDetailContainer />);
    // 앞 테스트에서 받은 환율이 모듈 캐시에 있어 바로 그림 — 다시 요청하지 않음
    expect(screen.getByText("27,000")).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
    fireEvent.press(screen.getByLabelText("엔·원 바꾸기"));
    expect(screen.getByLabelText("원 금액").props.value).toBe("27,000");
    expect(screen.getByText("3,000")).toBeTruthy();
    fireEvent.changeText(screen.getByLabelText("원 금액"), "9");
    expect(screen.getByText("1")).toBeTruthy();
  });
});

describe("ExchangeRateDetailContainer (1시간 지난 캐시)", () => {
  // 위 describe에서 받은 환율(100엔 = 900원)이 모듈 캐시에 남아 있음 — 이 describe는 파일 맨 끝에 둔다
  afterEach(() => jest.restoreAllMocks());

  test("캐시가 오래됐고 새로 받기가 실패해도 옛 환율로 계산기를 보여 줌(실패 화면 아님)", async () => {
    const now = Date.now();
    jest.spyOn(Date, "now").mockReturnValue(now + 2 * 60 * 60 * 1000);
    jest.spyOn(console, "error").mockImplementation(() => {});
    const fetchMock = jest.fn(() => Promise.resolve({ ok: false, status: 500, json: () => Promise.resolve(null) } as Response));
    global.fetch = fetchMock as unknown as typeof fetch;
    render(<ExchangeRateDetailContainer />);
    // 처음부터 옛 값으로 그림(스피너 아님), 새로 받기는 시도함
    expect(screen.getByText("100엔 = 900원")).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await new Promise((r) => setTimeout(r, 0));
    expect(screen.queryByText("환율을 불러오지 못했어요.")).toBeNull();
    expect(screen.getByLabelText("엔 금액")).toBeTruthy();
  });
});
