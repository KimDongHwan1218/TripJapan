// 장소 이름·주소 번역(utils/koreanize) — 일본어만 서버 /translate/batch로, 받은 번역은 기억, 500·네트워크 실패면
// 이름은 원문·주소는 빈 값, 2.5초 넘게 늦으면 기다리지 않음(늦게 온 번역은 다음부터), 같은 글자를 동시에 두 번 요청 안 함.
// 2026-12-25 오토파일럿(tests-screens-45)
let mod: typeof import("@/utils/koreanize");
const fetchMock = jest.fn();
const ok = (body: unknown) => Promise.resolve({ ok: true, status: 200, json: async () => body } as Response);

beforeEach(() => {
  jest.resetModules();
  fetchMock.mockReset();
  global.fetch = fetchMock as unknown as typeof fetch;
  // 모듈 안 기억(cache·inflight)을 테스트마다 새로
  mod = require("@/utils/koreanize");
  // 기기 저장(1초 뒤 save)·2.5초 대기 타이머가 테스트 뒤에 남지 않게 가짜 타이머로
  jest.useFakeTimers();
});
afterEach(() => {
  jest.clearAllTimers();
  jest.useRealTimers();
});

test("한국어·영어만 있으면 요청하지 않고 그대로", async () => {
  const out = await mod.koreanizePlaces([{ name: "스타벅스", address: "Tokyo 1-2" }]);
  expect(fetchMock).not.toHaveBeenCalled();
  expect(out).toEqual([{ name: "스타벅스", address: "Tokyo 1-2" }]);
});

test("일본어만 모아(중복 없이) 서버에 보내고 번역으로 바꿈", async () => {
  fetchMock.mockImplementation(() => ok({ texts: ["東京タワー", "港区芝公園"], translations: ["도쿄 타워", "미나토구 시바공원"] }));
  const out = await mod.koreanizePlaces([
    { name: "東京タワー", address: "港区芝公園" },
    { name: "東京タワー", address: "서울" },
  ]);
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(fetchMock.mock.calls[0][0]).toBe("https://api.test/translate/batch");
  expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ texts: ["東京タワー", "港区芝公園"] });
  expect(out[0]).toEqual({ name: "도쿄 타워", address: "미나토구 시바공원" });
  expect(out[1]).toEqual({ name: "도쿄 타워", address: "서울" });
});

test("한 번 받은 번역은 기억 — 같은 글자로 다시 요청하지 않음", async () => {
  fetchMock.mockImplementation(() => ok({ texts: ["新宿"], translations: ["신주쿠"] }));
  await mod.translateJapanese(["新宿"]);
  await mod.translateJapanese(["新宿"]);
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(mod.korean("新宿")).toBe("신주쿠");
});

test("서버 500이면 이름은 일본어 원문, 주소는 빈 값(korean은 null)", async () => {
  fetchMock.mockImplementation(() => Promise.resolve({ ok: false, status: 500, json: async () => ({}) } as Response));
  const out = await mod.koreanizePlaces([{ name: "渋谷", address: "渋谷区" }]);
  expect(out).toEqual([{ name: "渋谷", address: "" }]);
  expect(mod.korean("渋谷")).toBeNull();
});

test("네트워크 오류(throw)여도 throw하지 않고 같은 결과", async () => {
  fetchMock.mockImplementation(() => Promise.reject(new TypeError("Network request failed")));
  await expect(mod.koreanizePlaces([{ name: "浅草", address: "台東区" }])).resolves.toEqual([{ name: "浅草", address: "" }]);
});

test("번역 칸이 비면 그 글자만 못 한 것으로", async () => {
  fetchMock.mockImplementation(() => ok({ texts: ["上野", "池袋"], translations: ["우에노", null] }));
  await mod.translateJapanese(["上野", "池袋"]);
  expect(mod.korean("上野")).toBe("우에노");
  expect(mod.korean("池袋")).toBeNull();
});

test("2.5초 넘게 늦으면 기다리지 않고, 늦게 온 번역은 기억해 다음부터 씀 + 받는 중엔 다시 요청 안 함", async () => {
  {
    let resolve!: (v: Response) => void;
    fetchMock.mockImplementation(() => new Promise<Response>((r) => (resolve = r)));
    const first = mod.translateJapanese(["銀座"]);
    await jest.advanceTimersByTimeAsync(2500);
    await first;
    expect(mod.korean("銀座")).toBeNull();
    // 받는 중(inflight)이라 같은 글자로 두 번째 요청을 띄우지 않음
    await mod.translateJapanese(["銀座"]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    resolve({ ok: true, status: 200, json: async () => ({ texts: ["銀座"], translations: ["긴자"] }) } as Response);
    await jest.runAllTimersAsync();
    expect(mod.korean("銀座")).toBe("긴자");
  }
});
