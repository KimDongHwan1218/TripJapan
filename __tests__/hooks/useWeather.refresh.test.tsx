// 홈 날씨 칸 훅 — 도시 좌표는 CITY_META에서(없는 도시는 도쿄), 실패 표시, 도시 바뀌면 옛 값 지우기, refreshIfStale
// 테스트 23차: 테스트가 없던 곳
import { renderHook, waitFor, act } from "@testing-library/react-native";
import { CITY_META } from "@/constants/cities";
import { useWeather } from "@/screens/home/hooks/useWeather";

jest.mock("@/utils/weatherApi", () => ({ fetchWeather: jest.fn() }));
const { fetchWeather } = jest.requireMock("@/utils/weatherApi") as { fetchWeather: jest.Mock };

const data = (t: number, code = 1) => ({ current: { temperature_2m: t, weather_code: code } });

beforeEach(() => {
  fetchWeather.mockReset();
  jest.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

it("도시 좌표로 받아 기온·날씨 코드를 돌려준다", async () => {
  fetchWeather.mockResolvedValue(data(12.5, 3));
  const { result } = renderHook(() => useWeather("Osaka"));
  await waitFor(() => expect(result.current.temperature).toBe(12.5));
  expect(result.current.weatherCode).toBe(3);
  expect(result.current.failed).toBe(false);
  expect(fetchWeather).toHaveBeenCalledWith(
    expect.objectContaining({ lat: CITY_META.Osaka.center.lat, lon: CITY_META.Osaka.center.lng }),
  );
});

it("CITY_META에 없는 도시는 도쿄 좌표로", async () => {
  fetchWeather.mockResolvedValue(data(5));
  renderHook(() => useWeather("Nowhere"));
  await waitFor(() => expect(fetchWeather).toHaveBeenCalled());
  expect(fetchWeather.mock.calls[0][0]).toMatchObject({ lat: CITY_META.Tokyo.center.lat, lon: CITY_META.Tokyo.center.lng });
});

it("실패하면 failed, refreshIfStale로 바로 다시 받고 성공하면 failed가 풀린다", async () => {
  fetchWeather.mockRejectedValueOnce(new Error("502"));
  const { result } = renderHook(() => useWeather("Tokyo"));
  await waitFor(() => expect(result.current.failed).toBe(true));
  expect(result.current.temperature).toBeNull();
  fetchWeather.mockResolvedValueOnce(data(8));
  act(() => result.current.refreshIfStale());
  await waitFor(() => expect(result.current.temperature).toBe(8));
  expect(result.current.failed).toBe(false);
  expect(fetchWeather).toHaveBeenCalledTimes(2);
});

it("성공한 뒤 30분이 안 됐으면 refreshIfStale이 다시 받지 않는다", async () => {
  fetchWeather.mockResolvedValue(data(10));
  const { result } = renderHook(() => useWeather("Tokyo"));
  await waitFor(() => expect(result.current.temperature).toBe(10));
  act(() => result.current.refreshIfStale());
  expect(fetchWeather).toHaveBeenCalledTimes(1);
});

it("30분이 지나면 refreshIfStale이 다시 받는다", async () => {
  const t0 = Date.now();
  const now = jest.spyOn(Date, "now").mockReturnValue(t0);
  fetchWeather.mockResolvedValue(data(10));
  const { result } = renderHook(() => useWeather("Tokyo"));
  await waitFor(() => expect(result.current.temperature).toBe(10));
  now.mockReturnValue(t0 + 30 * 60 * 1000);
  act(() => result.current.refreshIfStale());
  await waitFor(() => expect(fetchWeather).toHaveBeenCalledTimes(2));
});

it("도시가 바뀌면 새 응답 전까지 옛 도시 기온을 지운다", async () => {
  fetchWeather.mockResolvedValueOnce(data(10));
  const { result, rerender } = renderHook(({ c }: { c: string }) => useWeather(c), { initialProps: { c: "Tokyo" } });
  await waitFor(() => expect(result.current.temperature).toBe(10));
  fetchWeather.mockReturnValueOnce(new Promise(() => {})); // 오사카 응답은 오지 않음
  rerender({ c: "Osaka" });
  expect(result.current.temperature).toBeNull();
  expect(result.current.weatherCode).toBeNull();
});

it("도시를 빨리 바꾸면 늦게 온 옛 도시 응답은 버린다", async () => {
  let resolveTokyo: (v: unknown) => void = () => {};
  fetchWeather.mockReturnValueOnce(new Promise((r) => (resolveTokyo = r)));
  fetchWeather.mockResolvedValueOnce(data(20));
  const { result, rerender } = renderHook(({ c }: { c: string }) => useWeather(c), { initialProps: { c: "Tokyo" } });
  rerender({ c: "Osaka" });
  await waitFor(() => expect(result.current.temperature).toBe(20));
  await act(async () => resolveTokyo(data(-3)));
  expect(result.current.temperature).toBe(20);
});
