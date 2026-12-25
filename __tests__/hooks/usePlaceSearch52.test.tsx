// usePlaceSearch 52차 — 기존 테스트(16차)가 안 본 갈래: 구글 types → 아이콘 종류(숙소·음식), 자동완성 글자가 없으면 description·주소 빈칸,
// 구글은 6개까지, 구글이 3개 미만이면 기계 번역으로만 걸린 DB 결과도 둠, DB 응답이 배열이 아니면 빈 목록, name_ko 없으면 original_name null,
// 상세 이름·주소가 없으면 자동완성 값, 상세 요청 실패면 null, 고른 뒤 세션 토큰이 바뀜(검색 중엔 그대로), 엔터 즉시 검색은 기다리던 0.3초 검색을 취소,
// 2글자 미만으로 지우면 진행 중 검색 결과를 버림, poiDetails 주소 없으면 '' · 요청 실패면 null, 역지오코딩 80m 실패해도 300m로,
// 구·동 이름은 처음 본 것, 지도 키가 없으면 poiDetails·역지오코딩이 구글을 안 물음. 2026-12-25 오토파일럿(tests-screens-52)
import { renderHook, act } from "@testing-library/react-native";
import { usePlaceSearch, reverseGeocode, poiDetails, type Place } from "@/screens/schedules/hooks/usePlaceSearch";

// 키는 모듈을 읽을 때 한 번 정해짐 — 키 없는 경우는 전역 표시를 켜고 isolateModules로 다시 읽음
// (import가 let보다 먼저 돌아 모듈 변수는 못 씀)
jest.mock("expo-constants", () => ({
  __esModule: true,
  default: {
    expoConfig: {
      extra: {
        get MAPS_PLATFORM_API_KEY() {
          return (globalThis as { mockNoMapsKey?: boolean }).mockNoMapsKey ? undefined : "KEY";
        },
      },
    },
  },
}));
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
const router = (google: unknown[], tabi: unknown) => (url: string) =>
  url.includes("autocomplete") ? json({ status: "OK", predictions: google }) : url.includes("/places/search") ? json(tabi) : json({});
const flush = async () => {
  await act(async () => {
    jest.advanceTimersByTime(300);
  });
  await act(async () => {});
};
const tokenOf = (url: string) => /sessiontoken=([^&]+)/.exec(url)?.[1];

it("구글 types: lodging → hotel, restaurant·cafe·bakery·bar → food, 그 밖 → place", async () => {
  respond = router([pred("h", "호텔", ["lodging", "point_of_interest"]), pred("r", "식당", ["restaurant"]), pred("b", "빵집", ["bakery"]), pred("x", "공원", ["park"]), pred("n", "타입 없음", undefined as never)], []);
  const { result } = renderHook(() => usePlaceSearch());
  act(() => result.current.search("가나", { immediate: true }));
  await flush();
  expect(result.current.results.map((p) => p.kind)).toEqual(["hotel", "food", "food", "place", "place"]);
});

it("자동완성에 structured_formatting이 없으면 이름은 description, 주소는 빈칸", async () => {
  respond = router([{ place_id: "d", description: "도쿄 스카이트리, 일본", types: [] }], []);
  const { result } = renderHook(() => usePlaceSearch());
  act(() => result.current.search("스카이", { immediate: true }));
  await flush();
  expect(result.current.results[0]).toMatchObject({ id: "gpred-d", name: "도쿄 스카이트리, 일본", address: "" });
});

it("구글 자동완성은 6개까지만", async () => {
  respond = router(Array.from({ length: 9 }, (_, i) => pred(`g${i}`, `장소${i}`)), []);
  const { result } = renderHook(() => usePlaceSearch());
  act(() => result.current.search("장소", { immediate: true }));
  await flush();
  expect(result.current.results).toHaveLength(6);
  expect(result.current.results[5].name).toBe("장소5");
});

it("구글이 3개 미만이면 원어 이름에 검색어가 없어도(기계 번역으로만 걸려도) DB 결과를 둠", async () => {
  respond = router([pred("g1", "호텔 A"), pred("g2", "호텔 B")], [db(1, "ロフト", "호텔 위치")]);
  const { result } = renderHook(() => usePlaceSearch());
  act(() => result.current.search("hotel", { immediate: true }));
  await flush();
  expect(result.current.results.map((p) => p.name)).toEqual(["호텔 A", "호텔 B", "호텔 위치"]);
});

it("구글이 3개 이상이어도 name_ko가 없는(original_name null) DB 결과는 둠, original_name은 null", async () => {
  respond = router([pred("g1", "a1"), pred("g2", "a2"), pred("g3", "a3")], [db(1, "Zzz Inn")]);
  const { result } = renderHook(() => usePlaceSearch());
  act(() => result.current.search("hotel", { immediate: true }));
  await flush();
  expect(result.current.results[3]).toMatchObject({ name: "Zzz Inn", original_name: null, source: "tabi" });
});

it("원어 이름 검색어 비교는 대소문자 무시(검색어 'HOTEL' ↔ 'Hotel Sunroute')", async () => {
  respond = router([pred("g1", "a1"), pred("g2", "a2"), pred("g3", "a3")], [db(1, "Hotel Sunroute", "호텔 선루트")]);
  const { result } = renderHook(() => usePlaceSearch());
  act(() => result.current.search("HOTEL", { immediate: true }));
  await flush();
  expect(result.current.results.map((p) => p.name)).toContain("호텔 선루트");
});

it("DB 응답이 200이어도 배열이 아니면 DB 몫은 빈 목록", async () => {
  respond = router([pred("g1", "구글만")], { error: "x" });
  const { result } = renderHook(() => usePlaceSearch());
  act(() => result.current.search("구글", { immediate: true }));
  await flush();
  expect(result.current.results.map((p) => p.name)).toEqual(["구글만"]);
});

it("엔터(즉시) 검색은 기다리던 0.3초 검색을 취소해 한 번만 묻는다", async () => {
  respond = router([], []);
  const { result } = renderHook(() => usePlaceSearch());
  act(() => result.current.search("기다림"));
  act(() => result.current.search("바로", { immediate: true }));
  await flush();
  expect(calls).toHaveLength(2);
  expect(calls.every((u) => u.includes(encodeURIComponent("바로")))).toBe(true);
});

it("진행 중에 1글자로 지우면 늦게 온 결과를 버리고 빈 목록", async () => {
  const slow: ((v: unknown) => void)[] = [];
  respond = () => new Promise((r) => slow.push(r));
  const { result } = renderHook(() => usePlaceSearch());
  act(() => result.current.search("교토역", { immediate: true }));
  act(() => result.current.search("교"));
  expect(result.current.searching).toBe(false);
  await act(async () => {
    slow[0]({ ok: true, json: async () => [db(1, "Kyoto Station", "교토역")] });
    slow[1]({ ok: true, json: async () => ({ predictions: [pred("k", "교토역")] }) });
  });
  expect(result.current.results).toEqual([]);
});

it("세션 토큰: 검색끼리는 같고, 자동완성을 고른 뒤엔 새 토큰", async () => {
  respond = (url) =>
    url.includes("details") ? json({ result: { geometry: { location: { lat: 1, lng: 2 } } } }) : router([], [])(url);
  const { result } = renderHook(() => usePlaceSearch());
  act(() => result.current.search("첫검색", { immediate: true }));
  act(() => result.current.search("둘검색", { immediate: true }));
  await flush();
  const auto = calls.filter((u) => u.includes("autocomplete")).map(tokenOf);
  expect(auto[0]).toBe(auto[1]);
  await act(async () => {
    await result.current.resolvePlace({ id: "gpred-p", name: "n", address: "a", latitude: NaN, longitude: NaN, thumbnail_url: null });
  });
  expect(tokenOf(calls.find((u) => u.includes("details"))!)).toBe(auto[0]);
  act(() => result.current.search("셋검색", { immediate: true }));
  await flush();
  expect(tokenOf(calls.filter((u) => u.includes("autocomplete")).pop()!)).not.toBe(auto[0]);
});

it("resolvePlace: 상세에 이름·주소가 없으면 자동완성 값, kind는 상세 types 기준", async () => {
  respond = () => json({ result: { geometry: { location: { lat: 34.7, lng: 135.5 } }, types: ["train_station"] } });
  const { result } = renderHook(() => usePlaceSearch());
  let got: Place | null = null;
  await act(async () => {
    got = await result.current.resolvePlace({ id: "gpred-q", name: "오사카역", address: "기타구", latitude: NaN, longitude: NaN, thumbnail_url: null });
  });
  expect(got).toMatchObject({ id: "google-q", name: "오사카역", address: "기타구", latitude: 34.7, longitude: 135.5, kind: "station", source: "google" });
});

it("resolvePlace: 상세 요청이 실패(reject)하면 null", async () => {
  respond = () => Promise.reject(new TypeError("offline"));
  const { result } = renderHook(() => usePlaceSearch());
  let got: Place | null = { id: 0 } as Place;
  await act(async () => {
    got = await result.current.resolvePlace({ id: "gpred-z", name: "n", address: "", latitude: NaN, longitude: NaN, thumbnail_url: null });
  });
  expect(got).toBeNull();
});

describe("역지오코딩·poiDetails", () => {
  beforeEach(() => jest.useRealTimers());

  it("poiDetails: 주소가 없으면 '', 요청이 실패하면 null", async () => {
    respond = (url) => (url.includes("place_id=a") ? json({ result: { name: "도쿄역" } }) : Promise.reject(new Error("x")));
    expect(await poiDetails("a")).toEqual({ name: "도쿄역", address: "" });
    expect(await poiDetails("b")).toBeNull();
  });

  it("근처 검색 80m가 실패(reject)해도 300m에서 찾음", async () => {
    let n = 0;
    respond = (url) => {
      if (!url.includes("nearbysearch")) return json({});
      n++;
      return n === 1 ? Promise.reject(new Error("x")) : json({ results: [{ name: "가게", vicinity: "주소", types: ["store"], place_id: "s" }] });
    };
    expect(await reverseGeocode(35, 135)).toEqual({ name: "가게", address: "주소", placeId: "google-s" });
    expect(calls[1]).toContain("radius=300");
  });

  it("구·동 이름은 80m에서 처음 본 것을 남김(300m 것은 안 씀), vicinity 없으면 주소 ''", async () => {
    respond = (url) =>
      url.includes("radius=80")
        ? json({ results: [{ name: "덴진", types: ["sublocality"], place_id: "a" }] })
        : url.includes("radius=300")
          ? json({ results: [{ name: "주오구", vicinity: "x", types: ["political"], place_id: "b" }] })
          : url.includes("/places/nearest")
            ? json({}, false)
            : json({ results: [] });
    expect(await reverseGeocode(33.5, 130.4)).toEqual({ name: "덴진", address: "", placeId: "google-a" });
  });

  it("DB 가장 가까운 장소에 name_ko가 없으면 원래 이름", async () => {
    respond = (url) => (url.includes("nearbysearch") ? json({ results: [] }) : url.includes("/places/nearest") ? json({ place: { id: 8, name: "Nakasu", name_ko: null, address: "하카타" } }) : json({}));
    expect(await reverseGeocode(33.5, 130.4)).toEqual({ name: "Nakasu", address: "하카타", placeId: 8 });
  });

  it("아무것도 못 찾으면 null", async () => {
    respond = (url) => (url.includes("/places/nearest") ? json({ place: null }) : json({ results: [] }));
    expect(await reverseGeocode(0, 0)).toBeNull();
  });
});

describe("지도 키가 없을 때", () => {
  it("poiDetails는 묻지 않고 null, 역지오코딩은 DB만 묻고 없으면 null", async () => {
    jest.useRealTimers();
    let mod!: typeof import("@/screens/schedules/hooks/usePlaceSearch");
    jest.isolateModules(() => {
      (globalThis as { mockNoMapsKey?: boolean }).mockNoMapsKey = true;
      mod = require("@/screens/schedules/hooks/usePlaceSearch");
      (globalThis as { mockNoMapsKey?: boolean }).mockNoMapsKey = false;
    });
    respond = (url) => (url.includes("/places/nearest") ? json({ place: null }) : json({}));
    expect(await mod.poiDetails("x")).toBeNull();
    expect(calls).toHaveLength(0);
    expect(await mod.reverseGeocode(35, 135)).toBeNull();
    expect(calls).toEqual(["https://api.test/places/nearest?lat=35&lng=135"]);
  });
});
