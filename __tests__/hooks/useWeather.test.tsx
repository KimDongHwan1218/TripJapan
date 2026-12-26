// 홈 날씨 훅(useWeather) — skip인 동안(저장해 둔 여행을 읽는 중)은 /weather를 보내지 않고, 풀리면 그 도시로 한 번만 보냄.
// 예전엔 첫 렌더에 도쿄로 보냈다가 저장본의 도시로 다시 보내 잠든 서버에 첫 요청이 2배였음(code-review 12-26 홈 1번)
import { act, renderHook, waitFor } from "@testing-library/react-native";
import { useWeather } from "@/screens/home/hooks/useWeather";
import { CITY_META } from "@/constants/cities";

const mockFetchWeather = jest.fn();
jest.mock("@/utils/weatherApi", () => ({ fetchWeather: (...a: unknown[]) => mockFetchWeather(...a) }));

beforeEach(() => {
  mockFetchWeather.mockReset();
  mockFetchWeather.mockResolvedValue({ current: { temperature_2m: 20, weather_code: 1 } });
});

test("skip 동안은 요청하지 않고, 풀리면 그 도시 좌표로 한 번", async () => {
  const { result, rerender } = renderHook((props: { city: string; skip: boolean }) => useWeather(props.city, { skip: props.skip }), {
    initialProps: { city: "Tokyo", skip: true },
  });
  act(() => result.current.refreshIfStale()); // 포커스 새로고침도 skip 동안엔 요청 안 함
  expect(mockFetchWeather).not.toHaveBeenCalled();

  rerender({ city: "Osaka", skip: false });
  await waitFor(() => expect(result.current.temperature).toBe(20));
  expect(mockFetchWeather).toHaveBeenCalledTimes(1);
  expect(mockFetchWeather.mock.calls[0][0]).toMatchObject({ lat: CITY_META.Osaka.center.lat, lon: CITY_META.Osaka.center.lng });
});

test("skip 없이 쓰면 바로 요청(일정 탭 등 기존 호출 그대로)", async () => {
  const { result } = renderHook(() => useWeather("Tokyo"));
  await waitFor(() => expect(result.current.temperature).toBe(20));
  expect(mockFetchWeather).toHaveBeenCalledTimes(1);
});
