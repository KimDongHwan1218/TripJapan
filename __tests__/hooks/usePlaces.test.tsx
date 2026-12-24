// 21차 — 둘러보기·홈 장소 목록 훅 usePlaces + 유튜버 추천 fetchYoutuberPlaces.
// 지켜야 할 과거 버그: 후쿠오카 목록에 오사카 유튜버 맛집이 섞임(2026-11-16) → 도시 중심 40km 안만,
// 유튜버 표를 검색마다 다시 받음(2026-12-02) → 10분 재사용·실패는 캐시 안 함,
// 잠든 서버의 빈 결과를 캐시해 1분간 빈 화면 → 결과가 있을 때만 저장, 실패 한 번에 보이던 목록이 사라짐(22회차) → 예전 값 유지,
// 앱을 새로 켜면 빈 줄(코드 리뷰 11회차) → 기기 저장본 먼저(그동안 더 받기 막음, 23회차),
// 더 받는 중 카테고리를 바꾸면 loadingMore가 true로 남아 무한 스크롤 멈춤 → 늦은 응답 버림.
// 모듈 캐시(첫 쪽·유튜버 표)가 있어 테스트마다 카테고리·검색어를 바꾸고, 유튜버 표는 시계를 11분씩 옮겨 피함.
// 2026-12-24 오토파일럿(tests-screens-21). 공통 목은 __tests__/jest.setup.tsx
import AsyncStorage from "@react-native-async-storage/async-storage";
import { renderHook, act, waitFor } from "@testing-library/react-native";
import { usePlaces, fetchYoutuberPlaces } from "@/screens/search/hooks/usePlaces";

const mockSelect = jest.fn();
jest.mock("@/utils/supabaseClient", () => ({
  supabase: { from: () => ({ select: (...a: unknown[]) => mockSelect(...a) }) },
}));

const ok = (body: unknown) => ({ ok: true, status: 200, json: async () => body });
const fail = (status: number) => ({ ok: false, status, json: async () => ({ error: "x" }) });
const fetchMock = jest.fn();
const places = (n: number, from = 0) =>
  Array.from({ length: n }, (_, i) => ({ id: from + i, name: `장소${from + i}`, address: "", category: "restaurant", thumbnail_url: "" }));

// 후쿠오카 중심(33.5902, 130.4017) 근처 / 오사카
const ytRows = [
  { id: "y1", name: "하카타 라멘", address: "후쿠오카", category: "라멘", thumbnail_url: null, latitude: 33.59, longitude: 130.42, info: "돈코츠" },
  { id: "y2", name: "텐진 카페", address: null, category: "카페", thumbnail_url: "t.jpg", latitude: 33.59, longitude: 130.40, info: "" },
  { id: "y3", name: "도톤보리 타코야키", address: "오사카", category: "길거리", thumbnail_url: "", latitude: 34.67, longitude: 135.5, info: "" },
  { id: "y4", name: "좌표 없는 집", address: "", category: null, thumbnail_url: "", latitude: null, longitude: null, info: "" },
];

let clock = 1_800_000_000_000;
let uniq = 0;
const nextCat = () => `cat${++uniq}`; // 첫 쪽 캐시 키를 테스트마다 다르게
const urlOf = (i: number) => new URL(fetchMock.mock.calls[i][0] as string);

beforeEach(() => {
  clock += 11 * 60 * 1000; // 유튜버 표 10분 캐시를 넘김
  jest.spyOn(Date, "now").mockImplementation(() => clock);
  jest.spyOn(console, "error").mockImplementation(() => {});
  fetchMock.mockReset();
  mockSelect.mockReset();
  mockSelect.mockResolvedValue({ data: [], error: null });
  global.fetch = fetchMock as unknown as typeof fetch;
  (AsyncStorage.clear as () => Promise<void>)();
  jest.mocked(AsyncStorage.setItem).mockClear();
});
afterEach(() => jest.restoreAllMocks());

describe("fetchYoutuberPlaces", () => {
  test("분류 글자를 앱 카테고리로, 배지·source를 붙이고 주소·사진 null은 빈 글자", async () => {
    mockSelect.mockResolvedValue({ data: ytRows, error: null });
    const all = await fetchYoutuberPlaces("", "");
    expect(all.map((p) => [p.id, p.category])).toEqual([
      ["y1", "restaurant"],
      ["y2", "cafe"],
      ["y3", "restaurant"],
      ["y4", "restaurant"],
    ]);
    expect(all[0]).toMatchObject({ thumbnail_url: "", badges: ["YOUTUBER_PICK"], source: "youtuber" });
    expect(all[1].address).toBe("");
  });

  test("도시를 고르면 중심 40km 안만 — 오사카 집·좌표 없는 집은 빠짐", async () => {
    mockSelect.mockResolvedValue({ data: ytRows, error: null });
    const fk = await fetchYoutuberPlaces("", "", "Fukuoka");
    expect(fk.map((p) => p.id)).toEqual(["y1", "y2"]);
    // 모르는 도시 키는 거르지 않음(중심이 없음)
    expect((await fetchYoutuberPlaces("", "", "Atlantis")).length).toBe(4);
  });

  test("카테고리·검색어(이름 또는 소개, 대소문자 무시)로 거름", async () => {
    mockSelect.mockResolvedValue({ data: ytRows, error: null });
    expect((await fetchYoutuberPlaces("cafe", "")).map((p) => p.id)).toEqual(["y2"]);
    expect((await fetchYoutuberPlaces("", "돈코츠")).map((p) => p.id)).toEqual(["y1"]);
    expect(await fetchYoutuberPlaces("shopping", "")).toEqual([]);
  });

  test("한 번 받은 표는 10분 재사용, 지나면 다시 받음", async () => {
    mockSelect.mockResolvedValue({ data: ytRows, error: null });
    await fetchYoutuberPlaces("", "");
    await fetchYoutuberPlaces("cafe", "라");
    expect(mockSelect).toHaveBeenCalledTimes(1);
    clock += 9 * 60 * 1000;
    await fetchYoutuberPlaces("", "");
    expect(mockSelect).toHaveBeenCalledTimes(1);
    clock += 2 * 60 * 1000;
    await fetchYoutuberPlaces("", "");
    expect(mockSelect).toHaveBeenCalledTimes(2);
  });

  test("받기 실패는 빈 목록이고 캐시하지 않아 다음에 다시 받음", async () => {
    mockSelect.mockResolvedValueOnce({ data: null, error: { message: "401" } });
    expect(await fetchYoutuberPlaces("", "")).toEqual([]);
    mockSelect.mockResolvedValueOnce({ data: ytRows, error: null });
    expect((await fetchYoutuberPlaces("", "")).length).toBe(4);
    expect(mockSelect).toHaveBeenCalledTimes(2);
  });
});

describe("usePlaces", () => {
  test("처음엔 로딩 + 빈 목록, 받으면 목록. 주소에 카테고리·검색어·지역·limit 30·offset 0", async () => {
    const cat = nextCat();
    fetchMock.mockResolvedValueOnce(ok(places(30)));
    const { result } = renderHook(() => usePlaces(cat, "라멘", "Osaka"));
    expect(result.current.loading).toBe(true);
    expect(result.current.places).toEqual([]);
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.places).toHaveLength(30);
    expect(result.current.hasMore).toBe(true);
    const u = urlOf(0);
    expect(u.pathname).toBe("/places");
    expect(Object.fromEntries(u.searchParams)).toEqual({ category: cat, keyword: "라멘", region: "Osaka", limit: "30", offset: "0" });
  });

  test("더 받기는 offset 30으로 이어 붙이고, 30개 미만이면 끝(hasMore false) — 그 뒤 loadMore는 요청 안 함", async () => {
    const cat = nextCat();
    fetchMock.mockResolvedValueOnce(ok(places(30))).mockResolvedValueOnce(ok(places(5, 30)));
    const { result } = renderHook(() => usePlaces(cat, ""));
    await waitFor(() => expect(result.current.places).toHaveLength(30));
    act(() => result.current.loadMore());
    expect(result.current.loadingMore).toBe(true);
    await waitFor(() => expect(result.current.loadingMore).toBe(false));
    expect(urlOf(1).searchParams.get("offset")).toBe("30");
    expect(result.current.places).toHaveLength(35);
    expect(result.current.hasMore).toBe(false);
    act(() => result.current.loadMore());
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  test.each([
    ["500", () => Promise.resolve(fail(500))],
    ["401", () => Promise.resolve(fail(401))],
    ["네트워크 오류", () => Promise.reject(new TypeError("Network request failed"))],
  ])("%s면 빈 목록·로딩 끝·더 받기 없음(크래시 없음)", async (_n, res) => {
    const cat = nextCat();
    fetchMock.mockImplementationOnce(res);
    const { result } = renderHook(() => usePlaces(cat, "q"));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.places).toEqual([]);
    expect(result.current.hasMore).toBe(false);
  });

  test("빈 결과는 캐시하지 않음 — 다시 열면 서버를 다시 부르고 그때 받은 목록을 보여 줌", async () => {
    const cat = nextCat();
    fetchMock.mockResolvedValueOnce(ok([]));
    const first = renderHook(() => usePlaces(cat, ""));
    await waitFor(() => expect(first.result.current.loading).toBe(false));
    first.unmount();
    fetchMock.mockResolvedValueOnce(ok(places(3)));
    const second = renderHook(() => usePlaces(cat, ""));
    expect(second.result.current.places).toEqual([]);
    await waitFor(() => expect(second.result.current.places).toHaveLength(3));
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  test("받아 둔 첫 쪽은 다시 열 때 바로(1분 안이면 요청 없음), 새로고침이 실패해도 보이던 목록 유지", async () => {
    const cat = nextCat();
    fetchMock.mockResolvedValueOnce(ok(places(4)));
    const a = renderHook(() => usePlaces(cat, "x"));
    await waitFor(() => expect(a.result.current.places).toHaveLength(4));
    a.unmount();
    const b = renderHook(() => usePlaces(cat, "x"));
    expect(b.result.current.places).toHaveLength(4);
    expect(b.result.current.loading).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    fetchMock.mockResolvedValueOnce(fail(500));
    await act(async () => {
      await b.result.current.refresh();
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(b.result.current.places).toHaveLength(4);
  });

  test("검색어 없는 첫 쪽은 기기에 저장, 검색어 있으면 저장 안 함", async () => {
    const cat = nextCat();
    fetchMock.mockResolvedValueOnce(ok(places(2))).mockResolvedValueOnce(ok(places(2)));
    const a = renderHook(() => usePlaces(cat, ""));
    await waitFor(() => expect(a.result.current.places).toHaveLength(2));
    const b = renderHook(() => usePlaces(cat, "검색"));
    await waitFor(() => expect(b.result.current.places).toHaveLength(2));
    const keys = jest.mocked(AsyncStorage.setItem).mock.calls.map((c) => c[0]);
    expect(keys).toEqual([`@places_first_v1:${cat}||`]);
  });

  test("기기 저장본이 있으면 먼저 보여 주고(그동안 더 받기 막음) 서버 응답이 오면 바꿈", async () => {
    const cat = nextCat();
    await AsyncStorage.setItem(`@places_first_v1:${cat}||`, JSON.stringify({ places: places(30, 100), apiCount: 30, at: 1 }));
    let resolve!: (v: unknown) => void;
    fetchMock.mockImplementationOnce(() => new Promise((r) => (resolve = r)));
    const { result } = renderHook(() => usePlaces(cat, ""));
    await waitFor(() => expect(result.current.places[0]?.id).toBe(100));
    expect(result.current.loading).toBe(false);
    expect(result.current.hasMore).toBe(false);
    act(() => result.current.loadMore());
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await act(async () => resolve(ok(places(30))));
    await waitFor(() => expect(result.current.places[0]?.id).toBe(0));
    expect(result.current.hasMore).toBe(true);
  });

  test("깨진 저장본은 무시하고 서버 결과로", async () => {
    const cat = nextCat();
    await AsyncStorage.setItem(`@places_first_v1:${cat}||`, "{깨짐");
    fetchMock.mockResolvedValueOnce(ok(places(1)));
    const { result } = renderHook(() => usePlaces(cat, ""));
    await waitFor(() => expect(result.current.places).toHaveLength(1));
  });

  test("서버 장소 뒤에 유튜버 추천을 붙이고, offset은 서버 개수만 셈", async () => {
    mockSelect.mockResolvedValue({ data: ytRows, error: null });
    fetchMock.mockResolvedValueOnce(ok(places(30))).mockResolvedValueOnce(ok([]));
    const { result } = renderHook(() => usePlaces("restaurant", "하카타"));
    await waitFor(() => expect(result.current.places).toHaveLength(31));
    expect(result.current.places[30]).toMatchObject({ id: "y1", source: "youtuber" });
    act(() => result.current.loadMore());
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    expect(urlOf(1).searchParams.get("offset")).toBe("30");
  });

  test("더 받는 중에 카테고리를 바꾸면 늦은 응답은 버리고 loadingMore가 풀림", async () => {
    const c1 = nextCat();
    const c2 = nextCat();
    let resolveMore!: (v: unknown) => void;
    fetchMock
      .mockResolvedValueOnce(ok(places(30)))
      .mockImplementationOnce(() => new Promise((r) => (resolveMore = r)))
      .mockResolvedValueOnce(ok(places(2, 500)));
    const { result, rerender } = renderHook(({ c }: { c: string }) => usePlaces(c, ""), { initialProps: { c: c1 } });
    await waitFor(() => expect(result.current.places).toHaveLength(30));
    act(() => result.current.loadMore());
    expect(result.current.loadingMore).toBe(true);
    rerender({ c: c2 });
    await waitFor(() => expect(result.current.places.map((p) => p.id)).toEqual([500, 501]));
    expect(result.current.loadingMore).toBe(false);
    await act(async () => resolveMore(ok(places(30, 30))));
    expect(result.current.places.map((p) => p.id)).toEqual([500, 501]);
  });

  test("skip이면 아무것도 받지 않음", async () => {
    const { result } = renderHook(() => usePlaces(nextCat(), "", "", true));
    await act(async () => {});
    expect(fetchMock).not.toHaveBeenCalled();
    expect(result.current.places).toEqual([]);
    expect(result.current.loading).toBe(false);
  });
});
