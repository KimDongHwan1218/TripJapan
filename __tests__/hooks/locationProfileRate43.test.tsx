// 43차: hooks/useMyLocation·useReturnToTab, community/hooks/useProfile, home/hooks/useExchangeRate
// 위치·네비게이션·fetch를 목으로 두고 권한 거부·실패·재시도·캐시를 확인.
import React from "react";
import { BackHandler } from "react-native";
import { act, renderHook, waitFor } from "@testing-library/react-native";

// ---- expo-location
const mockReqPerm = jest.fn();
const mockLastKnown = jest.fn();
const mockCurrent = jest.fn();
jest.mock("expo-location", () => ({
  requestForegroundPermissionsAsync: (...a: unknown[]) => mockReqPerm(...a),
  getLastKnownPositionAsync: (...a: unknown[]) => mockLastKnown(...a),
  getCurrentPositionAsync: (...a: unknown[]) => mockCurrent(...a),
  Accuracy: { Balanced: 3 },
}));

// ---- navigation
const mockDispatch = jest.fn();
const mockParentNavigate = jest.fn();
let mockParams: Record<string, unknown> | undefined;
let mockHasParent = true;
jest.mock("@react-navigation/native", () => {
  const R = jest.requireActual("react");
  return {
    useNavigation: () => ({ dispatch: mockDispatch, getParent: () => (mockHasParent ? { navigate: mockParentNavigate } : undefined) }),
    useRoute: () => ({ params: mockParams }),
    useFocusEffect: (cb: () => void | (() => void)) => R.useEffect(cb, [cb]),
    StackActions: { pop: () => ({ type: "POP" }) },
  };
});

// ---- useProfile 의존
const mockSessionFetch = jest.fn();
const mockListPosts = jest.fn();
jest.mock("@/utils/sessionFetch", () => ({ sessionFetch: (...a: unknown[]) => mockSessionFetch(...a) }));
jest.mock("@/services/community", () => ({ listPosts: (...a: unknown[]) => mockListPosts(...a) }));

import { useMyLocation, _resetMyLocationCache } from "@/hooks/useMyLocation";
import { useReturnToTab } from "@/hooks/useReturnToTab";
import { useProfile } from "@/screens/community/hooks/useProfile";

beforeEach(() => {
  jest.clearAllMocks();
  // useMyLocation은 앱 전체 5분 캐시·거부 기억이 있어(#755 my-location-cache) 테스트마다 비움
  _resetMyLocationCache();
  mockParams = undefined;
  mockHasParent = true;
});

describe("useMyLocation", () => {
  it("권한 거부면 null, 위치를 묻지 않음", async () => {
    mockReqPerm.mockResolvedValue({ status: "denied" });
    const { result } = renderHook(() => useMyLocation());
    await waitFor(() => expect(mockReqPerm).toHaveBeenCalled());
    expect(result.current).toBeNull();
    expect(mockLastKnown).not.toHaveBeenCalled();
  });

  it("마지막 위치가 있으면 그걸 소수 넷째 자리로 반올림", async () => {
    mockReqPerm.mockResolvedValue({ status: "granted" });
    mockLastKnown.mockResolvedValue({ coords: { latitude: 35.6812345, longitude: 139.7671289 } });
    const { result } = renderHook(() => useMyLocation());
    await waitFor(() => expect(result.current).toEqual({ latitude: 35.6812, longitude: 139.7671 }));
    expect(mockCurrent).not.toHaveBeenCalled();
    expect(mockLastKnown).toHaveBeenCalledWith({ maxAge: 300000 });
  });

  it("마지막 위치가 없으면 현재 위치(Balanced)를 받음", async () => {
    mockReqPerm.mockResolvedValue({ status: "granted" });
    mockLastKnown.mockResolvedValue(null);
    mockCurrent.mockResolvedValue({ coords: { latitude: 34.69375, longitude: 135.50218 } });
    const { result } = renderHook(() => useMyLocation());
    await waitFor(() => expect(result.current).toEqual({ latitude: 34.6938, longitude: 135.5022 }));
    expect(mockCurrent).toHaveBeenCalledWith({ accuracy: 3 });
  });

  it("enabled=false면 권한도 묻지 않음", async () => {
    const { result } = renderHook(() => useMyLocation(false));
    await act(async () => {});
    expect(mockReqPerm).not.toHaveBeenCalled();
    expect(result.current).toBeNull();
  });

  it("위치 요청이 throw해도 null로 조용히", async () => {
    mockReqPerm.mockRejectedValue(new Error("no service"));
    const { result } = renderHook(() => useMyLocation());
    await act(async () => {});
    expect(result.current).toBeNull();
  });
});

describe("useReturnToTab", () => {
  it("returnTo가 없으면 null, 뒤로 버튼 가로채지 않음", () => {
    const spy = jest.spyOn(BackHandler, "addEventListener");
    const { result } = renderHook(() => useReturnToTab());
    expect(result.current).toBeNull();
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });

  it("returnTo가 있으면 back = pop 후 부모 탭으로 이동", () => {
    mockParams = { returnTo: "내 정보" };
    const { result } = renderHook(() => useReturnToTab());
    expect(typeof result.current).toBe("function");
    act(() => result.current!());
    expect(mockDispatch).toHaveBeenCalledWith({ type: "POP" });
    expect(mockParentNavigate).toHaveBeenCalledWith("내 정보");
  });

  it("폰 뒤로 버튼도 같은 동작, true를 돌려 기본 동작을 막음", () => {
    mockParams = { returnTo: "내 정보" };
    let handler: (() => boolean) | undefined;
    const remove = jest.fn();
    const spy = jest.spyOn(BackHandler, "addEventListener").mockImplementation((_e: any, h: any) => {
      handler = h;
      return { remove } as any;
    });
    const { unmount } = renderHook(() => useReturnToTab());
    expect(handler).toBeDefined();
    let ret: boolean | undefined;
    act(() => {
      ret = handler!();
    });
    expect(ret).toBe(true);
    expect(mockParentNavigate).toHaveBeenCalledWith("내 정보");
    unmount();
    expect(remove).toHaveBeenCalled();
    spy.mockRestore();
  });

  it("enabled=false면 뒤로 버튼은 안 가로채지만 back 함수는 돌려줌", () => {
    mockParams = { returnTo: "홈" };
    const spy = jest.spyOn(BackHandler, "addEventListener");
    const { result } = renderHook(() => useReturnToTab(false));
    expect(spy).not.toHaveBeenCalled();
    expect(result.current).not.toBeNull();
    spy.mockRestore();
  });

  it("부모 네비게이터가 없으면 pop만 하고 오류 없음", () => {
    mockParams = { returnTo: "홈" };
    mockHasParent = false;
    const { result } = renderHook(() => useReturnToTab());
    expect(() => act(() => result.current!())).not.toThrow();
    expect(mockDispatch).toHaveBeenCalledTimes(1);
  });
});

describe("useProfile", () => {
  const ok = (body: unknown) => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(body) });

  it("userId가 null이면 요청 없이 loading=false", async () => {
    const { result } = renderHook(() => useProfile(null));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(mockSessionFetch).not.toHaveBeenCalled();
    expect(result.current.profile).toBeNull();
  });

  it("프로필 + 사진 있는 글만 첫 장으로", async () => {
    mockSessionFetch.mockReturnValue(ok({ nickname: "여행자", badges: [] }));
    mockListPosts.mockResolvedValue([
      { id: 1, image_urls: ["a.jpg", "b.jpg"] },
      { id: 2, image_urls: [] },
      { id: 3 },
      { id: 4, image_urls: ["c.jpg"] },
    ]);
    const { result } = renderHook(() => useProfile(5));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(mockSessionFetch).toHaveBeenCalledWith("https://api.test/community/users/5/profile");
    expect(mockListPosts).toHaveBeenCalledWith({ userId: 5, limit: 60, offset: 0 });
    expect(result.current.profile).toEqual({ nickname: "여행자", badges: [] });
    expect(result.current.photos).toEqual([
      { id: 1, uri: "a.jpg" },
      { id: 4, uri: "c.jpg" },
    ]);
    expect(result.current.photosFailed).toBe(false);
    expect(result.current.failed).toBe(false);
  });

  it("프로필 응답 !ok면 failed", async () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
    mockSessionFetch.mockResolvedValue({ ok: false, status: 500, json: () => Promise.resolve({}) });
    mockListPosts.mockResolvedValue([]);
    const { result } = renderHook(() => useProfile(5));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.failed).toBe(true);
    expect(result.current.profile).toBeNull();
    warn.mockRestore();
  });

  it("글 목록만 실패하면 프로필은 보이고 photosFailed", async () => {
    mockSessionFetch.mockReturnValue(ok({ nickname: "a" }));
    mockListPosts.mockRejectedValue(new Error("net"));
    const { result } = renderHook(() => useProfile(5));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.profile).toEqual({ nickname: "a" });
    expect(result.current.photosFailed).toBe(true);
    expect(result.current.photos).toEqual([]);
  });

  it("글 목록이 null(배열 아님)이면 빈 목록·실패 아님", async () => {
    mockSessionFetch.mockReturnValue(ok({ nickname: "a" }));
    mockListPosts.mockResolvedValue(null);
    const { result } = renderHook(() => useProfile(5));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.photosFailed).toBe(false);
    expect(result.current.photos).toEqual([]);
  });

  it("reload는 다시 요청하되 프로필이 있으면 loading을 켜지 않음", async () => {
    mockSessionFetch.mockReturnValue(ok({ nickname: "옛" }));
    mockListPosts.mockResolvedValue([]);
    const { result } = renderHook(() => useProfile(5));
    await waitFor(() => expect(result.current.loading).toBe(false));
    mockSessionFetch.mockReturnValue(ok({ nickname: "새" }));
    act(() => result.current.reload());
    expect(result.current.loading).toBe(false);
    await waitFor(() => expect(result.current.profile).toEqual({ nickname: "새" }));
    expect(mockSessionFetch).toHaveBeenCalledTimes(2);
  });

  // 의심점: userId가 값 → null로 바뀌어도 이전 사람의 profile·photos를 비우지 않음(현재 동작 기록)
  it("userId가 null로 바뀌면 이전 프로필이 그대로 남음(현재 동작)", async () => {
    mockSessionFetch.mockReturnValue(ok({ nickname: "이전" }));
    mockListPosts.mockResolvedValue([{ id: 1, image_urls: ["a.jpg"] }]);
    const { result, rerender } = renderHook(({ id }: { id: number | null }) => useProfile(id), { initialProps: { id: 5 as number | null } });
    await waitFor(() => expect(result.current.loading).toBe(false));
    rerender({ id: null });
    await act(async () => {});
    expect(result.current.profile).toEqual({ nickname: "이전" });
    expect(result.current.photos).toHaveLength(1);
  });
});

describe("useExchangeRate (모듈 캐시라 테스트마다 새로 불러옴)", () => {
  const realFetch = global.fetch;
  let useExchangeRate: typeof import("@/screens/home/hooks/useExchangeRate").useExchangeRate;

  beforeEach(() => {
    jest.isolateModules(() => {
      // 격리된 레지스트리에서도 렌더러와 같은 React를 쓰게(아니면 훅 dispatcher가 null)
      jest.doMock("react", () => React);
      useExchangeRate = require("@/screens/home/hooks/useExchangeRate").useExchangeRate;
    });
  });
  afterEach(() => {
    global.fetch = realFetch;
  });

  const rates = (m: Record<string, number>) =>
    Promise.resolve({
      ok: true,
      status: 200,
      json: () => Promise.resolve({ rates: Object.fromEntries(Object.entries(m).map(([d, v]) => [d, { KRW: v }])) }),
    });

  it("날짜를 정렬해 마지막 두 영업일로 변동폭(100엔 기준)", async () => {
    global.fetch = jest.fn(() => rates({ "2026-12-24": 9.3, "2026-12-22": 9.1, "2026-12-23": 9.25 })) as any;
    const { result } = renderHook(() => useExchangeRate());
    await waitFor(() => expect(result.current.exchangeRate).not.toBeNull());
    expect(result.current.exchangeRate).toBeCloseTo(930);
    expect(result.current.exchangeRateDiff).toBe(5);
    expect(result.current.history.map((h) => h.date)).toEqual(["2026-12-22", "2026-12-23", "2026-12-24"]);
    expect((global.fetch as jest.Mock).mock.calls[0][0]).toMatch(/^https:\/\/api\.frankfurter\.app\/\d{4}-\d{2}-\d{2}\.\.\?from=JPY&to=KRW$/);
  });

  it("하루치만 있으면 diff=null", async () => {
    global.fetch = jest.fn(() => rates({ "2026-12-24": 9.3 })) as any;
    const { result } = renderHook(() => useExchangeRate());
    await waitFor(() => expect(result.current.exchangeRate).not.toBeNull());
    expect(result.current.exchangeRateDiff).toBeNull();
  });

  it("빈 rates면 failed, retry로 다시 받으면 성공", async () => {
    const err = jest.spyOn(console, "error").mockImplementation(() => {});
    global.fetch = jest.fn(() => rates({})) as any;
    const { result } = renderHook(() => useExchangeRate());
    await waitFor(() => expect(result.current.failed).toBe(true));
    global.fetch = jest.fn(() => rates({ "2026-12-24": 9.0 })) as any;
    act(() => result.current.retry());
    await waitFor(() => expect(result.current.exchangeRate).toBeCloseTo(900));
    expect(result.current.failed).toBe(false);
    err.mockRestore();
  });

  it("res.ok=false면 failed", async () => {
    const err = jest.spyOn(console, "error").mockImplementation(() => {});
    global.fetch = jest.fn(() => Promise.resolve({ ok: false, status: 503, json: () => Promise.resolve({}) })) as any;
    const { result } = renderHook(() => useExchangeRate());
    await waitFor(() => expect(result.current.failed).toBe(true));
    expect(result.current.exchangeRate).toBeNull();
    err.mockRestore();
  });

  it("캐시 안이면 두 번째 훅은 바로 값이 있고 refreshIfStale도 요청 안 함", async () => {
    global.fetch = jest.fn(() => rates({ "2026-12-23": 9.0, "2026-12-24": 9.1 })) as any;
    const first = renderHook(() => useExchangeRate());
    await waitFor(() => expect(first.result.current.exchangeRate).not.toBeNull());
    const second = renderHook(() => useExchangeRate());
    expect(second.result.current.exchangeRate).toBeCloseTo(910);
    act(() => second.result.current.refreshIfStale());
    await act(async () => {});
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });
});
