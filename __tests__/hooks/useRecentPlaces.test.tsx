// 최근 본 장소(둘러보기 '최근 본 곳') — 폰에만 저장, 같은 장소는 맨 앞으로, 최대 10개,
// 유튜버 장소는 같은 id라도 다른 장소, 여러 화면이 구독해 바로 바뀜, 저장본이 깨졌어도 빈 목록.
// 모듈 안 캐시가 있어 테스트마다 jest.resetModules 후 RNTL·AsyncStorage 목·훅을 같은 레지스트리에서 새로 불러옴
// (isolateModules로 훅만 따로 부르면 React가 두 벌이 돼 useState가 null). 2026-12-24 오토파일럿(tests-screens-13)
const KEY = "recentPlaces:v1";
type Mod = typeof import("@/hooks/useRecentPlaces");
type RNTL = typeof import("@testing-library/react-native/pure");
let AsyncStorage: typeof import("@react-native-async-storage/async-storage").default;
let mod: Mod;
let renderHook: RNTL["renderHook"];
let act: RNTL["act"];
let waitFor: RNTL["waitFor"];
let cleanup: RNTL["cleanup"];
const fresh = (): Mod => mod;
afterEach(() => cleanup());

beforeEach(() => {
  jest.resetModules();
  // pure = afterEach 정리를 스스로 걸지 않는 판(테스트 안에서 부르면 훅 등록 오류) → 정리는 아래 afterEach에서
  ({ renderHook, act, waitFor, cleanup } = require("@testing-library/react-native/pure"));
  const as = require("@react-native-async-storage/async-storage");
  AsyncStorage = as.default ?? as;
  mod = require("@/hooks/useRecentPlaces");
});

it("저장본이 없으면 빈 목록", async () => {
  const { useRecentPlaces } = fresh();
  const { result } = renderHook(() => useRecentPlaces());
  await act(async () => {});
  expect(result.current.recent).toEqual([]);
});

it("저장본을 읽어 보여 준다", async () => {
  await AsyncStorage.setItem(KEY, JSON.stringify([{ placeId: 1, name: "센소지" }]));
  const { useRecentPlaces } = fresh();
  const { result } = renderHook(() => useRecentPlaces());
  await waitFor(() => expect(result.current.recent).toEqual([{ placeId: 1, name: "센소지" }]));
});

it.each([["깨진 JSON", "{not json"], ["배열 아님", JSON.stringify({ a: 1 })]])("저장본이 %s이면 빈 목록(오류로 멈추지 않음)", async (_l, raw) => {
  await AsyncStorage.setItem(KEY, raw);
  const { useRecentPlaces, addRecentPlace } = fresh();
  const { result } = renderHook(() => useRecentPlaces());
  await act(async () => {});
  expect(result.current.recent).toEqual([]);
  await act(async () => {
    await addRecentPlace({ placeId: 3, name: "도톤보리" });
  });
  expect(result.current.recent.map((p) => p.placeId)).toEqual([3]);
});

it("같은 장소는 맨 앞으로 옮기고(문자/숫자 id 같게), 유튜버 장소는 같은 id라도 따로, 이름 없으면 무시", async () => {
  const { useRecentPlaces, addRecentPlace } = fresh();
  const { result } = renderHook(() => useRecentPlaces());
  await act(async () => {
    await addRecentPlace({ placeId: 1, name: "A" });
    await addRecentPlace({ placeId: 2, name: "B" });
    await addRecentPlace({ placeId: 1, source: "youtuber", name: "유튜버 A" });
    await addRecentPlace({ placeId: "1", name: "A 다시" });
    await addRecentPlace({ placeId: 9, name: "" });
  });
  expect(result.current.recent.map((p) => `${p.source ?? "-"}:${p.placeId}`)).toEqual(["-:1", "youtuber:1", "-:2"]);
  expect(result.current.recent[0].name).toBe("A 다시");
  expect(JSON.parse((await AsyncStorage.getItem(KEY))!)).toHaveLength(3);
});

it("최대 10개까지만 남긴다(가장 오래된 것부터 빠짐)", async () => {
  const { useRecentPlaces, addRecentPlace } = fresh();
  const { result } = renderHook(() => useRecentPlaces());
  await act(async () => {
    for (let i = 1; i <= 12; i++) await addRecentPlace({ placeId: i, name: `P${i}` });
  });
  expect(result.current.recent).toHaveLength(10);
  expect(result.current.recent[0].placeId).toBe(12);
  expect(result.current.recent[9].placeId).toBe(3);
});

it("두 화면이 같은 목록을 구독 — 한쪽에서 추가·지우면 다른 쪽도 바로 바뀌고 저장본도 비워짐", async () => {
  const { useRecentPlaces, addRecentPlace } = fresh();
  const hub = renderHook(() => useRecentPlaces());
  const other = renderHook(() => useRecentPlaces());
  await act(async () => {
    await addRecentPlace({ placeId: 5, name: "E" });
  });
  expect(hub.result.current.recent.map((p) => p.placeId)).toEqual([5]);
  expect(other.result.current.recent.map((p) => p.placeId)).toEqual([5]);
  act(() => other.result.current.clear());
  expect(hub.result.current.recent).toEqual([]);
  await waitFor(async () => expect(await AsyncStorage.getItem(KEY)).toBe("[]"));
});

it("화면을 떠난 뒤 추가돼도 오류 없이 무시(구독 해제)", async () => {
  const { useRecentPlaces, addRecentPlace } = fresh();
  const h = renderHook(() => useRecentPlaces());
  await act(async () => {});
  h.unmount();
  await expect(addRecentPlace({ placeId: 1, name: "A" })).resolves.toBeUndefined();
});
