// 15차 — 요청 보조 함수: authFetch(401 → 갱신 → 재시도), sessionFetch(저장 토큰 붙이기),
// installFetchTimeout(우리 서버 요청에만 90초), koreanize(일본어 번역 캐시·2.5초 대기·중복 요청 막기)
const asyncStorage = () => { const m = require("@react-native-async-storage/async-storage"); return m.default ?? m; };
const realFetch = global.fetch;
let fetchMock: jest.Mock;

const res = (status: number, body?: unknown) =>
  ({ ok: status >= 200 && status < 300, status, json: async () => body }) as unknown as Response;

beforeEach(() => {
  fetchMock = jest.fn(async () => res(200));
  global.fetch = fetchMock as unknown as typeof fetch;
});
afterAll(() => {
  global.fetch = realFetch;
});

describe("authFetch", () => {
  const { authFetch } = require("@/utils/authFetch") as typeof import("@/utils/authFetch");
  const AsyncStorage = asyncStorage();
  beforeEach(() => AsyncStorage.clear());

  const authOf = (call: number) => (fetchMock.mock.calls[call][1] as RequestInit).headers as Record<string, string>;

  it("200이면 갱신하지 않고 그대로, 기존 머리는 유지", async () => {
    const refresh = jest.fn();
    const r = await authFetch("https://api.test/x", { method: "POST", headers: { "Content-Type": "application/json" } }, { token: "t1" }, refresh);
    expect(r.status).toBe(200);
    expect(refresh).not.toHaveBeenCalled();
    expect(authOf(0)).toEqual({ "Content-Type": "application/json", Authorization: "Bearer t1" });
  });

  it("토큰이 없으면 Authorization 없이 보냄", async () => {
    await authFetch("https://api.test/x", {}, { token: null }, jest.fn());
    expect(authOf(0)).toEqual({});
  });

  it("401이면 한 번 갱신해 새 토큰으로 다시 보내고 auth.token을 바꿈", async () => {
    fetchMock.mockResolvedValueOnce(res(401)).mockResolvedValueOnce(res(200));
    const auth = { token: "old" };
    const r = await authFetch("https://api.test/x", {}, auth, async () => "new");
    expect(r.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(authOf(1).Authorization).toBe("Bearer new");
    expect(auth.token).toBe("new");
  });

  it("갱신이 null이면 저장된 토큰으로 재시도", async () => {
    await AsyncStorage.setItem("accessToken", "stored");
    fetchMock.mockResolvedValueOnce(res(401));
    await authFetch("https://api.test/x", {}, { token: "old" }, async () => null);
    expect(authOf(1).Authorization).toBe("Bearer stored");
  });

  it("새 토큰이 없거나 같은 토큰이면 재시도 없이 401 그대로(무한 반복 없음)", async () => {
    fetchMock.mockResolvedValue(res(401));
    const auth = { token: "same" };
    expect((await authFetch("u", {}, auth, async () => "same")).status).toBe(401);
    expect((await authFetch("u", {}, { token: "x" }, async () => null)).status).toBe(401);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(auth.token).toBe("same");
  });

  it("재시도도 401이면 두 번째 응답을 돌려주고 더 갱신하지 않음", async () => {
    fetchMock.mockResolvedValue(res(401));
    const refresh = jest.fn(async () => "new");
    const r = await authFetch("u", {}, { token: "old" }, refresh);
    expect(r.status).toBe(401);
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("500 등 401이 아닌 오류는 갱신하지 않음", async () => {
    fetchMock.mockResolvedValueOnce(res(500));
    const refresh = jest.fn();
    expect((await authFetch("u", {}, { token: "t" }, refresh)).status).toBe(500);
    expect(refresh).not.toHaveBeenCalled();
  });
});

describe("sessionFetch", () => {
  const { sessionFetch, sessionHeaders } = require("@/utils/sessionFetch") as typeof import("@/utils/sessionFetch");
  const AsyncStorage = asyncStorage();
  beforeEach(() => AsyncStorage.clear());

  it("로그인 안 했으면 머리 없음", async () => {
    expect(await sessionHeaders()).toEqual({});
    await sessionFetch("https://api.test/posts");
    expect((fetchMock.mock.calls[0][1] as RequestInit).headers).toEqual({});
  });

  it("저장된 토큰을 붙이고 부르는 쪽 머리·옵션은 유지", async () => {
    await AsyncStorage.setItem("accessToken", "tok");
    await sessionFetch("https://api.test/posts", { method: "GET", headers: { Accept: "application/json" } });
    const init = fetchMock.mock.calls[0][1] as RequestInit;
    expect(init.method).toBe("GET");
    expect(init.headers).toEqual({ Accept: "application/json", Authorization: "Bearer tok" });
  });

  it("저장소 읽기가 실패해도 토큰 없이 보냄", async () => {
    jest.spyOn(AsyncStorage, "getItem").mockRejectedValueOnce(new Error("io"));
    expect(await sessionHeaders()).toEqual({});
  });
});

describe("installFetchTimeout", () => {
  // 90초 타이머가 남아 jest가 안 끝나지 않게 가짜 시계
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  const install = () => {
    let mod!: typeof import("@/utils/fetchTimeout");
    let axios!: any;
    jest.isolateModules(() => {
      axios = require("axios").default ?? require("axios");
      axios.defaults.timeout = 0;
      mod = require("@/utils/fetchTimeout");
    });
    mod.installFetchTimeout();
    return { mod, axios };
  };

  it("우리 서버 주소엔 signal을 붙이고 90초 뒤 끊음, axios 기본 시간 제한도 90초", async () => {
    jest.useFakeTimers();
    const { axios } = install();
    await global.fetch("https://api.test/places", { method: "GET" });
    const init = fetchMock.mock.calls[0][1] as RequestInit;
    expect(init.method).toBe("GET");
    expect(init.signal?.aborted).toBe(false);
    jest.advanceTimersByTime(89_999);
    expect(init.signal?.aborted).toBe(false);
    jest.advanceTimersByTime(1);
    expect(init.signal?.aborted).toBe(true);
    expect(axios.defaults.timeout).toBe(90_000);
  });

  it("다른 주소·URL 객체가 아닌 외부 주소, 부르는 쪽 signal은 건드리지 않음", async () => {
    install();
    await global.fetch("https://api.open-meteo.com/v1");
    expect(fetchMock.mock.calls[0][1]).toBeUndefined();
    const own = new AbortController();
    const mine = { signal: own.signal };
    await global.fetch("https://api.test/x", mine);
    expect(fetchMock.mock.calls[1][1]).toBe(mine);
  });

  it("URL 객체로 불러도 우리 서버면 signal을 붙임", async () => {
    install();
    await global.fetch(new URL("https://api.test/y"));
    expect((fetchMock.mock.calls[0][1] as RequestInit).signal).toBeDefined();
  });

  it("두 번 설치해도 한 번만 감쌈", async () => {
    const { mod } = install();
    const wrapped = global.fetch;
    mod.installFetchTimeout();
    expect(global.fetch).toBe(wrapped);
  });
});

describe("koreanize", () => {
  type K = typeof import("@/utils/koreanize");
  let k: K;
  let AsyncStorage: any;

  beforeEach(() => {
    jest.resetModules();
    AsyncStorage = asyncStorage();
    k = require("@/utils/koreanize");
  });
  afterEach(() => jest.useRealTimers());

  const translated = (texts: string[], ko: (string | null)[]) => res(200, { texts, translations: ko });

  it("일본어가 없으면 요청하지 않고 원문 그대로", async () => {
    await k.translateJapanese(["서울역", "Tokyo", ""]);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(k.korean("Tokyo")).toBe("Tokyo");
  });

  it("일본어만 중복 없이 한 번에 묻고, 받은 번역을 돌려줌", async () => {
    fetchMock.mockResolvedValueOnce(translated(["東京駅", "新宿"], ["도쿄역", "신주쿠"]));
    await k.translateJapanese(["東京駅", "新宿", "東京駅", "abc"]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(JSON.parse((fetchMock.mock.calls[0][1] as RequestInit).body as string)).toEqual({ texts: ["東京駅", "新宿"] });
    expect(k.korean("東京駅")).toBe("도쿄역");
    // 두 번째부터는 캐시
    await k.translateJapanese(["東京駅"]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("번역 실패(500·네트워크)면 일본어를 보여 주지 않음: 이름은 원문, 주소는 빈 값", async () => {
    fetchMock.mockResolvedValueOnce(res(500));
    const out = await k.koreanizePlaces([{ name: "金閣寺", address: "京都市北区", id: 1 }]);
    expect(k.korean("金閣寺")).toBeNull();
    expect(out).toEqual([{ name: "金閣寺", address: "", id: 1 }]);
    fetchMock.mockRejectedValueOnce(new Error("Network request failed"));
    await expect(k.translateJapanese(["清水寺"])).resolves.toBeUndefined();
  });

  it("빈 번역(null)은 캐시하지 않아 다음에 다시 물음", async () => {
    fetchMock.mockResolvedValueOnce(translated(["大阪"], [null]));
    await k.translateJapanese(["大阪"]);
    expect(k.korean("大阪")).toBeNull();
    fetchMock.mockResolvedValueOnce(translated(["大阪"], ["오사카"]));
    await k.translateJapanese(["大阪"]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(k.korean("大阪")).toBe("오사카");
  });

  it("서버가 2.5초 넘게 늦으면 기다리지 않고, 늦게 온 번역은 캐시에 남음 + 받는 중엔 다시 묻지 않음", async () => {
    jest.useFakeTimers();
    let resolve!: (v: Response) => void;
    fetchMock.mockImplementationOnce(() => new Promise<Response>((r) => (resolve = r)));
    const p = k.translateJapanese(["奈良"]);
    await jest.advanceTimersByTimeAsync(2500);
    await p;
    expect(k.korean("奈良")).toBeNull();
    await k.translateJapanese(["奈良"]); // 받는 중 → 요청 안 함
    expect(fetchMock).toHaveBeenCalledTimes(1);
    resolve(translated(["奈良"], ["나라"]));
    await jest.advanceTimersByTimeAsync(0);
    expect(k.korean("奈良")).toBe("나라");
  });

  it("기기 저장본: 하루 안의 것만 쓰고, 번역 뒤 1초 모아서 저장", async () => {
    jest.useFakeTimers();
    const now = Date.now();
    await AsyncStorage.setItem(
      "@ko_translations_v1",
      JSON.stringify({ 神戸: { ko: "고베", at: now - 1000 }, 札幌: { ko: "삿포로(옛)", at: now - 25 * 3600 * 1000 } })
    );
    fetchMock.mockResolvedValueOnce(translated(["札幌"], ["삿포로"]));
    await k.translateJapanese(["神戸", "札幌"]);
    expect(JSON.parse((fetchMock.mock.calls[0][1] as RequestInit).body as string).texts).toEqual(["札幌"]);
    expect(k.korean("神戸")).toBe("고베");
    expect(k.korean("札幌")).toBe("삿포로");
    await jest.advanceTimersByTimeAsync(1000);
    const saved = JSON.parse(await AsyncStorage.getItem("@ko_translations_v1"));
    expect(saved["札幌"].ko).toBe("삿포로");
  });

  it("깨진 저장본이어도 번역은 계속 됨", async () => {
    jest.useFakeTimers();
    await AsyncStorage.setItem("@ko_translations_v1", "{broken");
    fetchMock.mockResolvedValueOnce(translated(["福岡"], ["후쿠오카"]));
    await k.translateJapanese(["福岡"]);
    expect(k.korean("福岡")).toBe("후쿠오카");
  });
});
