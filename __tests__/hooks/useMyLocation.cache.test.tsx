// 내 위치 훅 — 앱 전체 한 칸 캐시(5분)·받는 중 요청 공유·권한 거부 기억(code-review 12-26 09:34 둘러보기 2번)
import { AppState } from "react-native";
import { act, renderHook, waitFor } from "@testing-library/react-native";

const mockReqPerm = jest.fn();
const mockLastKnown = jest.fn();
const mockCurrent = jest.fn();
jest.mock("expo-location", () => ({
  requestForegroundPermissionsAsync: (...a: unknown[]) => mockReqPerm(...a),
  getLastKnownPositionAsync: (...a: unknown[]) => mockLastKnown(...a),
  getCurrentPositionAsync: (...a: unknown[]) => mockCurrent(...a),
  Accuracy: { Balanced: 3 },
}));

let appListener: ((s: string) => void) | null = null;
jest.spyOn(AppState, "addEventListener").mockImplementation(((_e: string, cb: (s: string) => void) => {
  appListener = cb;
  return { remove: jest.fn() };
}) as never);

import { useMyLocation, _resetMyLocationCache } from "@/hooks/useMyLocation";

const TOKYO = { coords: { latitude: 35.6812345, longitude: 139.7671289 } };

beforeEach(() => {
  jest.clearAllMocks();
  _resetMyLocationCache();
});

it("두 번째 화면은 첫 렌더부터 위치가 있고 권한을 다시 묻지 않는다", async () => {
  mockReqPerm.mockResolvedValue({ status: "granted" });
  mockLastKnown.mockResolvedValue(TOKYO);
  const a = renderHook(() => useMyLocation());
  await waitFor(() => expect(a.result.current).toEqual({ latitude: 35.6812, longitude: 139.7671 }));
  const b = renderHook(() => useMyLocation());
  expect(b.result.current).toEqual({ latitude: 35.6812, longitude: 139.7671 });
  expect(mockReqPerm).toHaveBeenCalledTimes(1);
});

it("동시에 열린 두 화면은 요청 하나를 같이 쓴다", async () => {
  mockReqPerm.mockResolvedValue({ status: "granted" });
  mockLastKnown.mockResolvedValue(TOKYO);
  const a = renderHook(() => useMyLocation());
  const b = renderHook(() => useMyLocation());
  await waitFor(() => expect(b.result.current).not.toBeNull());
  expect(a.result.current).toEqual(b.result.current);
  expect(mockReqPerm).toHaveBeenCalledTimes(1);
});

it("5분이 지나면 다시 받는다", async () => {
  const now = jest.spyOn(Date, "now").mockReturnValue(1_000_000);
  mockReqPerm.mockResolvedValue({ status: "granted" });
  mockLastKnown.mockResolvedValue(TOKYO);
  const a = renderHook(() => useMyLocation());
  await waitFor(() => expect(a.result.current).not.toBeNull());
  now.mockReturnValue(1_000_000 + 5 * 60 * 1000 + 1);
  const b = renderHook(() => useMyLocation());
  expect(b.result.current).toBeNull();
  await waitFor(() => expect(b.result.current).not.toBeNull());
  expect(mockReqPerm).toHaveBeenCalledTimes(2);
  now.mockRestore();
});

it("권한 거부는 기억해 다음 화면에서 다시 묻지 않고, 앱이 다시 앞으로 오면 다시 묻는다", async () => {
  mockReqPerm.mockResolvedValue({ status: "denied" });
  renderHook(() => useMyLocation());
  await waitFor(() => expect(mockReqPerm).toHaveBeenCalledTimes(1));
  await act(async () => {});
  renderHook(() => useMyLocation());
  await act(async () => {});
  expect(mockReqPerm).toHaveBeenCalledTimes(1);
  act(() => appListener?.("active"));
  mockReqPerm.mockResolvedValue({ status: "granted" });
  mockLastKnown.mockResolvedValue(TOKYO);
  const c = renderHook(() => useMyLocation());
  await waitFor(() => expect(c.result.current).not.toBeNull());
  expect(mockReqPerm).toHaveBeenCalledTimes(2);
});

it("실패는 캐시에 넣지 않아 다음 화면에서 다시 시도한다", async () => {
  mockReqPerm.mockRejectedValueOnce(new Error("no service"));
  const a = renderHook(() => useMyLocation());
  await act(async () => {});
  expect(a.result.current).toBeNull();
  mockReqPerm.mockResolvedValue({ status: "granted" });
  mockLastKnown.mockResolvedValue(TOKYO);
  const b = renderHook(() => useMyLocation());
  await waitFor(() => expect(b.result.current).not.toBeNull());
});

it("enabled=false면 캐시가 있어도 null, 권한도 묻지 않음", async () => {
  const { result } = renderHook(() => useMyLocation(false));
  await act(async () => {});
  expect(result.current).toBeNull();
  expect(mockReqPerm).not.toHaveBeenCalled();
});
