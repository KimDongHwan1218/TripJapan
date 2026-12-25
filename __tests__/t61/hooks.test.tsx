// 61차: 적게 다뤄진 훅 — useScheduleCategories(캐시·404·5xx·재시도), useYoutuberPicks(거름·정렬·실패),
// useWeather(실패·도시 바뀜·refreshIfStale), useReturnToTab(returnTo 유무·하드웨어 뒤로)
import React from "react";
import { renderHook, waitFor, act } from "@testing-library/react-native";
import { BackHandler } from "react-native";

jest.mock("@/screens/search/hooks/usePlaces", () => ({ fetchYoutuberPlaces: jest.fn() }));
jest.mock("@/utils/weatherApi", () => ({ fetchWeather: jest.fn() }));

const mockNav = { getParent: jest.fn(), dispatch: jest.fn() };
let mockParams: Record<string, unknown> | undefined;
jest.mock("@react-navigation/native", () => {
  const R = jest.requireActual("react");
  return {
    ...jest.requireActual("@react-navigation/native"),
    useNavigation: () => mockNav,
    useRoute: () => ({ params: mockParams }),
    // 포커스 = 마운트로 본다(effect처럼 정리 함수까지)
    useFocusEffect: (cb: () => void | (() => void)) => R.useEffect(cb, [cb]),
  };
});

import { useScheduleCategories } from "@/screens/schedules/hooks/useScheduleCategories";
import { useYoutuberPicks } from "@/screens/home/hooks/useYoutuberPicks";
import { useWeather } from "@/screens/home/hooks/useWeather";
import { useReturnToTab } from "@/hooks/useReturnToTab";
import { fetchYoutuberPlaces } from "@/screens/search/hooks/usePlaces";
import { fetchWeather } from "@/utils/weatherApi";

const res = (status: number, body: unknown = {}) => ({ status, ok: status < 400, json: async () => body }) as unknown as Response;
const sch = (place_id: unknown) => ({ id: Math.random(), place_id }) as any;

beforeEach(() => {
  (global as any).fetch = jest.fn();
  jest.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
  jest.clearAllMocks();
});

describe("useScheduleCategories", () => {
  it("일정이 없으면 요청하지 않고 null", () => {
    const { result } = renderHook(() => useScheduleCategories(undefined));
    expect(fetch).not.toHaveBeenCalled();
    expect(result.current(sch(null))).toBeNull();
  });
  it("같은 장소는 한 번만 받고, 받은 종류를 돌려줌", async () => {
    (fetch as jest.Mock).mockResolvedValue(res(200, { category: "cafe" }));
    const list = [sch("a1"), sch("a1"), sch(null)];
    const { result } = renderHook(() => useScheduleCategories(list));
    await waitFor(() => expect(result.current(list[0])).toBe("cafe"));
    expect(fetch).toHaveBeenCalledTimes(1);
    expect((fetch as jest.Mock).mock.calls[0][0]).toBe("https://api.test/places/a1");
    expect(result.current(list[2])).toBeNull();
  });
  it("숫자 place_id도 문자열 키로 캐시", async () => {
    (fetch as jest.Mock).mockResolvedValue(res(200, { category: "shopping" }));
    const { result } = renderHook(() => useScheduleCategories([sch(991)]));
    await waitFor(() => expect(result.current(sch(991))).toBe("shopping"));
  });
  it("캐시에 있으면 다음 화면에서 다시 받지 않음", async () => {
    (fetch as jest.Mock).mockResolvedValue(res(200, { category: "attraction" }));
    const first = renderHook(() => useScheduleCategories([sch("c1")]));
    await waitFor(() => expect(first.result.current(sch("c1"))).toBe("attraction"));
    first.unmount();
    (fetch as jest.Mock).mockClear();
    const second = renderHook(() => useScheduleCategories([sch("c1")]));
    expect(second.result.current(sch("c1"))).toBe("attraction");
    expect(fetch).not.toHaveBeenCalled();
  });
  it("404는 종류 없음으로 굳힘(다시 안 받음)", async () => {
    (fetch as jest.Mock).mockResolvedValue(res(404));
    const { result, rerender } = renderHook(() => useScheduleCategories([sch("n404")]));
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));
    await act(async () => {});
    rerender({});
    expect(result.current(sch("n404"))).toBeNull();
    expect(fetch).toHaveBeenCalledTimes(1);
  });
  it("종류 칸이 없는 응답은 null", async () => {
    (fetch as jest.Mock).mockResolvedValue(res(200, {}));
    const { result } = renderHook(() => useScheduleCategories([sch("nocat")]));
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));
    await act(async () => {});
    expect(result.current(sch("nocat"))).toBeNull();
  });
  it("500이면 캐시하지 않고 5초 뒤 다시 받아 성공하면 반영", async () => {
    jest.useFakeTimers();
    (fetch as jest.Mock).mockResolvedValueOnce(res(500)).mockResolvedValue(res(200, { category: "food" }));
    const { result } = renderHook(() => useScheduleCategories([sch("r500")]));
    await act(async () => {});
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(result.current(sch("r500"))).toBeNull();
    await act(async () => {
      jest.advanceTimersByTime(5000);
    });
    await act(async () => {});
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(result.current(sch("r500"))).toBe("food");
  });
  it("네트워크 오류가 계속되면 처음 + 3번까지만 다시 시도", async () => {
    jest.useFakeTimers();
    (fetch as jest.Mock).mockRejectedValue(new Error("offline"));
    renderHook(() => useScheduleCategories([sch("off1")]));
    for (let i = 0; i < 6; i++) {
      await act(async () => {});
      await act(async () => {
        jest.advanceTimersByTime(5000);
      });
    }
    expect(fetch).toHaveBeenCalledTimes(4);
  });
});

describe("useYoutuberPicks", () => {
  const pl = (id: number, name: string, thumb: string | null = null, name_ko: string | null = null) =>
    ({ id, name, name_ko, thumbnail_url: thumb }) as any;

  it("처음엔 loading, 받으면 끝", async () => {
    (fetchYoutuberPlaces as jest.Mock).mockResolvedValue([]);
    const { result } = renderHook(() => useYoutuberPicks());
    expect(result.current.loading).toBe(true);
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.places).toEqual([]);
    expect(fetchYoutuberPlaces).toHaveBeenCalledWith("", "", "");
  });
  it("실패하면 빈 목록으로 끝남(줄 숨김)", async () => {
    (fetchYoutuberPlaces as jest.Mock).mockRejectedValue(new Error("x"));
    const { result } = renderHook(() => useYoutuberPicks("Osaka"));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.places).toEqual([]);
    expect(fetchYoutuberPlaces).toHaveBeenCalledWith("", "", "Osaka");
  });
  it("일본어 이름은 빼되 한국어 이름이 있으면 남김", async () => {
    (fetchYoutuberPlaces as jest.Mock).mockResolvedValue([pl(1, "一蘭"), pl(2, "一蘭", null, "이치란"), pl(3, "Blue Bottle")]);
    const { result } = renderHook(() => useYoutuberPicks());
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.places.map((p) => p.id)).toEqual([2, 3]);
  });
  it("진짜 사진 있는 곳 먼저(더미·http 주소는 사진 없음), 최대 8개", async () => {
    const rows = [
      pl(1, "A", "https://dummy.image/place_1.jpg"),
      pl(2, "B", "http://x.com/a.jpg"),
      pl(3, "C", "https://img.test/c.jpg"),
      ...Array.from({ length: 8 }, (_, i) => pl(10 + i, `P${i}`)),
    ];
    (fetchYoutuberPlaces as jest.Mock).mockResolvedValue(rows);
    const { result } = renderHook(() => useYoutuberPicks());
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.places).toHaveLength(8);
    expect(result.current.places[0].id).toBe(3);
  });
  it("지역이 바뀌면 다시 받고, 늦게 온 옛 응답은 무시", async () => {
    let resolveOld: (v: unknown) => void = () => {};
    (fetchYoutuberPlaces as jest.Mock)
      .mockReturnValueOnce(new Promise((r) => (resolveOld = r)))
      .mockResolvedValueOnce([pl(2, "New")]);
    const { result, rerender } = renderHook(({ r }: { r: string }) => useYoutuberPicks(r), { initialProps: { r: "Tokyo" } });
    rerender({ r: "Osaka" });
    await waitFor(() => expect(result.current.places.map((p) => p.id)).toEqual([2]));
    await act(async () => resolveOld([pl(1, "Old")]));
    expect(result.current.places.map((p) => p.id)).toEqual([2]);
  });
});

describe("useWeather", () => {
  const ok = (t: number, c: number) => ({ current: { temperature_2m: t, weather_code: c } });

  it("성공하면 기온·날씨 코드, 도시 좌표로 요청", async () => {
    (fetchWeather as jest.Mock).mockResolvedValue(ok(12.5, 3));
    const { result } = renderHook(() => useWeather("Osaka"));
    expect(result.current.temperature).toBeNull();
    await waitFor(() => expect(result.current.temperature).toBe(12.5));
    expect(result.current.weatherCode).toBe(3);
    expect(result.current.failed).toBe(false);
    const q = (fetchWeather as jest.Mock).mock.calls[0][0];
    expect(q.current).toBe("temperature_2m,weather_code");
    expect(typeof q.lat).toBe("number");
  });
  it("모르는 도시는 도쿄 좌표로", async () => {
    (fetchWeather as jest.Mock).mockResolvedValue(ok(1, 0));
    renderHook(() => useWeather("Tokyo"));
    renderHook(() => useWeather("Atlantis"));
    await waitFor(() => expect(fetchWeather).toHaveBeenCalledTimes(2));
    const [a, b] = (fetchWeather as jest.Mock).mock.calls.map((c) => c[0]);
    expect(b.lat).toBe(a.lat);
    expect(b.lon).toBe(a.lon);
  });
  it("실패하면 failed, refreshIfStale로 바로 다시 받아 회복", async () => {
    (fetchWeather as jest.Mock).mockRejectedValueOnce(new Error("down")).mockResolvedValue(ok(5, 1));
    const { result } = renderHook(() => useWeather("Tokyo"));
    await waitFor(() => expect(result.current.failed).toBe(true));
    act(() => result.current.refreshIfStale());
    await waitFor(() => expect(result.current.temperature).toBe(5));
    expect(result.current.failed).toBe(false);
    expect(fetchWeather).toHaveBeenCalledTimes(2);
  });
  it("성공 직후 refreshIfStale은 다시 받지 않고, 30분 지나면 다시 받음", async () => {
    (fetchWeather as jest.Mock).mockResolvedValue(ok(7, 2));
    const { result } = renderHook(() => useWeather("Tokyo"));
    await waitFor(() => expect(result.current.temperature).toBe(7));
    act(() => result.current.refreshIfStale());
    expect(fetchWeather).toHaveBeenCalledTimes(1);
    const now = Date.now();
    jest.spyOn(Date, "now").mockReturnValue(now + 30 * 60 * 1000 + 1);
    act(() => result.current.refreshIfStale());
    await waitFor(() => expect(fetchWeather).toHaveBeenCalledTimes(2));
  });
  it("도시가 바뀌면 옛 도시 값을 지우고, 새 도시가 실패하면 비어 있음", async () => {
    (fetchWeather as jest.Mock).mockResolvedValueOnce(ok(9, 1)).mockRejectedValueOnce(new Error("x"));
    const { result, rerender } = renderHook(({ c }: { c: string }) => useWeather(c), { initialProps: { c: "Tokyo" } });
    await waitFor(() => expect(result.current.temperature).toBe(9));
    rerender({ c: "Osaka" });
    expect(result.current.temperature).toBeNull();
    await waitFor(() => expect(result.current.failed).toBe(true));
    expect(result.current.temperature).toBeNull();
    expect(result.current.weatherCode).toBeNull();
  });
});

describe("useReturnToTab", () => {
  it("returnTo가 없으면 null, 뒤로 버튼을 가로채지 않음", () => {
    mockParams = undefined;
    const spy = jest.spyOn(BackHandler, "addEventListener");
    const { result } = renderHook(() => useReturnToTab());
    expect(result.current).toBeNull();
    expect(spy).not.toHaveBeenCalled();
  });
  it("returnTo가 있으면 스택에서 빼고 그 탭으로", () => {
    mockParams = { returnTo: "내 정보" };
    const parent = { navigate: jest.fn() };
    mockNav.getParent.mockReturnValue(parent);
    const { result } = renderHook(() => useReturnToTab());
    act(() => result.current!());
    expect(mockNav.dispatch).toHaveBeenCalledWith(expect.objectContaining({ type: "POP" }));
    expect(parent.navigate).toHaveBeenCalledWith("내 정보");
  });
  it("부모 내비게이터가 없어도 터지지 않음", () => {
    mockParams = { returnTo: "홈" };
    mockNav.getParent.mockReturnValue(undefined);
    const { result } = renderHook(() => useReturnToTab());
    expect(() => act(() => result.current!())).not.toThrow();
    expect(mockNav.dispatch).toHaveBeenCalled();
  });
  it("폰 뒤로 버튼도 같은 동작, 언마운트하면 해제", () => {
    mockParams = { returnTo: "내 정보" };
    const parent = { navigate: jest.fn() };
    mockNav.getParent.mockReturnValue(parent);
    const remove = jest.fn();
    let handler: () => boolean = () => false;
    jest.spyOn(BackHandler, "addEventListener").mockImplementation((_e, h) => {
      handler = h as () => boolean;
      return { remove } as any;
    });
    const { unmount } = renderHook(() => useReturnToTab());
    let handled = false;
    act(() => {
      handled = handler();
    });
    expect(handled).toBe(true);
    expect(parent.navigate).toHaveBeenCalledWith("내 정보");
    unmount();
    expect(remove).toHaveBeenCalled();
  });
  it("enabled=false면 함수는 주되 폰 뒤로 버튼은 가로채지 않음", () => {
    mockParams = { returnTo: "내 정보" };
    const spy = jest.spyOn(BackHandler, "addEventListener");
    const { result } = renderHook(() => useReturnToTab(false));
    expect(typeof result.current).toBe("function");
    expect(spy).not.toHaveBeenCalled();
  });
});
