// 화면 테스트 92차 — utils/koreanize: 일정에 넣는 장소 이름·주소의 일본어를 번역(기기 저장 → 서버 /translate/batch).
// 모듈 안 캐시가 있어 테스트마다 모듈을 새로 불러옴(jest.resetModules)
type Mod = typeof import("@/utils/koreanize");
type AS = typeof import("@react-native-async-storage/async-storage").default;

const ok = (body: unknown) => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(body) } as Response);
let fetchMock: jest.Mock;
let mod: Mod;
let storage: AS;
const KEY = "@ko_translations_v1";
const realFetch = global.fetch;

beforeEach(() => {
  jest.resetModules();
  jest.useRealTimers();
  fetchMock = jest.fn();
  global.fetch = fetchMock as unknown as typeof fetch;
  storage = require("@react-native-async-storage/async-storage").default ?? require("@react-native-async-storage/async-storage");
  mod = require("@/utils/koreanize");
});
afterAll(() => {
  global.fetch = realFetch;
});

test("일본어가 없는 글자는 요청하지 않고 korean()이 그대로 돌려줌", async () => {
  await mod.translateJapanese(["서울", "Tokyo Tower", ""]);
  expect(fetchMock).not.toHaveBeenCalled();
  expect(mod.korean("Tokyo Tower")).toBe("Tokyo Tower");
});

test("일본어만 중복 없이 한 번에 서버로 보내고, 받은 번역을 korean()이 돌려줌", async () => {
  fetchMock.mockReturnValueOnce(ok({ texts: ["東京タワー", "渋谷"], translations: ["도쿄 타워", "시부야"] }));
  await mod.translateJapanese(["東京タワー", "渋谷", "東京タワー", "서울"]);
  expect(fetchMock).toHaveBeenCalledTimes(1);
  const [url, init] = fetchMock.mock.calls[0];
  expect(url).toBe("https://api.test/translate/batch");
  expect(init.method).toBe("POST");
  expect(JSON.parse(init.body)).toEqual({ texts: ["東京タワー", "渋谷"] });
  expect(mod.korean("東京タワー")).toBe("도쿄 타워");
  expect(mod.korean("渋谷")).toBe("시부야");
});

test("이미 번역한 글자는 다시 요청하지 않음", async () => {
  fetchMock.mockReturnValueOnce(ok({ texts: ["新宿"], translations: ["신주쿠"] }));
  await mod.translateJapanese(["新宿"]);
  await mod.translateJapanese(["新宿"]);
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

test("번역 실패(500·네트워크 오류)면 korean()은 일본어 대신 null", async () => {
  fetchMock.mockReturnValueOnce(Promise.resolve({ ok: false, status: 500 } as Response));
  await mod.translateJapanese(["浅草"]);
  expect(mod.korean("浅草")).toBeNull();
  fetchMock.mockReturnValueOnce(Promise.reject(new Error("Network request failed")));
  await expect(mod.translateJapanese(["銀座"])).resolves.toBeUndefined();
  expect(mod.korean("銀座")).toBeNull();
});

test("번역 칸이 비어 있는 글자는 저장하지 않음(다음에 다시 요청)", async () => {
  fetchMock.mockReturnValueOnce(ok({ texts: ["上野", "原宿"], translations: ["우에노", ""] }));
  await mod.translateJapanese(["上野", "原宿"]);
  expect(mod.korean("上野")).toBe("우에노");
  expect(mod.korean("原宿")).toBeNull();
  fetchMock.mockReturnValueOnce(ok({ texts: ["原宿"], translations: ["하라주쿠"] }));
  await mod.translateJapanese(["上野", "原宿"]);
  expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ texts: ["原宿"] });
});

test("2.5초가 지나면 기다리지 않고 돌아오지만, 늦게 온 번역도 저장됨", async () => {
  jest.useFakeTimers();
  let resolve!: (v: Response) => void;
  fetchMock.mockReturnValueOnce(new Promise<Response>((r) => (resolve = r)));
  const p = mod.translateJapanese(["池袋"]);
  await Promise.resolve();
  await Promise.resolve();
  await jest.advanceTimersByTimeAsync(2500);
  await p;
  expect(mod.korean("池袋")).toBeNull();
  resolve({ ok: true, status: 200, json: () => Promise.resolve({ texts: ["池袋"], translations: ["이케부쿠로"] }) } as Response);
  await jest.advanceTimersByTimeAsync(0);
  expect(mod.korean("池袋")).toBe("이케부쿠로");
});

// t92-fixes(#824) 뒤: 두 번째 호출은 바로 돌아오지 않고 진행 중인 요청을 같이 기다림(요청은 여전히 한 번)
test("받는 중인 글자는 같은 글자로 요청을 또 띄우지 않고, 두 번째 호출도 그 결과를 기다림", async () => {
  let resolve!: (v: Response) => void;
  fetchMock.mockReturnValueOnce(new Promise<Response>((r) => (resolve = r)));
  const first = mod.translateJapanese(["秋葉原"]);
  await new Promise((r) => setTimeout(r, 0));
  const second = mod.translateJapanese(["秋葉原"]);
  expect(fetchMock).toHaveBeenCalledTimes(1);
  resolve({ ok: true, status: 200, json: () => Promise.resolve({ texts: ["秋葉原"], translations: ["아키하바라"] }) } as Response);
  await Promise.all([first, second]);
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(mod.korean("秋葉原")).toBe("아키하바라");
});

test("번역은 1초 뒤 기기에 저장되고, 하루 안 된 저장값은 다음 실행에서 요청 없이 씀", async () => {
  jest.useFakeTimers();
  fetchMock.mockReturnValueOnce(ok({ texts: ["京都"], translations: ["교토"] }));
  await mod.translateJapanese(["京都"]);
  expect(await storage.getItem(KEY)).toBeNull();
  await jest.advanceTimersByTimeAsync(1000);
  const saved = JSON.parse((await storage.getItem(KEY)) as string);
  expect(saved["京都"].ko).toBe("교토");
});

test("기기 저장값: 하루 안 된 것은 쓰고, 하루 지난 것은 버려 다시 요청", async () => {
  const now = Date.now();
  await storage.setItem(KEY, JSON.stringify({ 奈良: { ko: "나라", at: now - 1000 }, 神戸: { ko: "옛 고베", at: now - 25 * 3600 * 1000 } }));
  fetchMock.mockReturnValueOnce(ok({ texts: ["神戸"], translations: ["고베"] }));
  await mod.translateJapanese(["奈良", "神戸"]);
  expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ texts: ["神戸"] });
  expect(mod.korean("奈良")).toBe("나라");
  expect(mod.korean("神戸")).toBe("고베");
});

test("기기 저장값이 깨져 있어도 던지지 않고 서버로 요청", async () => {
  await storage.setItem(KEY, "{broken");
  fetchMock.mockReturnValueOnce(ok({ texts: ["札幌"], translations: ["삿포로"] }));
  await mod.translateJapanese(["札幌"]);
  expect(mod.korean("札幌")).toBe("삿포로");
});

test("koreanizePlaces: 이름은 못 고치면 원문, 주소는 못 고치면 빈 문자열(일본어를 안 보이게)", async () => {
  fetchMock.mockReturnValueOnce(ok({ texts: ["一蘭", "東京都渋谷区", "名古屋城", "愛知県名古屋市"], translations: ["이치란", "도쿄도 시부야구", "", ""] }));
  const out = await mod.koreanizePlaces([
    { id: 1, name: "一蘭", address: "東京都渋谷区" },
    { id: 2, name: "名古屋城", address: "愛知県名古屋市" },
    { id: 3, name: "Seoul Cafe", address: "123 Main St" },
  ]);
  expect(out).toEqual([
    { id: 1, name: "이치란", address: "도쿄도 시부야구" },
    { id: 2, name: "名古屋城", address: "" },
    { id: 3, name: "Seoul Cafe", address: "123 Main St" },
  ]);
});
