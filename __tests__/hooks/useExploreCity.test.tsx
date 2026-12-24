// 둘러보기 지역(hooks/useExploreCity) — 모듈 하나에 둔 상태라 테스트마다 모듈을 새로 불러옴.
// 순서: 이번에 고른 도시 > 여행 도시 > 지난번 저장 > 도쿄. 저장(AsyncStorage)은 넘기기가 멈춘 뒤 한 번만(300ms).
// 저장값·여행 도시가 CITY_META에 없는 값이면 건너뜀, 저장소 읽기 실패해도 도쿄로.
// 2026-12-24 오토파일럿(tests-screens-22). 공통 목은 __tests__/jest.setup.tsx
// (isolateModules로 훅만 따로 부르면 React가 두 벌이 됨 → useRecentPlaces 테스트처럼 resetModules 후 RNTL pure까지 새로)
type RNTL = typeof import("@testing-library/react-native/pure");
let renderHook: RNTL["renderHook"];
let act: RNTL["act"];
let waitFor: RNTL["waitFor"];
let cleanup: RNTL["cleanup"];
let AsyncStorage: typeof import("@react-native-async-storage/async-storage").default;
afterEach(() => cleanup());

let mockTrip: { city?: unknown } | null = null;
jest.mock("@/contexts/TripContext", () => ({ useTrip: () => ({ activeTrip: mockTrip }) }));

type Mod = typeof import("@/hooks/useExploreCity");
let mod: Mod;

beforeEach(async () => {
  jest.useRealTimers();
  mockTrip = null;
  jest.resetModules();
  ({ renderHook, act, waitFor, cleanup } = require("@testing-library/react-native/pure"));
  const as = require("@react-native-async-storage/async-storage");
  AsyncStorage = as.default ?? as;
  await AsyncStorage.clear();
  jest.clearAllMocks();
  mod = require("@/hooks/useExploreCity");
});

it("여행도 저장값도 없으면 도쿄, tripCity는 null", async () => {
  const { result } = renderHook(() => mod.useExploreCity());
  await act(async () => {});
  expect(result.current.city).toBe("Tokyo");
  expect(result.current.tripCity).toBeNull();
});

it("지난번 저장한 도시가 있으면 읽어 와서 그 도시로 바뀜", async () => {
  await AsyncStorage.setItem("exploreCity:v1", "Osaka");
  const { result } = renderHook(() => mod.useExploreCity());
  await waitFor(() => expect(result.current.city).toBe("Osaka"));
});

it("저장값이 표에 없는 값이면 무시하고 도쿄", async () => {
  await AsyncStorage.setItem("exploreCity:v1", "Atlantis");
  const { result } = renderHook(() => mod.useExploreCity());
  await act(async () => {});
  expect(result.current.city).toBe("Tokyo");
});

it("저장소 읽기가 실패해도 죽지 않고 도쿄", async () => {
  (AsyncStorage.getItem as jest.Mock).mockRejectedValueOnce(new Error("disk"));
  const { result } = renderHook(() => mod.useExploreCity());
  await act(async () => {});
  expect(result.current.city).toBe("Tokyo");
});

it("여행 도시가 저장값보다 앞, 직접 고른 도시는 여행 도시보다 앞", async () => {
  await AsyncStorage.setItem("exploreCity:v1", "Osaka");
  mockTrip = { city: "Hakone" };
  const { result } = renderHook(() => mod.useExploreCity());
  await act(async () => {});
  expect(result.current.city).toBe("Hakone");
  expect(result.current.tripCity).toBe("Hakone");
  act(() => result.current.setCity("Yokohama"));
  expect(result.current.city).toBe("Yokohama");
  expect(result.current.tripCity).toBe("Hakone");
});

it("여행 도시가 표에 없는 값(서버가 검사 안 함)이면 tripCity null, 저장값으로", async () => {
  await AsyncStorage.setItem("exploreCity:v1", "Osaka");
  mockTrip = { city: "seoul" };
  const { result } = renderHook(() => mod.useExploreCity());
  await waitFor(() => expect(result.current.city).toBe("Osaka"));
  expect(result.current.tripCity).toBeNull();
});

it("다른 화면(구독자)도 고른 도시를 바로 받음", async () => {
  const a = renderHook(() => mod.useExploreCity());
  const b = renderHook(() => mod.useExploreCity());
  await act(async () => {});
  act(() => a.result.current.setCity("Osaka"));
  expect(b.result.current.city).toBe("Osaka");
});

it("빠르게 여러 번 넘기면 화면 값은 바로, 저장은 멈춘 뒤 마지막 도시로 한 번만", async () => {
  const { result } = renderHook(() => mod.useExploreCity());
  await act(async () => {});
  jest.useFakeTimers();
  (AsyncStorage.setItem as jest.Mock).mockClear();
  act(() => {
    result.current.setCity("Yokohama");
    result.current.setCity("Hakone");
    result.current.setCity("Osaka");
  });
  expect(result.current.city).toBe("Osaka");
  act(() => jest.advanceTimersByTime(299));
  expect(AsyncStorage.setItem).not.toHaveBeenCalled();
  act(() => jest.advanceTimersByTime(1));
  expect(AsyncStorage.setItem).toHaveBeenCalledTimes(1);
  expect(AsyncStorage.setItem).toHaveBeenCalledWith("exploreCity:v1", "Osaka");
});

it("같은 도시를 다시 고르면 아무것도 안 함(저장 안 함)", async () => {
  const { result } = renderHook(() => mod.useExploreCity());
  await act(async () => {});
  jest.useFakeTimers();
  act(() => result.current.setCity("Osaka"));
  act(() => jest.advanceTimersByTime(300));
  (AsyncStorage.setItem as jest.Mock).mockClear();
  act(() => result.current.setCity("Osaka"));
  act(() => jest.advanceTimersByTime(300));
  expect(AsyncStorage.setItem).not.toHaveBeenCalled();
});
