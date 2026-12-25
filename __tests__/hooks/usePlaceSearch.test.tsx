// usePlaceSearch — 일정에 장소 넣기 검색(우리 DB + 구글 자동완성)과 지도 길게 누르기 역지오코딩.
// 2글자 미만은 비움 / 0.3초 모아서 한 번(엔터는 즉시) / 구글 먼저·같은 이름 DB 결과 빼고 DB는 3개까지 /
// 구글이 충분하면 기계 번역으로만 걸린 DB 결과는 뺌 / 늦게 온 옛 검색 결과는 버림 / 도시를 주면 반경 제한 /
// 자동완성은 고를 때 상세로 좌표 받기 / reverseGeocode: 구글 근처 장소 → DB → 역지오코딩 → 구·동 이름.
// 2026-12-24 오토파일럿(tests-screens-16)
import { renderHook, act } from "@testing-library/react-native";
import { usePlaceSearch, reverseGeocode, poiDetails, type Place } from "@/screens/schedules/hooks/usePlaceSearch";

jest.mock("expo-constants", () => ({ __esModule: true, default: { expoConfig: { extra: { MAPS_PLATFORM_API_KEY: "KEY" } } } }));
// 번역은 그대로 통과(utils/koreanize는 따로 다룸)
jest.mock("@/utils/koreanize", () => ({ koreanizePlaces: async (p: unknown[]) => p }));

let calls: string[];
let respond: (url: string) => Promise<unknown>;

beforeEach(() => {
  jest.useFakeTimers();
  calls = [];
  (global as any).fetch = jest.fn((url: string) => {
    calls.push(url);
    return respond(url);
  });
  jest.spyOn(console, "warn").mockImplementation(() => {});
  jest.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const json = (body: unknown, ok = true) => Promise.resolve({ ok, json: async () => body });
const pred = (id: string, main: string, types: string[] = []) => ({ place_id: id, description: main, structured_formatting: { main_text: main, secondary_text: "주소" }, types });
const db = (id: number, name: string, name_ko: string | null = null) => ({ id, name, name_ko, latitude: 35, longitude: 135, address: "a", thumbnail_url: null });

const router = (google: unknown[], tabi: unknown[]) => (url: string) =>
  url.includes("autocomplete") ? json({ status: "OK", predictions: google }) : url.includes("/places/search") ? json(tabi) : json({});

const flush = async () => {
  await act(async () => {
    jest.advanceTimersByTime(300);
  });
  await act(async () => {});
};

it("2글자 미만이면 묻지 않고 비운다", async () => {
  respond = router([], []);
  const { result } = renderHook(() => usePlaceSearch());
  act(() => result.current.search(" 가 "));
  await flush();
  expect(calls).toHaveLength(0);
  expect(result.current.results).toEqual([]);
  expect(result.current.searching).toBe(false);
});

it("글자마다 묻지 않고 0.3초 모아 마지막 검색어만 묻는다", async () => {
  respond = router([], []);
  const { result } = renderHook(() => usePlaceSearch());
  act(() => result.current.search("도쿄"));
  act(() => result.current.search("도쿄타"));
  act(() => result.current.search("도쿄타워"));
  expect(result.current.searching).toBe(true);
  expect(calls).toHaveLength(0);
  await flush();
  expect(calls).toHaveLength(2); // DB 1 + 구글 1
  expect(calls.every((u) => u.includes(encodeURIComponent("도쿄타워")))).toBe(true);
  expect(result.current.searching).toBe(false);
});

it("immediate(엔터)는 기다리지 않고 바로 묻는다", async () => {
  respond = router([], []);
  const { result } = renderHook(() => usePlaceSearch());
  act(() => result.current.search("라멘", { immediate: true }));
  expect(calls).toHaveLength(2);
});

it("도시를 주면 DB는 region, 구글은 도시 반경으로 제한하고, 없으면 일본 전국", async () => {
  respond = router([], []);
  const a = renderHook(() => usePlaceSearch("Kyoto"));
  act(() => a.result.current.search("절터", { immediate: true }));
  expect(calls.find((u) => u.includes("/places/search"))).toContain("region=Kyoto");
  const g = calls.find((u) => u.includes("autocomplete"))!;
  expect(g).toContain("radius=30000");
  expect(g).toContain("strictbounds=true");
  calls = [];
  const b = renderHook(() => usePlaceSearch());
  act(() => b.result.current.search("절터", { immediate: true }));
  expect(calls.find((u) => u.includes("/places/search"))).not.toContain("region=");
  expect(calls.find((u) => u.includes("autocomplete"))).toContain("components=country:jp");
});

it("구글 결과가 먼저, 같은 이름(공백 무시) DB 결과는 빼고 DB는 3개까지 뒤에 붙인다", async () => {
  respond = router(
    [pred("g1", "센소지", ["place_of_worship"]), pred("g2", "도쿄 역", ["train_station"])],
    [db(1, "Senso-ji", "센 소지"), db(2, "a"), db(3, "b"), db(4, "c"), db(5, "d")]
  );
  const { result } = renderHook(() => usePlaceSearch());
  act(() => result.current.search("ab", { immediate: true }));
  await flush();
  const r = result.current.results;
  expect(r.map((p) => p.name)).toEqual(["센소지", "도쿄 역", "a", "b", "c"]);
  expect(r[0]).toMatchObject({ id: "gpred-g1", source: "google", kind: "place" });
  expect(r[1].kind).toBe("station");
  expect(r[2].source).toBe("tabi");
  expect(Number.isNaN(r[0].latitude)).toBe(true); // 자동완성은 좌표 없음 → resolvePlace에서 채움
});

it("DB 결과의 이름은 name_ko 먼저, 원어는 original_name으로", async () => {
  respond = router([], [db(1, "東京タワー", "도쿄 타워")]);
  const { result } = renderHook(() => usePlaceSearch());
  act(() => result.current.search("도쿄", { immediate: true }));
  await flush();
  expect(result.current.results[0]).toMatchObject({ name: "도쿄 타워", original_name: "東京タワー", source: "tabi" });
});

it("구글이 3개 이상 찾았으면, 원어 이름에 검색어가 없는(기계 번역으로만 걸린) DB 결과는 뺀다", async () => {
  respond = router([pred("g1", "호텔 A"), pred("g2", "호텔 B"), pred("g3", "호텔 C")], [db(1, "ロフト", "호텔 위치"), db(2, "Hotel Sunroute", "호텔 선루트")]);
  const { result } = renderHook(() => usePlaceSearch());
  act(() => result.current.search("hotel", { immediate: true }));
  await flush();
  expect(result.current.results.map((p) => p.name)).toEqual(["호텔 A", "호텔 B", "호텔 C", "호텔 선루트"]);
});

it("구글 거부(REQUEST_DENIED)·DB 500이어도 터지지 않고 나머지 결과만", async () => {
  respond = (url) => (url.includes("autocomplete") ? json({ status: "REQUEST_DENIED", predictions: [] }) : json({}, false));
  const { result } = renderHook(() => usePlaceSearch());
  act(() => result.current.search("abc", { immediate: true }));
  await flush();
  expect(result.current.results).toEqual([]);
  expect(result.current.searching).toBe(false);
  expect(console.warn).toHaveBeenCalled();
});

it("늦게 온 옛 검색 결과는 새 검색 결과를 덮지 않는다", async () => {
  const slow: ((v: unknown) => void)[] = [];
  respond = (url) => {
    if (url.includes("%EC%98%9B")) return new Promise((r) => slow.push(r)); // "옛"
    return router([pred("n", "새 결과")], [])(url);
  };
  const { result } = renderHook(() => usePlaceSearch());
  act(() => result.current.search("옛검색", { immediate: true }));
  act(() => result.current.search("새검색", { immediate: true }));
  await flush();
  expect(result.current.results.map((p) => p.name)).toEqual(["새 결과"]);
  await act(async () => {
    slow.forEach((r, i) => r({ ok: true, json: async () => (i === 0 ? [db(9, "old")] : { predictions: [pred("o", "옛 결과")] }) }));
  });
  expect(result.current.results.map((p) => p.name)).toEqual(["새 결과"]);
});

it("clear는 기다리던 검색을 취소하고 비운다", async () => {
  respond = router([pred("g", "x")], []);
  const { result } = renderHook(() => usePlaceSearch());
  act(() => result.current.search("abcd"));
  act(() => result.current.clear());
  await flush();
  expect(calls).toHaveLength(0);
  expect(result.current.searching).toBe(false);
  expect(result.current.results).toEqual([]);
});

it("resolvePlace: 자동완성은 상세로 좌표·주소를 받고, 상세에 좌표가 없으면 null", async () => {
  respond = (url) =>
    url.includes("place_id=ok")
      ? json({ result: { name: "도쿄 호텔", formatted_address: "도쿄도", geometry: { location: { lat: 35.6, lng: 139.7 } }, types: ["lodging"] } })
      : json({ result: {} });
  const { result } = renderHook(() => usePlaceSearch());
  const p = (id: string) => ({ id: `gpred-${id}`, name: "n", address: "", latitude: NaN, longitude: NaN, thumbnail_url: null }) as Place;
  let got: Place | null = null;
  await act(async () => {
    got = await result.current.resolvePlace(p("ok"));
  });
  expect(got).toMatchObject({ id: "google-ok", name: "도쿄 호텔", address: "도쿄도", latitude: 35.6, longitude: 139.7, kind: "hotel" });
  await act(async () => {
    got = await result.current.resolvePlace(p("none"));
  });
  expect(got).toBeNull();
});

it("resolvePlace: 우리 DB 장소는 묻지 않고 그대로", async () => {
  respond = () => json({});
  const { result } = renderHook(() => usePlaceSearch());
  const place = { id: 7, name: "a", address: "b", latitude: 1, longitude: 2, thumbnail_url: null } as Place;
  let got: Place | null = null;
  await act(async () => {
    got = await result.current.resolvePlace(place);
  });
  expect(got).toEqual(place);
  expect(calls).toHaveLength(0);
});

describe("reverseGeocode", () => {
  beforeEach(() => jest.useRealTimers());

  it("구글 근처 검색에서 행정구역이 아닌 첫 장소를 고른다", async () => {
    respond = (url) =>
      url.includes("nearbysearch")
        ? json({ results: [{ name: "후쿠오카시", types: ["locality", "political"], place_id: "c" }, { name: "오호리 공원", vicinity: "주오구", types: ["park"], place_id: "p" }] })
        : json({});
    expect(await reverseGeocode(33.5, 130.4)).toEqual({ name: "오호리 공원", address: "주오구", placeId: "google-p" });
    expect(calls).toHaveLength(1);
  });

  it("구글에 장소가 없으면(80m·300m) DB 가장 가까운 장소", async () => {
    respond = (url) => (url.includes("nearbysearch") ? json({ results: [] }) : url.includes("/places/nearest") ? json({ place: { id: 3, name: "X", name_ko: "엑스", address: "주소" } }) : json({}));
    expect(await reverseGeocode(33.5, 130.4)).toEqual({ name: "엑스", address: "주소", placeId: 3 });
    expect(calls.filter((u) => u.includes("nearbysearch"))).toHaveLength(2);
  });

  it("DB에도 없으면 역지오코딩 주소(앞의 '일본' 뗌)", async () => {
    respond = (url) =>
      url.includes("nearbysearch") ? json({ results: [] }) : url.includes("/places/nearest") ? json({ place: null }) : json({ results: [{ formatted_address: "일본 후쿠오카현 후쿠오카시" }] });
    expect(await reverseGeocode(33.5, 130.4)).toEqual({ name: "후쿠오카현 후쿠오카시", address: "후쿠오카현 후쿠오카시", placeId: "geo-33.5-130.4" });
  });

  it("모두 실패하면 근처 검색에서 본 구·동 이름이라도", async () => {
    respond = (url) =>
      url.includes("nearbysearch")
        ? json({ results: [{ name: "덴진", vicinity: "주오구", types: ["sublocality", "political"], place_id: "s" }] })
        : url.includes("/places/nearest")
          ? Promise.reject(new TypeError("x"))
          : json({ results: [] });
    expect(await reverseGeocode(33.5, 130.4)).toEqual({ name: "덴진", address: "주오구", placeId: "google-s" });
  });

  it("poiDetails: 이름이 없으면 null, 있으면 이름·주소", async () => {
    respond = (url) => (url.includes("place_id=a") ? json({ result: { name: "도쿄역", formatted_address: "지요다구" } }) : json({ result: {} }));
    expect(await poiDetails("a")).toEqual({ name: "도쿄역", address: "지요다구" });
    expect(await poiDetails("b")).toBeNull();
  });
});
