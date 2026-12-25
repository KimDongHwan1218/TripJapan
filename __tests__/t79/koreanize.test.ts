// 79차 — utils/koreanize: 일본어만 번역 요청, 같은 글자 중복 요청 막기, 2.5초 기다림, 실패 시 null/빈 주소
// cache·inflight·loaded가 모듈 변수라 테스트마다 jest.isolateModules로 새로 불러온다.
import AsyncStorage from "@react-native-async-storage/async-storage";

type Mod = typeof import("@/utils/koreanize");
const realFetch = globalThis.fetch;
let fetchMock: jest.Mock;

function load(): Mod {
  let m!: Mod;
  jest.isolateModules(() => {
    m = require("@/utils/koreanize");
  });
  return m;
}

const ok = (texts: string[], translations: (string | null)[]) =>
  Promise.resolve({ ok: true, json: () => Promise.resolve({ texts, translations }) });

beforeEach(async () => {
  await AsyncStorage.clear();
  jest.clearAllMocks();
  fetchMock = jest.fn();
  globalThis.fetch = fetchMock as unknown as typeof fetch;
});
afterEach(() => {
  globalThis.fetch = realFetch;
  jest.useRealTimers();
});

describe("translateJapanese", () => {
  it("일본어가 없으면 요청하지 않는다", async () => {
    const m = load();
    await m.translateJapanese(["Tokyo Tower", "도쿄", ""]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("일본어만 골라 중복 없이 /translate/batch로 보낸다", async () => {
    fetchMock.mockImplementation(() => ok(["東京", "大阪"], ["도쿄", "오사카"]));
    const m = load();
    await m.translateJapanese(["東京", "Seoul", "東京", "大阪"]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.test/translate/batch");
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body)).toEqual({ texts: ["東京", "大阪"] });
  });

  it("번역된 글자는 korean()으로 꺼낼 수 있고 다시 요청하지 않는다", async () => {
    fetchMock.mockImplementation(() => ok(["東京"], ["도쿄"]));
    const m = load();
    await m.translateJapanese(["東京"]);
    expect(m.korean("東京")).toBe("도쿄");
    await m.translateJapanese(["東京"]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("번역이 빈 값인 글자는 저장하지 않는다", async () => {
    fetchMock.mockImplementation(() => ok(["東京", "大阪"], ["도쿄", ""]));
    const m = load();
    await m.translateJapanese(["東京", "大阪"]);
    expect(m.korean("大阪")).toBeNull();
  });

  it("응답이 ok가 아니면 저장 없이 끝난다", async () => {
    fetchMock.mockResolvedValue({ ok: false, json: () => Promise.reject(new Error("x")) });
    const m = load();
    await expect(m.translateJapanese(["東京"])).resolves.toBeUndefined();
    expect(m.korean("東京")).toBeNull();
  });

  it("네트워크 오류도 던지지 않는다", async () => {
    fetchMock.mockRejectedValue(new Error("Network request failed"));
    const m = load();
    await expect(m.translateJapanese(["東京"])).resolves.toBeUndefined();
  });

  it("받는 중인 글자는 다시 요청하지 않는다", async () => {
    let resolve!: (v: unknown) => void;
    fetchMock.mockImplementation(() => new Promise((r) => (resolve = r)));
    const m = load();
    const first = m.translateJapanese(["東京"]);
    await new Promise((r) => setImmediate(r));
    const second = m.translateJapanese(["東京"]);
    await second;
    expect(fetchMock).toHaveBeenCalledTimes(1);
    resolve({ ok: true, json: () => Promise.resolve({ texts: ["東京"], translations: ["도쿄"] }) });
    await first;
    expect(m.korean("東京")).toBe("도쿄");
  });

  it("2.5초가 지나면 기다림을 끝내고, 늦게 온 번역도 저장한다", async () => {
    jest.useFakeTimers();
    let resolve!: (v: unknown) => void;
    fetchMock.mockImplementation(() => new Promise((r) => (resolve = r)));
    const m = load();
    let done = false;
    const p = m.translateJapanese(["東京"]).then(() => (done = true));
    await jest.advanceTimersByTimeAsync(2499);
    expect(done).toBe(false);
    await jest.advanceTimersByTimeAsync(1);
    await p;
    expect(done).toBe(true);
    expect(m.korean("東京")).toBeNull();
    resolve({ ok: true, json: () => Promise.resolve({ texts: ["東京"], translations: ["도쿄"] }) });
    await jest.advanceTimersByTimeAsync(0);
    expect(m.korean("東京")).toBe("도쿄");
  });

  it("번역 후 1초 뒤 기기에 저장한다", async () => {
    jest.useFakeTimers();
    fetchMock.mockImplementation(() => ok(["東京"], ["도쿄"]));
    const m = load();
    await m.translateJapanese(["東京"]);
    expect(AsyncStorage.setItem).not.toHaveBeenCalled();
    await jest.advanceTimersByTimeAsync(1000);
    expect(AsyncStorage.setItem).toHaveBeenCalledWith("@ko_translations_v1", expect.any(String));
    const saved = JSON.parse((AsyncStorage.setItem as jest.Mock).mock.calls[0][1]);
    expect(saved["東京"].ko).toBe("도쿄");
  });

  it("기기에 저장된 하루 안의 번역은 요청 없이 쓴다", async () => {
    await AsyncStorage.setItem("@ko_translations_v1", JSON.stringify({ 東京: { ko: "도쿄", at: Date.now() - 1000 } }));
    const m = load();
    await m.translateJapanese(["東京"]);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(m.korean("東京")).toBe("도쿄");
  });

  it("하루 지난 기기 저장 번역은 버리고 다시 요청한다", async () => {
    await AsyncStorage.setItem(
      "@ko_translations_v1",
      JSON.stringify({ 東京: { ko: "옛번역", at: Date.now() - 24 * 60 * 60 * 1000 - 1 } }),
    );
    fetchMock.mockImplementation(() => ok(["東京"], ["도쿄"]));
    const m = load();
    await m.translateJapanese(["東京"]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(m.korean("東京")).toBe("도쿄");
  });

  it("기기 저장 값이 깨진 JSON이어도 던지지 않고 요청으로 넘어간다", async () => {
    await AsyncStorage.setItem("@ko_translations_v1", "{broken");
    fetchMock.mockImplementation(() => ok(["東京"], ["도쿄"]));
    const m = load();
    await expect(m.translateJapanese(["東京"])).resolves.toBeUndefined();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe("korean", () => {
  it("일본어가 없으면 그대로", () => {
    expect(load().korean("Tokyo")).toBe("Tokyo");
  });
  it("빈 문자열도 그대로", () => {
    expect(load().korean("")).toBe("");
  });
  it("번역 못 한 일본어는 null", () => {
    expect(load().korean("渋谷")).toBeNull();
  });
});

describe("koreanizePlaces", () => {
  it("이름은 번역 없으면 원문, 주소는 번역 없으면 빈 값", async () => {
    fetchMock.mockImplementation(() => ok(["東京タワー", "東京都港区"], [null, null]));
    const m = load();
    const r = await m.koreanizePlaces([{ id: 1, name: "東京タワー", address: "東京都港区" }]);
    expect(r).toEqual([{ id: 1, name: "東京タワー", address: "" }]);
  });

  it("번역되면 이름·주소 둘 다 한국어, 다른 필드는 유지", async () => {
    fetchMock.mockImplementation(() => ok(["東京タワー", "東京都港区"], ["도쿄 타워", "도쿄도 미나토구"]));
    const m = load();
    const r = await m.koreanizePlaces([{ id: 1, lat: 35, name: "東京タワー", address: "東京都港区" }]);
    expect(r[0]).toEqual({ id: 1, lat: 35, name: "도쿄 타워", address: "도쿄도 미나토구" });
  });

  it("일본어 없는 장소는 요청 없이 그대로", async () => {
    const m = load();
    const r = await m.koreanizePlaces([{ name: "Lawson", address: "Shibuya 1-1" }]);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(r).toEqual([{ name: "Lawson", address: "Shibuya 1-1" }]);
  });

  it("빈 배열은 빈 배열", async () => {
    expect(await load().koreanizePlaces([])).toEqual([]);
  });
});
