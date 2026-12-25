// 60차: 적게 다뤄진 훅 — useAnimeSpots(fetchAnimeSpots·firstUrl), useMyLocation, useProfileUpload, useExploreCity
import { renderHook, waitFor, act } from "@testing-library/react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

jest.mock("expo-location", () => ({
  requestForegroundPermissionsAsync: jest.fn(),
  getLastKnownPositionAsync: jest.fn(),
  getCurrentPositionAsync: jest.fn(),
  Accuracy: { Balanced: 3 },
}));
jest.mock("@/contexts/TripContext", () => ({ useTrip: jest.fn(() => ({ activeTrip: null })) }));

import * as Location from "expo-location";
import { fetchAnimeSpots, firstUrl } from "@/screens/search/hooks/useAnimeSpots";
import { useMyLocation } from "@/hooks/useMyLocation";
import { useExploreCity } from "@/hooks/useExploreCity";
import { uploadProfileImage } from "@/screens/settings/hooks/useProfileUpload";

const res = (status: number, body: unknown = {}) => ({ status, ok: status < 400, json: async () => body }) as unknown as Response;
beforeEach(() => {
  (global as any).fetch = jest.fn();
  jest.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

describe("useAnimeSpots", () => {
  it("firstUrl: 여러 주소 중 첫 http 주소, 없으면 null", () => {
    expect(firstUrl("https://a.jp/1/ ; https://a.jp/2/")).toBe("https://a.jp/1/");
    expect(firstUrl("메모")).toBeNull();
    expect(firstUrl(null)).toBeNull();
  });
  it("500이면 던짐(0곳으로 보이지 않게)", async () => {
    (fetch as jest.Mock).mockResolvedValue(res(500));
    await expect(fetchAnimeSpots(3)).rejects.toThrow("성지 목록 500");
  });
  it("401도 던짐", async () => {
    (fetch as jest.Mock).mockResolvedValue(res(401));
    await expect(fetchAnimeSpots(3)).rejects.toThrow("401");
  });
  it("spots가 배열이 아니면 빈 목록, 표지 없으면 빈 글자", async () => {
    (fetch as jest.Mock).mockResolvedValue(res(200, { spots: null }));
    expect(await fetchAnimeSpots(1)).toEqual({ spots: [], cover: "" });
  });
  it("출처 주소를 정리", async () => {
    (fetch as jest.Mock).mockResolvedValue(res(200, { spots: [{ id: 1, source_url: "x ; https://b.jp", cross_check_url: null }], title: { cover_image_url: "c.jpg" } }));
    const r = await fetchAnimeSpots(1);
    expect(r.cover).toBe("c.jpg");
    expect(r.spots[0].source_url).toBe("https://b.jp");
    expect(r.spots[0].cross_check_url).toBeNull();
  });
});

describe("useMyLocation", () => {
  it("권한 거부면 null", async () => {
    (Location.requestForegroundPermissionsAsync as jest.Mock).mockResolvedValue({ status: "denied" });
    const { result } = renderHook(() => useMyLocation());
    await act(async () => {});
    expect(result.current).toBeNull();
    expect(Location.getLastKnownPositionAsync).not.toHaveBeenCalled();
  });
  it("허용이면 소수 넷째 자리로 반올림", async () => {
    (Location.requestForegroundPermissionsAsync as jest.Mock).mockResolvedValue({ status: "granted" });
    (Location.getLastKnownPositionAsync as jest.Mock).mockResolvedValue(null);
    (Location.getCurrentPositionAsync as jest.Mock).mockResolvedValue({ coords: { latitude: 35.123456, longitude: 139.987654 } });
    const { result } = renderHook(() => useMyLocation());
    await waitFor(() => expect(result.current).toEqual({ latitude: 35.1235, longitude: 139.9877 }));
  });
  it("오류여도 던지지 않고 null, enabled=false면 묻지 않음", async () => {
    (Location.requestForegroundPermissionsAsync as jest.Mock).mockRejectedValue(new Error("x"));
    const { result } = renderHook(() => useMyLocation());
    await act(async () => {});
    expect(result.current).toBeNull();
    (Location.requestForegroundPermissionsAsync as jest.Mock).mockClear();
    renderHook(() => useMyLocation(false));
    expect(Location.requestForegroundPermissionsAsync).not.toHaveBeenCalled();
  });
});

describe("useProfileUpload", () => {
  it("업로드 주소 401이면 상태 코드가 든 오류", async () => {
    (fetch as jest.Mock).mockResolvedValue(res(401));
    await expect(uploadProfileImage(1, "file:///a.jpg")).rejects.toThrow("업로드 URL 발급 실패: 401");
  });
  it("500도 같은 문구, 저장된 토큰을 붙여 보냄", async () => {
    await AsyncStorage.setItem("accessToken", "tk");
    (fetch as jest.Mock).mockResolvedValue(res(500));
    await expect(uploadProfileImage(1, "file:///a.jpg")).rejects.toThrow("업로드 URL 발급 실패: 500");
    const [url, init] = (fetch as jest.Mock).mock.calls[0];
    expect(url).toBe("https://api.test/profiles/upload-url");
    expect(init.headers.Authorization).toBe("Bearer tk");
    await AsyncStorage.clear();
  });
});

describe("useExploreCity", () => {
  it("여행이 없고 저장도 없으면 기본 도시, setCity가 바로 반영되고 늦게 저장", async () => {
    jest.useFakeTimers();
    const { result } = renderHook(() => useExploreCity());
    await act(async () => {});
    expect(result.current.tripCity).toBeNull();
    const first = result.current.city;
    expect(typeof first).toBe("string");
    const other = first === "Osaka" ? "Tokyo" : "Osaka";
    act(() => result.current.setCity(other as any));
    expect(result.current.city).toBe(other);
    expect(await AsyncStorage.getItem("exploreCity:v1")).toBeNull();
    await act(async () => {
      jest.advanceTimersByTime(400);
    });
    jest.useRealTimers();
    await waitFor(async () => expect(await AsyncStorage.getItem("exploreCity:v1")).toBe(other));
  });
});
