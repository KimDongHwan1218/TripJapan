// 75차: useExploreCity — 고른 도시 > 여행 도시 > 저장된 도시 > 도쿄, 저장 늦추기, 모듈 구독
import React from "react";
import { renderHook, act, waitFor } from "@testing-library/react-native";

let mockTrip: { activeTrip: { city?: string } | null } = { activeTrip: null };
jest.mock("@/contexts/TripContext", () => ({ useTrip: () => mockTrip }));

type Mod = typeof import("@/hooks/useExploreCity");
let mod: Mod;
let storage: { getItem: jest.Mock; setItem: jest.Mock };

beforeEach(() => {
  // 모듈 안 picked·saved·loading 상태를 테스트마다 새로
  jest.resetModules();
  // resetModules 뒤에도 testing-library와 같은 React를 쓰게(두 벌이면 useState가 null)
  jest.doMock("react", () => React);
  mockTrip = { activeTrip: null };
  storage = require("@react-native-async-storage/async-storage");
  storage.getItem.mockReset().mockResolvedValue(null);
  storage.setItem.mockReset().mockResolvedValue(undefined);
  mod = require("@/hooks/useExploreCity");
});

describe("useExploreCity", () => {
  it("아무것도 없으면 도쿄", async () => {
    const { result } = renderHook(() => mod.useExploreCity());
    await waitFor(() => expect(storage.getItem).toHaveBeenCalledWith("exploreCity:v1"));
    expect(result.current.city).toBe("Tokyo");
    expect(result.current.tripCity).toBeNull();
  });

  it("저장된 도시를 읽어 씀(여행이 없을 때)", async () => {
    storage.getItem.mockResolvedValue("Osaka");
    const { result } = renderHook(() => mod.useExploreCity());
    await waitFor(() => expect(result.current.city).toBe("Osaka"));
  });

  it("저장 값이 도시 표에 없으면 무시", async () => {
    storage.getItem.mockResolvedValue("Atlantis");
    const { result } = renderHook(() => mod.useExploreCity());
    await waitFor(() => expect(storage.getItem).toHaveBeenCalled());
    await act(async () => {});
    expect(result.current.city).toBe("Tokyo");
  });

  it("여행 도시가 저장된 도시보다 앞", async () => {
    storage.getItem.mockResolvedValue("Osaka");
    mockTrip = { activeTrip: { city: "Fukuoka" } };
    const { result } = renderHook(() => mod.useExploreCity());
    await act(async () => {});
    expect(result.current.city).toBe("Fukuoka");
    expect(result.current.tripCity).toBe("Fukuoka");
  });

  it("여행 도시가 표에 없는 값이면 tripCity=null로 건너뜀", async () => {
    mockTrip = { activeTrip: { city: "서울" } };
    const { result } = renderHook(() => mod.useExploreCity());
    await act(async () => {});
    expect(result.current.tripCity).toBeNull();
    expect(result.current.city).toBe("Tokyo");
  });

  it("직접 고르면 여행 도시보다 앞, 구독 중인 다른 화면도 바뀜", async () => {
    mockTrip = { activeTrip: { city: "Fukuoka" } };
    const a = renderHook(() => mod.useExploreCity());
    const b = renderHook(() => mod.useExploreCity());
    await act(async () => {});
    act(() => a.result.current.setCity("Osaka"));
    expect(a.result.current.city).toBe("Osaka");
    expect(b.result.current.city).toBe("Osaka");
  });

  it("저장은 300ms 멈춘 뒤 마지막 값 한 번만", async () => {
    jest.useFakeTimers();
    try {
      mod.setExploreCity("Osaka");
      mod.setExploreCity("Kyoto");
      mod.setExploreCity("Fukuoka");
      jest.advanceTimersByTime(299);
      expect(storage.setItem).not.toHaveBeenCalled();
      jest.advanceTimersByTime(1);
      expect(storage.setItem).toHaveBeenCalledTimes(1);
      expect(storage.setItem).toHaveBeenCalledWith("exploreCity:v1", "Fukuoka");
    } finally {
      jest.useRealTimers();
    }
  });

  it("같은 도시를 다시 고르면 저장하지 않음", () => {
    jest.useFakeTimers();
    try {
      mod.setExploreCity("Osaka");
      jest.advanceTimersByTime(300);
      mod.setExploreCity("Osaka");
      jest.advanceTimersByTime(300);
      expect(storage.setItem).toHaveBeenCalledTimes(1);
    } finally {
      jest.useRealTimers();
    }
  });

  it("저장소 읽기가 실패해도 도쿄로 동작", async () => {
    storage.getItem.mockRejectedValue(new Error("io"));
    const { result } = renderHook(() => mod.useExploreCity());
    await act(async () => {});
    expect(result.current.city).toBe("Tokyo");
  });
});
