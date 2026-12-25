// 날씨 요청(utils/weatherApi) — 우리 서버 /weather 먼저, 실패(500·네트워크)하면 Open-Meteo 직접 한 번 더.
// 둘 다 실패하면 던짐(홈 날씨 칸이 '불러오지 못했어요'를 보이게). 2026-12-25 오토파일럿(tests-screens-58)
import { fetchWeather } from "@/utils/weatherApi";

const ok = (body: unknown) => ({ ok: true, status: 200, json: async () => body });
const fail = (status: number) => ({ ok: false, status, json: async () => ({}) });

let fetchMock: jest.Mock;
beforeEach(() => {
  fetchMock = jest.fn();
  (globalThis as any).fetch = fetchMock;
});

test("서버가 답하면 서버 값만 쓰고 Open-Meteo는 부르지 않음", async () => {
  fetchMock.mockResolvedValueOnce(ok({ current: { temperature_2m: 12 } }));
  const data = await fetchWeather({ lat: 35.6, lon: 139.7, current: "temperature_2m" });
  expect(data.current.temperature_2m).toBe(12);
  expect(fetchMock).toHaveBeenCalledTimes(1);
  const url = fetchMock.mock.calls[0][0] as string;
  expect(url.startsWith("https://api.test/weather?")).toBe(true);
  expect(url).toContain("lat=35.6");
  expect(url).toContain("current=temperature_2m");
});

test("서버 500이면 Open-Meteo로 다시 — 도쿄 시간대·같은 항목", async () => {
  fetchMock.mockResolvedValueOnce(fail(500)).mockResolvedValueOnce(ok({ daily: { x: 1 } }));
  const data = await fetchWeather({ lat: 34.7, lon: 135.5, daily: "weather_code", forecastDays: 7 });
  expect(data.daily.x).toBe(1);
  const url = fetchMock.mock.calls[1][0] as string;
  expect(url.startsWith("https://api.open-meteo.com/v1/forecast?")).toBe(true);
  expect(url).toContain("latitude=34.7");
  expect(url).toContain("timezone=Asia%2FTokyo");
  expect(url).toContain("daily=weather_code");
  expect(url).toContain("forecast_days=7");
});

test("서버 네트워크 오류여도 Open-Meteo로 다시", async () => {
  fetchMock.mockRejectedValueOnce(new Error("Network request failed")).mockResolvedValueOnce(ok({ ok: 1 }));
  await expect(fetchWeather({ lat: 1, lon: 2 })).resolves.toEqual({ ok: 1 });
  expect(fetchMock).toHaveBeenCalledTimes(2);
});

test("둘 다 실패하면 HTTP 상태를 담아 던짐", async () => {
  fetchMock.mockResolvedValueOnce(fail(500)).mockResolvedValueOnce(fail(503));
  await expect(fetchWeather({ lat: 1, lon: 2 })).rejects.toThrow("HTTP 503");
});

test("요청마다 시간 제한 signal을 붙임(안드로이드 fetch 무한 대기 방지)", async () => {
  fetchMock.mockResolvedValueOnce(ok({}));
  await fetchWeather({ lat: 1, lon: 2 });
  expect(fetchMock.mock.calls[0][1].signal).toBeDefined();
});

test("주지 않은 항목은 주소에 넣지 않음", async () => {
  fetchMock.mockResolvedValueOnce(ok({}));
  await fetchWeather({ lat: 1, lon: 2 });
  const url = fetchMock.mock.calls[0][0] as string;
  expect(url).not.toContain("current=");
  expect(url).not.toContain("daily=");
  expect(url).not.toContain("forecast_days=");
});
