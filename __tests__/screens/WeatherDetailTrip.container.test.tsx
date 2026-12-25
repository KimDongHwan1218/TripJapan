// 날씨 상세 container — 여행이 있을 때(38차). 기존 WeatherDetailScreen.test.tsx는 여행 없는 사용자만 봄.
// 여행 도시가 기본 도시·칩 맨 앞, 예보 안에 든 여행이면 '내 여행 날짜' 축 + 남은 날 안내, 멀리 있는 여행이면 '오늘부터' + 2주 전 안내,
// 끝난 여행은 축·안내 없음, 다른 도시를 보면 여행 축을 안 씀, 모르는 도시 파라미터는 도쿄로. 2026-12-25 오토파일럿. 공통 목은 __tests__/jest.setup.tsx
import React from "react";
import { render, screen, fireEvent } from "@testing-library/react-native";
import WeatherDetailContainer from "@/screens/home/WeatherDetailScreen.container";

jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useNavigation: () => ({ goBack: jest.fn(), navigate: jest.fn() }),
}));
const mockTrip: { activeTrip: null | { city: string; start_date: string; end_date: string } } = { activeTrip: null };
jest.mock("@/contexts/TripContext", () => ({ useTrip: () => mockTrip }));

const json = (status: number, body: unknown) =>
  Promise.resolve({ ok: status >= 200 && status < 300, status, json: () => Promise.resolve(body) } as Response);
// 받은 예보 4일(12-24 ~ 12-27)
const ok = {
  current: { temperature_2m: 5.2, weather_code: 3 },
  daily: {
    time: ["2026-12-24", "2026-12-25", "2026-12-26", "2026-12-27"],
    temperature_2m_max: [10, 11, 12, 13],
    temperature_2m_min: [1, 2, 3, 4],
    weather_code: [0, 0, 61, 0],
    precipitation_probability_max: [0, 10, 90, 20],
  },
};
let fetchMock: jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
  mockTrip.activeTrip = null;
  fetchMock = jest.fn(() => json(200, ok));
  global.fetch = fetchMock as unknown as typeof fetch;
});

test("예보 안에 든 오사카 여행: 기본 도시가 오사카, '내 여행 날짜' 축에 여행 날만, 예보 없는 날 수 안내", async () => {
  mockTrip.activeTrip = { city: "Osaka", start_date: "2026-12-25T00:00:00", end_date: "2026-12-28T00:00:00" };
  render(<WeatherDetailContainer />);
  expect(screen.getByText("오사카 날씨")).toBeTruthy();
  expect(await screen.findByText("내 여행 날짜")).toBeTruthy();
  expect(String(fetchMock.mock.calls[0][0])).toMatch(/lat=34\./);
  // 기간은 여행 전체(받은 예보 범위가 아니라)
  expect(screen.getByText("12.25 – 12.28")).toBeTruthy();
  // 여행 전날(12-24)은 목록에서 빠짐, 여행 날 3일은 있음
  expect(screen.queryByText("12.24")).toBeNull();
  expect(screen.getByText("12.25")).toBeTruthy();
  expect(screen.getByText("12.27")).toBeTruthy();
  // 12-28은 예보 밖 → 1일 안내
  expect(screen.getByText("남은 1일은 아직 예보가 없어요.")).toBeTruthy();
  expect(screen.queryByText("오늘부터")).toBeNull();
});

test("아직 먼 여행: 목록은 '오늘부터', 여행 날짜 예보는 2주 전부터라는 안내", async () => {
  mockTrip.activeTrip = { city: "Osaka", start_date: "2027-01-20", end_date: "2027-01-22" };
  render(<WeatherDetailContainer />);
  expect(await screen.findByText("오늘부터")).toBeTruthy();
  expect(screen.getByText("여행 날짜(1.20 – 1.22) 예보는 2주 전부터 나와요.")).toBeTruthy();
  expect(screen.getByText("12.24")).toBeTruthy();
  expect(screen.queryByText("내 여행 날짜")).toBeNull();
});

test("이미 끝난 여행은 여행 축도 안내도 없이 '오늘부터'", async () => {
  mockTrip.activeTrip = { city: "Osaka", start_date: "2026-12-01", end_date: "2026-12-03" };
  render(<WeatherDetailContainer />);
  expect(await screen.findByText("오늘부터")).toBeTruthy();
  expect(screen.queryByText(/예보는 2주 전부터/)).toBeNull();
  expect(screen.queryByText(/아직 예보가 없어요/)).toBeNull();
});

test("파라미터로 다른 도시(도쿄)를 열면 여행 축을 안 쓰고, 여행 도시 칩을 누르면 여행 축으로", async () => {
  mockTrip.activeTrip = { city: "Osaka", start_date: "2026-12-25", end_date: "2026-12-26" };
  render(<WeatherDetailContainer route={{ params: { city: "도쿄" } }} />);
  expect(await screen.findByText("오늘부터")).toBeTruthy();
  expect(screen.getByText("도쿄 날씨")).toBeTruthy();
  expect(screen.queryByText(/예보는 2주 전부터/)).toBeNull();

  fireEvent.press(screen.getByText("오사카"));
  expect(await screen.findByText("내 여행 날짜")).toBeTruthy();
  expect(screen.getByText("오사카 날씨")).toBeTruthy();
  // 여행 날이 모두 예보 안 → 남은 날 안내 없음
  expect(screen.queryByText(/아직 예보가 없어요/)).toBeNull();
  expect(fetchMock).toHaveBeenCalledTimes(2);
});

test("CITY_META에 없는 도시 파라미터는 도쿄로(좌표표 밖이면 도쿄로 떨어지되 제목도 도쿄)", async () => {
  render(<WeatherDetailContainer route={{ params: { city: "서울" } }} />);
  expect(screen.getByText("도쿄 날씨")).toBeTruthy();
  expect(await screen.findByText("5°")).toBeTruthy();
  expect(String(fetchMock.mock.calls[0][0])).toMatch(/lat=35\./);
});
