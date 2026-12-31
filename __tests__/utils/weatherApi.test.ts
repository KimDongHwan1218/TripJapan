// 날씨 캐시(utils/weatherApi fetchCityWeather) — 오늘 탭 칸과 날씨 상세가 같은 도시를 두 번 묻지 않게(code-review.md 오늘·내 정보 4)
import { clearWeatherCache, fetchCityWeather, WEATHER_DAILY } from "@/utils/weatherApi";

jest.mock("@/config/env", () => ({ ENV: { API_BASE_URL: "https://api.test" } }));

const ok = { current: { temperature_2m: 3, weather_code: 0 }, daily: { time: ["2026-12-25"], weather_code: [0] } };
function res(status: number, body?: unknown) {
  return Promise.resolve({ ok: status >= 200 && status < 300, status, json: async () => body } as unknown as Response);
}

const realFetch = global.fetch;
let fetchMock: jest.Mock;
beforeEach(() => {
  clearWeatherCache();
  fetchMock = jest.fn(() => res(200, ok));
  global.fetch = fetchMock as unknown as typeof fetch;
});
afterAll(() => {
  global.fetch = realFetch;
});

test("한 번 받은 도시는 10분 안엔 다시 안 물음(칸 → 상세)", async () => {
  await fetchCityWeather(35.68, 139.76);
  const again = await fetchCityWeather(35.68, 139.76);
  expect(again).toEqual(ok);
  expect(fetchMock).toHaveBeenCalledTimes(1);
  // 칸도 상세가 쓰는 일별 예보까지 같이 받음
  expect(String(fetchMock.mock.calls[0][0])).toContain(`daily=${encodeURIComponent(WEATHER_DAILY)}`);
  expect(String(fetchMock.mock.calls[0][0])).toContain("forecast_days=14");
});

test("받는 중이면 같은 요청을 같이 기다림", async () => {
  const [a, b] = await Promise.all([fetchCityWeather(34.69, 135.5), fetchCityWeather(34.69, 135.5)]);
  expect(a).toBe(b);
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

test("도시가 다르면 따로 받음", async () => {
  await fetchCityWeather(35.68, 139.76);
  await fetchCityWeather(34.69, 135.5);
  expect(fetchMock).toHaveBeenCalledTimes(2);
});

test("10분 지나면 다시 받음", async () => {
  await fetchCityWeather(35.68, 139.76);
  await fetchCityWeather(35.68, 139.76, Date.now() + 10 * 60 * 1000 + 1);
  expect(fetchMock).toHaveBeenCalledTimes(2);
});

test("실패는 캐시하지 않음 — 다시 시도하면 바로 다시 받음", async () => {
  fetchMock.mockImplementation(() => res(500, null)); // 서버·Open-Meteo 둘 다 실패
  await expect(fetchCityWeather(35.68, 139.76)).rejects.toThrow();
  fetchMock.mockImplementation(() => res(200, ok));
  await expect(fetchCityWeather(35.68, 139.76)).resolves.toEqual(ok);
});
