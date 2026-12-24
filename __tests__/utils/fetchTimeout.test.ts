// 우리 서버 fetch에 90초 시간 제한(utils/fetchTimeout) — 테스트 18차
// isolateModules 안에서 다시 불러온 axios를 써야 모듈과 같은 인스턴스
let axios: typeof import("axios").default = require("axios");

describe("installFetchTimeout", () => {
  const realFetch = global.fetch;
  let original: jest.Mock;
  let install: () => void;

  beforeEach(() => {
    jest.useFakeTimers();
    original = jest.fn().mockResolvedValue("ok");
    global.fetch = original as unknown as typeof fetch;
    jest.isolateModules(() => {
      axios = require("axios");
      axios.defaults.timeout = 0;
      install = require("@/utils/fetchTimeout").installFetchTimeout;
    });
  });
  afterEach(() => {
    jest.useRealTimers();
    global.fetch = realFetch;
  });

  it("우리 서버 주소에는 signal을 붙이고 90초 뒤 끊음", async () => {
    install();
    await fetch("https://api.test/places", { method: "GET" });
    const init = original.mock.calls[0][1] as RequestInit;
    expect(init.method).toBe("GET");
    expect(init.signal?.aborted).toBe(false);
    jest.advanceTimersByTime(89_999);
    expect(init.signal?.aborted).toBe(false);
    jest.advanceTimersByTime(1);
    expect(init.signal?.aborted).toBe(true);
  });

  it("URL 객체·Request 모양도 주소로 알아봄", async () => {
    install();
    await fetch(new URL("https://api.test/a"));
    await fetch({ url: "https://api.test/b" } as Request);
    expect((original.mock.calls[0][1] as RequestInit).signal).toBeDefined();
    expect((original.mock.calls[1][1] as RequestInit).signal).toBeDefined();
  });

  it("다른 주소나 호출부가 signal을 준 요청은 그대로 넘김", async () => {
    install();
    await fetch("https://other.example.com/x");
    expect(original.mock.calls[0][1]).toBeUndefined();
    const own = new AbortController();
    const init = { signal: own.signal };
    await fetch("https://api.test/weather", init);
    expect(original.mock.calls[1][1]).toBe(init);
  });

  it("여러 번 불러도 한 번만 감싸고, axios 기본 시간 제한도 90초(이미 있으면 그대로)", () => {
    install();
    const wrapped = global.fetch;
    install();
    expect(global.fetch).toBe(wrapped);
    expect(axios.defaults.timeout).toBe(90_000);
  });

  it("axios 시간 제한이 이미 있으면 바꾸지 않음", () => {
    axios.defaults.timeout = 5000;
    install();
    expect(axios.defaults.timeout).toBe(5000);
  });
});
