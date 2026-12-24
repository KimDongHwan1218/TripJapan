// utils/weatherApi — 서버(/weather) 먼저, 실패하면 Open-Meteo 직접. 테스트 25차
import { fetchWeather } from "@/utils/weatherApi";

const okJson = (body: unknown) => ({ ok: true, status: 200, json: async () => body });

describe("fetchWeather", () => {
  const realFetch = global.fetch;
  let fetchMock: jest.Mock;

  beforeEach(() => {
    fetchMock = jest.fn();
    global.fetch = fetchMock as unknown as typeof fetch;
  });
  afterEach(() => {
    global.fetch = realFetch;
  });

  it("서버가 되면 서버 응답을 그대로, 주소엔 lat/lon과 선택 값", async () => {
    fetchMock.mockResolvedValueOnce(okJson({ from: "server" }));
    const r = await fetchWeather({ lat: 35.68, lon: 139.76, current: "temperature_2m", daily: "weather_code", forecastDays: 3 });
    expect(r).toEqual({ from: "server" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const url = new URL(fetchMock.mock.calls[0][0]);
    expect(url.origin + url.pathname).toBe("https://api.test/weather");
    expect(url.searchParams.get("lat")).toBe("35.68");
    expect(url.searchParams.get("lon")).toBe("139.76");
    expect(url.searchParams.get("current")).toBe("temperature_2m");
    expect(url.searchParams.get("daily")).toBe("weather_code");
    expect(url.searchParams.get("forecast_days")).toBe("3");
  });

  it("선택 값을 안 주면 주소에 넣지 않음", async () => {
    fetchMock.mockResolvedValueOnce(okJson({}));
    await fetchWeather({ lat: 1, lon: 2 });
    const url = new URL(fetchMock.mock.calls[0][0]);
    expect([...url.searchParams.keys()].sort()).toEqual(["lat", "lon"]);
  });

  it("요청마다 AbortSignal을 붙임(시간 제한)", async () => {
    fetchMock.mockResolvedValueOnce(okJson({}));
    await fetchWeather({ lat: 1, lon: 2 });
    expect(fetchMock.mock.calls[0][1].signal).toBeDefined();
  });

  it("서버가 HTTP 오류면 Open-Meteo로 한 번 더(latitude/longitude·Asia/Tokyo)", async () => {
    fetchMock
      .mockResolvedValueOnce({ ok: false, status: 503, json: async () => ({}) })
      .mockResolvedValueOnce(okJson({ from: "meteo" }));
    const r = await fetchWeather({ lat: 34.7, lon: 135.5, daily: "temperature_2m_max", forecastDays: 7 });
    expect(r).toEqual({ from: "meteo" });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const url = new URL(fetchMock.mock.calls[1][0]);
    expect(url.origin + url.pathname).toBe("https://api.open-meteo.com/v1/forecast");
    expect(url.searchParams.get("latitude")).toBe("34.7");
    expect(url.searchParams.get("longitude")).toBe("135.5");
    expect(url.searchParams.get("timezone")).toBe("Asia/Tokyo");
    expect(url.searchParams.get("daily")).toBe("temperature_2m_max");
    expect(url.searchParams.get("forecast_days")).toBe("7");
    expect(url.searchParams.has("current")).toBe(false);
  });

  it("서버 연결이 끊겨도(throw) 직접 호출로 넘어감", async () => {
    fetchMock.mockRejectedValueOnce(new Error("network")).mockResolvedValueOnce(okJson({ ok: 1 }));
    await expect(fetchWeather({ lat: 1, lon: 2, current: "x" })).resolves.toEqual({ ok: 1 });
    expect(new URL(fetchMock.mock.calls[1][0]).searchParams.get("current")).toBe("x");
  });

  it("둘 다 실패하면 직접 호출 쪽 오류가 밖으로", async () => {
    fetchMock
      .mockResolvedValueOnce({ ok: false, status: 500, json: async () => ({}) })
      .mockResolvedValueOnce({ ok: false, status: 429, json: async () => ({}) });
    await expect(fetchWeather({ lat: 1, lon: 2 })).rejects.toThrow("HTTP 429");
  });

  it("서버가 40초 안에 답이 없으면 끊고 직접 호출로", async () => {
    jest.useFakeTimers();
    try {
      fetchMock
        .mockImplementationOnce(
          (_url: string, init: { signal: AbortSignal }) =>
            new Promise((_res, rej) => init.signal.addEventListener("abort", () => rej(new Error("aborted")))),
        )
        .mockResolvedValueOnce(okJson({ late: true }));
      const p = fetchWeather({ lat: 1, lon: 2 });
      jest.advanceTimersByTime(39999);
      expect(fetchMock).toHaveBeenCalledTimes(1);
      jest.advanceTimersByTime(1);
      await expect(p).resolves.toEqual({ late: true });
      expect(fetchMock).toHaveBeenCalledTimes(2);
    } finally {
      jest.useRealTimers();
    }
  });
});
