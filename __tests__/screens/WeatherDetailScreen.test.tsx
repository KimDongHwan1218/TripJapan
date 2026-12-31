// 날씨 상세 — view(로딩·실패·다시 시도·지금 기온 없음)와 container(fetch 목: 서버 /weather가 401·500이면 Open-Meteo로 한 번 더,
// 둘 다 실패면 실패 화면 → 다시 시도하면 다시 받아 그림, 0일 응답도 실패로). 2026-12-24 오토파일럿. 공통 목은 __tests__/jest.setup.tsx
import React from "react";
import { render, screen, fireEvent } from "@testing-library/react-native";
import WeatherDetailView from "@/screens/home/WeatherDetailScreen.view";
import WeatherDetailContainer from "@/screens/home/WeatherDetailScreen.container";
import type { DayWeather } from "@/domain/weather";
import { clearWeatherCache } from "@/utils/weatherApi";

// SubTop의 뒤로 버튼이 useNavigation을 씀
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useNavigation: () => ({ goBack: jest.fn(), navigate: jest.fn() }),
}));
// 여행 없는 사용자 — 목록은 '오늘부터'
jest.mock("@/contexts/TripContext", () => ({ useTrip: () => ({ activeTrip: null }) }));

const day = (date: string, extra: Partial<DayWeather> = {}): DayWeather => ({ date, maxTemp: 12, minTemp: 3, code: 0, rainProb: 10, ...extra });

const viewBase = {
  city: "도쿄",
  loading: false,
  failed: false,
  onRetry: jest.fn(),
  range: null,
  onTrip: false,
  missing: 0,
  rows: [] as DayWeather[],
  todayStr: "2026-12-24",
  now: null,
  today: null,
  cities: ["도쿄", "오사카"],
  onSelectCity: jest.fn(),
};

beforeEach(() => jest.clearAllMocks());

describe("WeatherDetailView", () => {
  test("받는 중이면 로딩 표시만, 실패 문구 없음 — 다른 도시 칩은 그대로", () => {
    render(<WeatherDetailView {...viewBase} loading />);
    expect(screen.getByLabelText("불러오는 중")).toBeTruthy();
    expect(screen.queryByText("날씨를 불러오지 못했어요.")).toBeNull();
    expect(screen.getByText("오사카")).toBeTruthy();
  });

  test("실패면 안내 + 눌러서 다시 시도가 onRetry", () => {
    render(<WeatherDetailView {...viewBase} failed />);
    expect(screen.getByText("날씨를 불러오지 못했어요.")).toBeTruthy();
    fireEvent.press(screen.getByLabelText("날씨 다시 불러오기"));
    expect(viewBase.onRetry).toHaveBeenCalledTimes(1);
  });

  test("받았으면 날짜 줄·'오늘'·지금 기온, 도시 칩을 누르면 onSelectCity", () => {
    const rows = [day("2026-12-24"), day("2026-12-25", { rainProb: null })];
    render(<WeatherDetailView {...viewBase} rows={rows} today={rows[0]} now={{ temp: 8, code: 0 }} />);
    expect(screen.getByText("12.24 – 12.25")).toBeTruthy();
    expect(screen.getByText("오늘부터")).toBeTruthy();
    expect(screen.getByText("오늘")).toBeTruthy();
    expect(screen.getByText("8°")).toBeTruthy();
    // 강수 확률이 없는 날은 지어내지 않고 비움
    expect(screen.getAllByText(/^강수 /)).toHaveLength(1);
    fireEvent.press(screen.getByText("오사카"));
    expect(viewBase.onSelectCity).toHaveBeenCalledWith("오사카");
  });

  test("서버가 지금 기온(current)을 안 주면 큰 숫자 없이 오늘 최저·최고만", () => {
    const rows = [day("2026-12-24")];
    render(<WeatherDetailView {...viewBase} rows={rows} today={rows[0]} now={null} />);
    // 줄의 최저·최고(3°·12°)와 겹치지 않게 지금 기온 자리 숫자(8°)가 없는지만
    expect(screen.queryByText("8°")).toBeNull();
    expect(screen.getByText(/최저 .* 최고 /)).toBeTruthy();
  });
});

describe("WeatherDetailContainer (fetch 목)", () => {
  const json = (status: number, body: unknown) =>
    Promise.resolve({ ok: status >= 200 && status < 300, status, json: () => Promise.resolve(body) } as Response);
  const ok = {
    current: { temperature_2m: 7.6, weather_code: 0 },
    daily: {
      time: ["2026-12-24", "2026-12-25"],
      temperature_2m_max: [11.2, 9.8],
      temperature_2m_min: [2.1, 1.4],
      weather_code: [0, 61],
      precipitation_probability_max: [0, 80],
    },
  };
  let fetchMock: jest.Mock;
  beforeEach(() => {
    clearWeatherCache(); // 날씨는 모듈 캐시(10분)라 테스트끼리 섞이지 않게
    fetchMock = jest.fn();
    global.fetch = fetchMock as unknown as typeof fetch;
  });

  test("서버 500·Open-Meteo 500이면 실패 화면, 다시 시도하면 다시 받아 그림", async () => {
    fetchMock.mockImplementation(() => json(500, null));
    render(<WeatherDetailContainer route={{ params: { city: "오사카" } }} />);
    expect(screen.getByText("오사카 날씨")).toBeTruthy();
    expect(await screen.findByText("날씨를 불러오지 못했어요.")).toBeTruthy();
    // 서버 한 번 + 직접 호출 한 번, 오사카 좌표로
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(String(fetchMock.mock.calls[0][0])).toMatch(/^https:\/\/api\.test\/weather\?lat=34\./);
    expect(String(fetchMock.mock.calls[1][0])).toContain("api.open-meteo.com");

    fetchMock.mockImplementation(() => json(200, ok));
    fireEvent.press(screen.getByLabelText("날씨 다시 불러오기"));
    expect(await screen.findByText("8°")).toBeTruthy();
    expect(screen.getByText("강수 80%")).toBeTruthy();
    expect(screen.queryByText("날씨를 불러오지 못했어요.")).toBeNull();
  });

  test("서버가 401이어도 Open-Meteo가 되면 그대로 보여 줌", async () => {
    fetchMock.mockImplementation((url: string) => (url.includes("api.test") ? json(401, { error: "unauthorized" }) : json(200, ok)));
    render(<WeatherDetailContainer />);
    expect(await screen.findByText("8°")).toBeTruthy();
    expect(screen.getByText("도쿄 날씨")).toBeTruthy();
  });

  test("200인데 날짜가 0개면 빈 목록 대신 실패 화면(다시 시도 가능)", async () => {
    fetchMock.mockImplementation(() => json(200, { daily: { time: [], weather_code: [] } }));
    render(<WeatherDetailContainer />);
    expect(await screen.findByText("날씨를 불러오지 못했어요.")).toBeTruthy();
  });

  test("다른 도시 칩을 누르면 그 도시로 다시 받음", async () => {
    fetchMock.mockImplementation(() => json(200, ok));
    render(<WeatherDetailContainer />);
    expect(await screen.findByText("8°")).toBeTruthy();
    fireEvent.press(screen.getByText("오사카"));
    expect(await screen.findByText("오사카 날씨")).toBeTruthy();
    expect(await screen.findByText("8°")).toBeTruthy();
    expect(String(fetchMock.mock.calls[fetchMock.mock.calls.length - 1][0])).toMatch(/lat=34\./);
  });
});
