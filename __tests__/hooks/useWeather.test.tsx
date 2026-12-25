// 홈 날씨 훅(screens/home/hooks/useWeather) — fetchWeather 목으로: 성공 값, 실패면 failed, 도시 좌표는 CITY_META,
// 도시가 바뀌면 옛 값을 지움, refreshIfStale은 실패했을 때만(또는 30분 뒤) 다시 받음. 2026-12-25 오토파일럿(tests-screens-58)
import { renderHook, waitFor, act } from "@testing-library/react-native";
import { useWeather } from "@/screens/home/hooks/useWeather";
import { fetchWeather } from "@/utils/weatherApi";
import { CITY_META } from "@/constants/cities";

jest.mock("@/utils/weatherApi", () => ({ fetchWeather: jest.fn() }));
const mockFetch = fetchWeather as jest.Mock;
const data = (t: number, c = 0) => ({ current: { temperature_2m: t, weather_code: c } });

beforeEach(() => {
  mockFetch.mockReset();
  jest.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

test("받으면 기온·날씨 코드, 도시 좌표는 CITY_META에서", async () => {
  mockFetch.mockResolvedValue(data(8.5, 3));
  const { result } = renderHook(() => useWeather("Osaka"));
  await waitFor(() => expect(result.current.temperature).toBe(8.5));
  expect(result.current.weatherCode).toBe(3);
  expect(result.current.failed).toBe(false);
  expect(mockFetch.mock.calls[0][0]).toMatchObject({ lat: CITY_META.Osaka.center.lat, lon: CITY_META.Osaka.center.lng });
});

test("모르는 도시는 도쿄 좌표로", async () => {
  mockFetch.mockResolvedValue(data(1));
  renderHook(() => useWeather("Atlantis"));
  await waitFor(() => expect(mockFetch).toHaveBeenCalled());
  expect(mockFetch.mock.calls[0][0]).toMatchObject({ lat: CITY_META.Tokyo.center.lat });
});

test("실패하면 failed, 값은 비어 있음", async () => {
  mockFetch.mockRejectedValue(new Error("HTTP 500"));
  const { result } = renderHook(() => useWeather("Tokyo"));
  await waitFor(() => expect(result.current.failed).toBe(true));
  expect(result.current.temperature).toBeNull();
});

test("실패 뒤 refreshIfStale → 다시 받아 성공하면 failed가 풀림", async () => {
  mockFetch.mockRejectedValueOnce(new Error("HTTP 500")).mockResolvedValueOnce(data(15));
  const { result } = renderHook(() => useWeather("Tokyo"));
  await waitFor(() => expect(result.current.failed).toBe(true));
  act(() => result.current.refreshIfStale());
  await waitFor(() => expect(result.current.temperature).toBe(15));
  expect(result.current.failed).toBe(false);
  expect(mockFetch).toHaveBeenCalledTimes(2);
});

test("성공 직후 refreshIfStale은 다시 요청하지 않음", async () => {
  mockFetch.mockResolvedValue(data(10));
  const { result } = renderHook(() => useWeather("Tokyo"));
  await waitFor(() => expect(result.current.temperature).toBe(10));
  act(() => result.current.refreshIfStale());
  expect(mockFetch).toHaveBeenCalledTimes(1);
});

test("도시가 바뀌면 새 응답 전까지 옛 기온을 지움", async () => {
  mockFetch.mockResolvedValueOnce(data(10)).mockReturnValueOnce(new Promise(() => {}));
  const { result, rerender } = renderHook(({ c }: { c: string }) => useWeather(c), { initialProps: { c: "Tokyo" } });
  await waitFor(() => expect(result.current.temperature).toBe(10));
  rerender({ c: "Osaka" });
  expect(result.current.temperature).toBeNull();
  expect(result.current.weatherCode).toBeNull();
});
