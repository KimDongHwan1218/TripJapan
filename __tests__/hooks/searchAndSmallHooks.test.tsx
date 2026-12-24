// 둘러보기·공통 작은 훅 — useAnimeSpots(firstUrl·fetchAnimeSpots), useAnimeTitles, useYoutuberPicks, useMyLocation, useReturnToTab, openLink.
// 지켜야 할 과거 버그: 성지 '출처'에 주소 두 개가 " ; "로 붙어 열리지 않음(30차) → 첫 http(s) 주소만,
// res.ok를 안 봐서 서버 오류가 "0곳"·"등록된 성지가 없어요"로 보였음(2026-12-02) → 오류로,
// 홈 유튜버 PICK에 일본어 이름 금지(DESIGN.md)·사진 있는 곳 먼저 8개, 위치 권한이 없어도 화면은 그대로(null),
// 다른 탭에서 건너온 화면의 뒤로 = 건너오기 전 탭(2026-12-20), 열 앱이 없으면 아무 반응 없던 링크 → 알림(25회차).
// 2026-12-24 오토파일럿(tests-screens-19). 공통 목은 __tests__/jest.setup.tsx
import { renderHook, act, waitFor } from "@testing-library/react-native";
import { Alert, BackHandler, Linking } from "react-native";
import { invalidateCachedQuery } from "@/hooks/useCachedQuery";
import { firstUrl, fetchAnimeSpots, useAnimeSpots } from "@/screens/search/hooks/useAnimeSpots";
import { useAnimeTitles } from "@/screens/search/hooks/useAnimeTitles";
import { useYoutuberPicks } from "@/screens/home/hooks/useYoutuberPicks";
import { useMyLocation } from "@/hooks/useMyLocation";
import { useReturnToTab } from "@/hooks/useReturnToTab";
import { openLink } from "@/utils/openLink";

const mockFetchYoutuber = jest.fn();
jest.mock("@/screens/search/hooks/usePlaces", () => ({ fetchYoutuberPlaces: (...a: unknown[]) => mockFetchYoutuber(...a) }));

const mockLocation = {
  requestForegroundPermissionsAsync: jest.fn(),
  getLastKnownPositionAsync: jest.fn(),
  getCurrentPositionAsync: jest.fn(),
};
jest.mock("expo-location", () => ({
  requestForegroundPermissionsAsync: () => mockLocation.requestForegroundPermissionsAsync(),
  getLastKnownPositionAsync: (o: unknown) => mockLocation.getLastKnownPositionAsync(o),
  getCurrentPositionAsync: (o: unknown) => mockLocation.getCurrentPositionAsync(o),
  Accuracy: { Balanced: 3 },
}));

// 내비게이션 — 포커스 효과는 마운트 효과로 대신
const mockNav = { getParent: jest.fn(), dispatch: jest.fn() };
let mockParams: Record<string, unknown> | undefined;
jest.mock("@react-navigation/native", () => {
  const R = jest.requireActual("react");
  return {
    useNavigation: () => mockNav,
    useRoute: () => ({ params: mockParams }),
    useFocusEffect: (cb: () => void | (() => void)) => R.useEffect(cb, [cb]),
    StackActions: { pop: () => ({ type: "POP" }) },
  };
});

const okJson = (body: unknown) => ({ ok: true, status: 200, json: async () => body });

beforeEach(() => {
  invalidateCachedQuery();
  jest.clearAllMocks();
});

describe("firstUrl", () => {
  it("비었으면 null, 주소가 하나도 없으면 null", () => {
    expect(firstUrl(null)).toBeNull();
    expect(firstUrl(undefined)).toBeNull();
    expect(firstUrl("")).toBeNull();
    expect(firstUrl("현지 취재")).toBeNull();
    expect(firstUrl("ftp://x.jp/a")).toBeNull();
  });

  it("' ; '·쉼표·공백·|로 붙은 여러 주소 중 첫 http(s) 주소만", () => {
    expect(firstUrl("https://anime-tourism.jp/19-4/ ; https://anime-tourism.jp/19-58/")).toBe("https://anime-tourism.jp/19-4/");
    expect(firstUrl("메모, HTTP://A.jp/x|https://b.jp")).toBe("HTTP://A.jp/x");
    expect(firstUrl("  https://c.jp/only  ")).toBe("https://c.jp/only");
  });
});

describe("fetchAnimeSpots · useAnimeSpots", () => {
  it("성지마다 출처 주소를 첫 주소로 다듬고 표지를 돌려준다", async () => {
    (global as any).fetch = jest.fn(async () =>
      okJson({
        title: { cover_image_url: "https://img/c.jpg" },
        spots: [{ id: 1, name: "스가 신사", source_url: "https://a.jp/1 ; https://a.jp/2", cross_check_url: "없음" }],
      }),
    );
    const r = await fetchAnimeSpots(12);
    expect((global as any).fetch).toHaveBeenCalledWith("https://api.test/anime-pilgrimage/titles/12/spots");
    expect(r.cover).toBe("https://img/c.jpg");
    expect(r.spots[0]).toMatchObject({ id: 1, source_url: "https://a.jp/1", cross_check_url: null });
  });

  it("spots가 배열이 아니고 표지가 없으면 빈 목록·빈 표지", async () => {
    (global as any).fetch = jest.fn(async () => okJson({}));
    await expect(fetchAnimeSpots(1)).resolves.toEqual({ spots: [], cover: "" });
  });

  it("서버 오류는 '0곳'이 아니라 오류로 던진다", async () => {
    (global as any).fetch = jest.fn(async () => ({ ok: false, status: 502, json: async () => ({}) }));
    await expect(fetchAnimeSpots(1)).rejects.toThrow("성지 목록 502");
  });

  it("훅: 같은 작품을 다시 열면 캐시로 바로(요청 한 번)", async () => {
    (global as any).fetch = jest.fn(async () => okJson({ spots: [{ id: 9, name: "x" }] }));
    const a = renderHook(() => useAnimeSpots(5));
    expect(a.result.current.loading).toBe(true);
    await waitFor(() => expect(a.result.current.data?.spots).toHaveLength(1));
    const b = renderHook(() => useAnimeSpots(5));
    expect(b.result.current.loading).toBe(false);
    expect(b.result.current.data?.spots[0].id).toBe(9);
    expect((global as any).fetch).toHaveBeenCalledTimes(1);
  });
});

describe("useAnimeTitles", () => {
  it("skip이면 요청하지 않고 빈 목록", () => {
    (global as any).fetch = jest.fn();
    const { result } = renderHook(() => useAnimeTitles(true));
    expect(result.current).toMatchObject({ titles: [], loading: false, error: null });
    expect((global as any).fetch).not.toHaveBeenCalled();
  });

  it("받은 작품 목록을 돌려주고, 배열 아닌 응답은 빈 목록", async () => {
    (global as any).fetch = jest.fn(async () => okJson([{ id: 1, title: "너의 이름은", cover_image_url: null, spot_count: 3 }]));
    const { result } = renderHook(() => useAnimeTitles(false));
    await waitFor(() => expect(result.current.titles).toHaveLength(1));
    invalidateCachedQuery();
    (global as any).fetch = jest.fn(async () => okJson({ rows: [] }));
    const r2 = renderHook(() => useAnimeTitles(false));
    await waitFor(() => expect(r2.result.current.loading).toBe(false));
    expect(r2.result.current.titles).toEqual([]);
    expect(r2.result.current.error).toBeNull();
  });

  it("서버 오류면 error, refresh로 다시 받으면 목록이 나온다", async () => {
    (global as any).fetch = jest.fn(async () => ({ ok: false, status: 503, json: async () => ({}) }));
    const { result } = renderHook(() => useAnimeTitles(false));
    await waitFor(() => expect(result.current.error).toBe("작품 목록 503"));
    expect(result.current.titles).toEqual([]);
    (global as any).fetch = jest.fn(async () => okJson([{ id: 2, title: "슬램덩크", cover_image_url: null, spot_count: 1 }]));
    await act(async () => {
      await result.current.refresh();
    });
    expect(result.current.error).toBeNull();
    expect(result.current.titles[0].id).toBe(2);
  });
});

describe("useYoutuberPicks", () => {
  const pl = (id: number, name: string, thumb: string | null = null, name_ko: string | null = null) => ({ id, name, name_ko, thumbnail_url: thumb });

  it("일본어 이름은 빼고, 사진 있는 곳을 먼저, 8개까지", async () => {
    const rows = [
      pl(1, "이치란 라멘"),
      pl(2, "一蘭"), // 일본어 — 뺌
      pl(3, "一蘭 本店", null, "이치란 본점"), // 한국어 이름이 있으면 그걸로 판단 — 남김
      pl(4, "스시 잔마이", "https://img.test/4.jpg"),
      ...Array.from({ length: 8 }, (_, i) => pl(10 + i, `가게 ${i}`)),
    ];
    mockFetchYoutuber.mockResolvedValue(rows);
    const { result } = renderHook(() => useYoutuberPicks("Osaka"));
    expect(result.current.loading).toBe(true);
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(mockFetchYoutuber).toHaveBeenCalledWith("", "", "Osaka");
    const ids = result.current.places.map((p: any) => p.id);
    expect(ids).toHaveLength(8);
    expect(ids[0]).toBe(4); // 사진 있는 곳 먼저
    expect(ids).not.toContain(2);
    expect(ids).toContain(3);
  });

  it("가짜·http 사진 주소는 '사진 있음'으로 치지 않는다", async () => {
    mockFetchYoutuber.mockResolvedValue([pl(1, "가"), pl(2, "나", "http://insecure.test/a.jpg"), pl(3, "다", "https://img.test/3.jpg")]);
    const { result } = renderHook(() => useYoutuberPicks());
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.places.map((p: any) => p.id)).toEqual([3, 1, 2]);
  });

  it("실패해도 빈 줄로 끝나고 로딩이 꺼진다", async () => {
    mockFetchYoutuber.mockRejectedValue(new Error("supabase down"));
    const { result } = renderHook(() => useYoutuberPicks());
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.places).toEqual([]);
  });

  it("도시가 바뀐 뒤 늦게 온 이전 도시 결과는 무시한다", async () => {
    const res: Record<string, (v: unknown) => void> = {};
    mockFetchYoutuber.mockImplementation((_c: string, _q: string, region: string) => new Promise((r) => (res[region] = r)));
    const { result, rerender } = renderHook(({ r }: { r: string }) => useYoutuberPicks(r), { initialProps: { r: "Tokyo" } });
    rerender({ r: "Kyoto" });
    await act(async () => res.Kyoto([pl(2, "교토 가게")]));
    await act(async () => res.Tokyo([pl(1, "도쿄 가게")]));
    expect(result.current.places.map((p: any) => p.id)).toEqual([2]);
  });
});

describe("useMyLocation", () => {
  it("권한이 없으면 위치를 묻지 않고 null", async () => {
    mockLocation.requestForegroundPermissionsAsync.mockResolvedValue({ status: "denied" });
    const { result } = renderHook(() => useMyLocation());
    await act(async () => {});
    expect(result.current).toBeNull();
    expect(mockLocation.getLastKnownPositionAsync).not.toHaveBeenCalled();
  });

  it("최근 위치가 있으면 그걸 소수 넷째 자리로 반올림해 쓴다", async () => {
    mockLocation.requestForegroundPermissionsAsync.mockResolvedValue({ status: "granted" });
    mockLocation.getLastKnownPositionAsync.mockResolvedValue({ coords: { latitude: 35.6812364, longitude: 139.7671249 } });
    const { result } = renderHook(() => useMyLocation());
    await waitFor(() => expect(result.current).toEqual({ latitude: 35.6812, longitude: 139.7671 }));
    expect(mockLocation.getLastKnownPositionAsync).toHaveBeenCalledWith({ maxAge: 5 * 60 * 1000 });
    expect(mockLocation.getCurrentPositionAsync).not.toHaveBeenCalled();
  });

  it("최근 위치가 없으면 현재 위치를 받는다", async () => {
    mockLocation.requestForegroundPermissionsAsync.mockResolvedValue({ status: "granted" });
    mockLocation.getLastKnownPositionAsync.mockResolvedValue(null);
    mockLocation.getCurrentPositionAsync.mockResolvedValue({ coords: { latitude: 34.69375, longitude: 135.50215 } });
    const { result } = renderHook(() => useMyLocation());
    await waitFor(() => expect(result.current).not.toBeNull());
    expect(mockLocation.getCurrentPositionAsync).toHaveBeenCalledWith({ accuracy: 3 });
    expect(result.current!.latitude).toBeCloseTo(34.6938, 4);
  });

  it("enabled=false면 권한도 묻지 않고, 예외가 나도 null(화면은 그대로)", async () => {
    renderHook(() => useMyLocation(false));
    expect(mockLocation.requestForegroundPermissionsAsync).not.toHaveBeenCalled();
    mockLocation.requestForegroundPermissionsAsync.mockRejectedValue(new Error("location off"));
    const { result } = renderHook(() => useMyLocation());
    await act(async () => {});
    expect(result.current).toBeNull();
  });
});

describe("useReturnToTab", () => {
  let backHandler: (() => boolean) | null;
  const remove = jest.fn();
  beforeEach(() => {
    backHandler = null;
    jest.spyOn(BackHandler, "addEventListener").mockImplementation(((_e: string, h: () => boolean) => {
      backHandler = h;
      return { remove };
    }) as any);
  });
  afterEach(() => jest.restoreAllMocks());

  it("returnTo가 없으면 null이고 폰 뒤로 버튼을 가로채지 않는다", () => {
    mockParams = undefined;
    const { result } = renderHook(() => useReturnToTab());
    expect(result.current).toBeNull();
    expect(BackHandler.addEventListener).not.toHaveBeenCalled();
  });

  it("returnTo가 있으면 이 화면을 빼고 건너오기 전 탭으로 간다", () => {
    mockParams = { returnTo: "내 정보" };
    const parent = { navigate: jest.fn() };
    mockNav.getParent.mockReturnValue(parent);
    const { result } = renderHook(() => useReturnToTab());
    act(() => result.current!());
    expect(mockNav.dispatch).toHaveBeenCalledWith({ type: "POP" });
    expect(parent.navigate).toHaveBeenCalledWith("내 정보");
  });

  it("폰 뒤로 버튼도 같게 처리하고 true(기본 동작 막음), 화면을 떠나면 리스너를 뗀다", () => {
    mockParams = { returnTo: "홈" };
    const parent = { navigate: jest.fn() };
    mockNav.getParent.mockReturnValue(parent);
    const { unmount } = renderHook(() => useReturnToTab());
    expect(backHandler).not.toBeNull();
    let handled = false;
    act(() => {
      handled = backHandler!();
    });
    expect(handled).toBe(true);
    expect(parent.navigate).toHaveBeenCalledWith("홈");
    unmount();
    expect(remove).toHaveBeenCalled();
  });

  it("enabled=false면 뒤로 버튼은 그대로 두지만 back 함수는 돌려준다", () => {
    mockParams = { returnTo: "홈" };
    mockNav.getParent.mockReturnValue(undefined); // 부모가 없어도 죽지 않음
    const { result } = renderHook(() => useReturnToTab(false));
    expect(BackHandler.addEventListener).not.toHaveBeenCalled();
    expect(() => act(() => result.current!())).not.toThrow();
    expect(mockNav.dispatch).toHaveBeenCalled();
  });
});

describe("openLink", () => {
  afterEach(() => jest.restoreAllMocks());

  it("열리면 알림 없음", async () => {
    const open = jest.spyOn(Linking, "openURL").mockResolvedValue(true);
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    openLink("https://niru.test");
    await Promise.resolve();
    await Promise.resolve();
    expect(open).toHaveBeenCalledWith("https://niru.test");
    expect(alert).not.toHaveBeenCalled();
  });

  it("열 앱이 없으면 기본 문구 또는 넘긴 문구로 알림", async () => {
    jest.spyOn(Linking, "openURL").mockRejectedValue(new Error("no app"));
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    openLink("mailto:a@b.c");
    await waitFor(() => expect(alert).toHaveBeenCalledWith("열 수 없어요", "이 기기에서 열 수 있는 앱이 없어요."));
    openLink("tel:110", "전화를 걸 수 없는 기기예요.");
    await waitFor(() => expect(alert).toHaveBeenLastCalledWith("열 수 없어요", "전화를 걸 수 없는 기기예요."));
  });
});
