// 일본어 이름·주소 번역(utils/koreanize) — 기기 저장·서버 요청·2.5초 대기·중복 요청 막기. 테스트 18차
import AsyncStorage from "@react-native-async-storage/async-storage";

type Mod = typeof import("@/utils/koreanize");

const KEY = "@ko_translations_v1";
const JA1 = "東京タワー";
const JA2 = "東京都港区芝公園";

function load(): Mod {
  let m!: Mod;
  jest.isolateModules(() => {
    m = require("@/utils/koreanize");
  });
  return m;
}

function okResponse(texts: string[], translations: (string | null)[]) {
  return { ok: true, json: async () => ({ texts, translations }) } as unknown as Response;
}

describe("koreanize", () => {
  const fetchMock = jest.fn();
  beforeEach(async () => {
    await AsyncStorage.clear();
    fetchMock.mockReset();
    global.fetch = fetchMock as unknown as typeof fetch;
  });
  afterEach(() => jest.useRealTimers());

  it("일본어가 없으면 서버에 묻지 않고 원문", async () => {
    const m = load();
    await m.translateJapanese(["서울", "Tokyo", ""]);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(m.korean("Tokyo")).toBe("Tokyo");
  });

  it("번역을 못 받은 일본어는 null(화면에 일본어를 보이지 않음)", () => {
    const m = load();
    expect(m.korean(JA1)).toBeNull();
  });

  it("서버 번역을 받아 저장하고, 같은 글자는 다시 묻지 않음(중복도 한 번만)", async () => {
    fetchMock.mockResolvedValue(okResponse([JA1], ["도쿄 타워"]));
    const m = load();
    await m.translateJapanese([JA1, JA1]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ texts: [JA1] });
    expect(fetchMock.mock.calls[0][0]).toBe("https://api.test/translate/batch");
    expect(m.korean(JA1)).toBe("도쿄 타워");
    await m.translateJapanese([JA1]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("koreanizePlaces: 이름은 못 바꾸면 원문, 주소는 못 바꾸면 빈 값", async () => {
    fetchMock.mockResolvedValue(okResponse([JA1, JA2], [null, "도쿄도 미나토구"]));
    const m = load();
    const [p] = await m.koreanizePlaces([{ id: 1, name: JA1, address: JA2 }]);
    expect(p).toEqual({ id: 1, name: JA1, address: "도쿄도 미나토구" });
    fetchMock.mockResolvedValue({ ok: false } as Response);
    const [q] = await m.koreanizePlaces([{ name: "ラーメン", address: "大阪市" }]);
    expect(q).toEqual({ name: "ラーメン", address: "" });
  });

  it("요청 실패(네트워크·이상한 응답)에도 throw하지 않음", async () => {
    fetchMock.mockRejectedValue(new Error("offline"));
    const m = load();
    await expect(m.translateJapanese([JA1])).resolves.toBeUndefined();
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({}) } as unknown as Response);
    await expect(m.translateJapanese([JA2])).resolves.toBeUndefined();
    expect(m.korean(JA2)).toBeNull();
  });

  it("2.5초가 지나면 기다리지 않고 돌아가되, 늦게 온 번역도 저장됨 — 받는 동안 같은 글자는 다시 묻지 않음", async () => {
    jest.useFakeTimers();
    let resolve!: (r: Response) => void;
    fetchMock.mockReturnValue(new Promise<Response>((r) => (resolve = r)));
    const m = load();
    let done = false;
    const p = m.translateJapanese([JA1]).then(() => (done = true));
    await jest.advanceTimersByTimeAsync(2500);
    await p;
    expect(done).toBe(true);
    expect(m.korean(JA1)).toBeNull();
    await m.translateJapanese([JA1]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    resolve(okResponse([JA1], ["도쿄 타워"]));
    await jest.advanceTimersByTimeAsync(0);
    expect(m.korean(JA1)).toBe("도쿄 타워");
    // 1초 뒤 기기에 저장
    await jest.advanceTimersByTimeAsync(1000);
    const saved = JSON.parse((await AsyncStorage.getItem(KEY)) as string);
    expect(saved[JA1].ko).toBe("도쿄 타워");
  });

  it("기기 저장본은 하루 안 것만 쓰고 오래된 건 다시 물음", async () => {
    const now = Date.now();
    await AsyncStorage.setItem(
      KEY,
      JSON.stringify({ [JA1]: { ko: "도쿄 타워", at: now - 1000 }, [JA2]: { ko: "옛 번역", at: now - 25 * 3600 * 1000 } }),
    );
    fetchMock.mockResolvedValue(okResponse([JA2], ["새 번역"]));
    const m = load();
    await m.translateJapanese([JA1, JA2]);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ texts: [JA2] });
    expect(m.korean(JA1)).toBe("도쿄 타워");
    expect(m.korean(JA2)).toBe("새 번역");
  });

  it("기기 저장본이 깨져 있어도 서버로 넘어감", async () => {
    await AsyncStorage.setItem(KEY, "{broken");
    fetchMock.mockResolvedValue(okResponse([JA1], ["도쿄 타워"]));
    const m = load();
    await m.translateJapanese([JA1]);
    expect(m.korean(JA1)).toBe("도쿄 타워");
  });
});
