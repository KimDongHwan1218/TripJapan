// 화면 테스트 73차 — 일정 장소 한국어 번역(utils/koreanize)·공용 사진 출처(utils/placeImage).
// koreanize는 모듈 안 캐시·받는 중 목록이 있어 테스트마다 모듈을 새로 불러옴.

type K = typeof import("@/utils/koreanize");
const STORAGE_KEY = "@ko_translations_v1";
const JA = "東京タワー";
const JA2 = "渋谷区";

function fresh(): { k: K; AS: any } {
  jest.resetModules();
  const AS = require("@react-native-async-storage/async-storage");
  const k = require("@/utils/koreanize") as K;
  return { k, AS };
}
const okRes = (body: any) => Promise.resolve({ ok: true, json: () => Promise.resolve(body) } as any);

afterEach(() => {
  jest.useRealTimers();
  (global as any).fetch = undefined;
});

describe("translateJapanese·korean", () => {
  it("일본어가 없으면 요청하지 않음", async () => {
    const { k } = fresh();
    const f = ((global as any).fetch = jest.fn());
    await k.translateJapanese(["서울", "Tokyo", ""]);
    expect(f).not.toHaveBeenCalled();
  });

  it("빈 배열이면 요청하지 않음", async () => {
    const { k } = fresh();
    const f = ((global as any).fetch = jest.fn());
    await k.translateJapanese([]);
    expect(f).not.toHaveBeenCalled();
  });

  it("일본어만 골라 중복 없이 /translate/batch로 보냄", async () => {
    const { k } = fresh();
    const f = ((global as any).fetch = jest.fn(() => okRes({ texts: [JA], translations: ["도쿄 타워"] })));
    await k.translateJapanese([JA, "서울", JA]);
    expect(f).toHaveBeenCalledTimes(1);
    const [url, init] = f.mock.calls[0] as any;
    expect(url).toBe("https://api.test/translate/batch");
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body)).toEqual({ texts: [JA] });
  });

  it("번역을 받으면 korean이 한국어를 돌려줌", async () => {
    const { k } = fresh();
    (global as any).fetch = jest.fn(() => okRes({ texts: [JA], translations: ["도쿄 타워"] }));
    await k.translateJapanese([JA]);
    expect(k.korean(JA)).toBe("도쿄 타워");
  });

  it("번역 못 한 일본어는 null", () => {
    const { k } = fresh();
    expect(k.korean(JA)).toBeNull();
  });

  it("일본어가 아닌 글은 그대로", () => {
    const { k } = fresh();
    expect(k.korean("서울역")).toBe("서울역");
    expect(k.korean("")).toBe("");
  });

  it("이미 번역된 글은 다시 요청하지 않음", async () => {
    const { k } = fresh();
    const f = ((global as any).fetch = jest.fn(() => okRes({ texts: [JA], translations: ["도쿄 타워"] })));
    await k.translateJapanese([JA]);
    await k.translateJapanese([JA]);
    expect(f).toHaveBeenCalledTimes(1);
  });

  it("응답이 ok가 아니면 번역 없음·던지지 않음", async () => {
    const { k } = fresh();
    (global as any).fetch = jest.fn(() => Promise.resolve({ ok: false } as any));
    await expect(k.translateJapanese([JA])).resolves.toBeUndefined();
    expect(k.korean(JA)).toBeNull();
  });

  it("네트워크 오류도 던지지 않음", async () => {
    const { k } = fresh();
    (global as any).fetch = jest.fn(() => Promise.reject(new Error("Network request failed")));
    await expect(k.translateJapanese([JA])).resolves.toBeUndefined();
    expect(k.korean(JA)).toBeNull();
  });

  it("실패 뒤엔 같은 글을 다시 요청할 수 있음", async () => {
    const { k } = fresh();
    const f = ((global as any).fetch = jest
      .fn()
      .mockImplementationOnce(() => Promise.reject(new Error("x")))
      .mockImplementationOnce(() => okRes({ texts: [JA], translations: ["도쿄 타워"] })));
    await k.translateJapanese([JA]);
    await k.translateJapanese([JA]);
    expect(f).toHaveBeenCalledTimes(2);
    expect(k.korean(JA)).toBe("도쿄 타워");
  });

  it("번역 칸이 빈 글은 저장하지 않음", async () => {
    const { k } = fresh();
    (global as any).fetch = jest.fn(() => okRes({ texts: [JA, JA2], translations: ["", "시부야구"] }));
    await k.translateJapanese([JA, JA2]);
    expect(k.korean(JA)).toBeNull();
    expect(k.korean(JA2)).toBe("시부야구");
  });

  it("translations가 없는 응답도 던지지 않음", async () => {
    const { k } = fresh();
    (global as any).fetch = jest.fn(() => okRes({ texts: [JA] }));
    await expect(k.translateJapanese([JA])).resolves.toBeUndefined();
    expect(k.korean(JA)).toBeNull();
  });

  it("기기 저장소의 하루 안 번역은 요청 없이 씀", async () => {
    const { k, AS } = fresh();
    await AS.setItem(STORAGE_KEY, JSON.stringify({ [JA]: { ko: "도쿄 타워", at: Date.now() - 1000 } }));
    const f = ((global as any).fetch = jest.fn());
    await k.translateJapanese([JA]);
    expect(f).not.toHaveBeenCalled();
    expect(k.korean(JA)).toBe("도쿄 타워");
  });

  it("하루 지난 기기 저장 번역은 버리고 다시 요청", async () => {
    const { k, AS } = fresh();
    await AS.setItem(STORAGE_KEY, JSON.stringify({ [JA]: { ko: "옛 번역", at: Date.now() - 24 * 3600 * 1000 - 1 } }));
    const f = ((global as any).fetch = jest.fn(() => okRes({ texts: [JA], translations: ["새 번역"] })));
    await k.translateJapanese([JA]);
    expect(f).toHaveBeenCalledTimes(1);
    expect(k.korean(JA)).toBe("새 번역");
  });

  it("기기 저장소가 깨진 JSON이어도 요청으로 진행", async () => {
    const { k, AS } = fresh();
    await AS.setItem(STORAGE_KEY, "{bad");
    const f = ((global as any).fetch = jest.fn(() => okRes({ texts: [JA], translations: ["도쿄 타워"] })));
    await k.translateJapanese([JA]);
    expect(f).toHaveBeenCalledTimes(1);
  });

  it("받으면 1초 뒤 기기에 저장", async () => {
    const { k, AS } = fresh();
    (global as any).fetch = jest.fn(() => okRes({ texts: [JA], translations: ["도쿄 타워"] }));
    await k.translateJapanese([JA]);
    expect(await AS.getItem(STORAGE_KEY)).toBeNull();
    await new Promise((r) => setTimeout(r, 1050));
    const saved = JSON.parse(await AS.getItem(STORAGE_KEY));
    expect(saved[JA].ko).toBe("도쿄 타워");
  });

  it("2.5초 안에 응답이 없으면 기다림을 끝내고, 늦게 온 번역도 저장", async () => {
    jest.useFakeTimers();
    const { k } = fresh();
    let resolve!: (v: any) => void;
    (global as any).fetch = jest.fn(() => new Promise((r) => (resolve = r)));
    const p = k.translateJapanese([JA]);
    let done = false;
    p.then(() => (done = true));
    await jest.advanceTimersByTimeAsync(2499);
    expect(done).toBe(false);
    await jest.advanceTimersByTimeAsync(1);
    expect(done).toBe(true);
    expect(k.korean(JA)).toBeNull();
    resolve({ ok: true, json: () => Promise.resolve({ texts: [JA], translations: ["늦은 번역"] }) });
    await jest.advanceTimersByTimeAsync(0);
    expect(k.korean(JA)).toBe("늦은 번역");
  });

  it("받는 중인 글은 두 번째 호출에서 다시 요청하지 않음", async () => {
    jest.useFakeTimers();
    const { k } = fresh();
    const f = ((global as any).fetch = jest.fn(() => new Promise(() => {})));
    const p1 = k.translateJapanese([JA]);
    await jest.advanceTimersByTimeAsync(0);
    const p2 = k.translateJapanese([JA]);
    await jest.advanceTimersByTimeAsync(2500);
    await Promise.all([p1, p2]);
    expect(f).toHaveBeenCalledTimes(1);
  });
});

describe("koreanizePlaces", () => {
  it("번역되면 이름·주소를 한국어로", async () => {
    const { k } = fresh();
    (global as any).fetch = jest.fn(() => okRes({ texts: [JA, JA2], translations: ["도쿄 타워", "시부야구"] }));
    const out = await k.koreanizePlaces([{ id: 1, name: JA, address: JA2 }]);
    expect(out).toEqual([{ id: 1, name: "도쿄 타워", address: "시부야구" }]);
  });

  it("번역 실패 시 이름은 원문, 주소는 빈 문자열", async () => {
    const { k } = fresh();
    (global as any).fetch = jest.fn(() => Promise.reject(new Error("x")));
    const out = await k.koreanizePlaces([{ name: JA, address: JA2 }]);
    expect(out).toEqual([{ name: JA, address: "" }]);
  });

  it("한국어 장소는 그대로·요청 없음", async () => {
    const { k } = fresh();
    const f = ((global as any).fetch = jest.fn());
    const out = await k.koreanizePlaces([{ name: "경복궁", address: "서울 종로구" }]);
    expect(out).toEqual([{ name: "경복궁", address: "서울 종로구" }]);
    expect(f).not.toHaveBeenCalled();
  });

  it("빈 목록은 빈 목록", async () => {
    const { k } = fresh();
    expect(await k.koreanizePlaces([])).toEqual([]);
  });

});

describe("placeImage", () => {
  const { commonsCredit, withPlaceImage } = require("@/utils/placeImage") as typeof import("@/utils/placeImage");
  const base = "https://commons.wikimedia.org/wiki/Special:FilePath/";

  it("null·undefined·빈 주소는 null", () => {
    expect(commonsCredit(null)).toBeNull();
    expect(commonsCredit(undefined)).toBeNull();
    expect(commonsCredit("")).toBeNull();
  });

  it("공용 주소가 아니면 null", () => {
    expect(commonsCredit("https://example.com/Special:FilePath/Bridgestone_Museum.jpg")).toBeNull();
    expect(commonsCredit("http://commons.wikimedia.org/wiki/Special:FilePath/Bridgestone_Museum.jpg")).toBeNull();
  });

  it("표에 있는 파일은 작가·라이선스·페이지 주소", () => {
    expect(commonsCredit(`${base}Bridgestone_Museum.jpg`)).toEqual({
      author: "david.orban",
      license: "CC BY 2.0",
      pageUrl: "https://commons.wikimedia.org/wiki/File:Bridgestone_Museum.jpg",
    });
  });

  it("쿼리·해시는 떼고 찾음", () => {
    expect(commonsCredit(`${base}Bridgestone_Museum.jpg?width=800`)?.author).toBe("david.orban");
    expect(commonsCredit(`${base}Bridgestone_Museum.jpg#x`)?.license).toBe("CC BY 2.0");
  });

  it("퍼센트 인코딩된 이름도 찾음", () => {
    expect(commonsCredit(`${base}Bridgestone%20Museum.jpg`)?.author).toBe("david.orban");
  });

  it("잘못된 퍼센트 인코딩은 null(던지지 않음)", () => {
    expect(commonsCredit(`${base}%E0%A4%A.jpg`)).toBeNull();
  });

  it("표에 없는 파일은 null", () => {
    expect(commonsCredit(`${base}No_Such_File_xyz.jpg`)).toBeNull();
  });

  it("withPlaceImage: 공용 사진이면 photo_credit 붙임", () => {
    const p = withPlaceImage({ id: 1, thumbnail_url: `${base}Bridgestone_Museum.jpg` });
    expect(p.photo_credit?.author).toBe("david.orban");
    expect(p.id).toBe(1);
  });

  it("withPlaceImage: 사진 없으면 같은 객체 그대로", () => {
    const src = { id: 2, thumbnail_url: null };
    expect(withPlaceImage(src)).toBe(src);
  });

  it("withPlaceImage: 다른 사진 주소면 photo_credit 없음", () => {
    const p = withPlaceImage({ thumbnail_url: "https://img.example.com/a.jpg" });
    expect("photo_credit" in p).toBe(false);
  });

});
