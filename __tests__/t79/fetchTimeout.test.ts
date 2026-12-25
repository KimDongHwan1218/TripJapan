// 79차 — utils/fetchTimeout: 우리 서버 fetch에만 90초 시간 제한, axios 기본값, 한 번만 설치
// installed가 모듈 변수라 테스트마다 jest.isolateModules로 새로 불러온다.
import type axios from "axios";

type Install = () => void;
const realFetch = globalThis.fetch;
let inner: jest.Mock;
// isolateModules 안에선 axios도 새로 불러와지므로 모듈이 보는 axios를 같이 꺼낸다
let isoAxios: typeof axios;

function load(preTimeout = 0): Install {
  let fn!: Install;
  jest.isolateModules(() => {
    isoAxios = require("axios").default ?? require("axios");
    isoAxios.defaults.timeout = preTimeout;
    fn = require("@/utils/fetchTimeout").installFetchTimeout;
  });
  return fn;
}

beforeEach(() => {
  jest.useFakeTimers();
  inner = jest.fn(() => Promise.resolve({ ok: true }));
  globalThis.fetch = inner as unknown as typeof fetch;
});

afterEach(() => {
  jest.useRealTimers();
  globalThis.fetch = realFetch;
});

describe("installFetchTimeout", () => {
  it("우리 서버 주소엔 signal을 붙인다", () => {
    load()();
    fetch("https://api.test/places");
    const init = inner.mock.calls[0][1];
    expect(init.signal).toBeDefined();
    expect(init.signal.aborted).toBe(false);
  });

  it("90초 뒤 abort, 그 전엔 abort 안 됨", () => {
    load()();
    fetch("https://api.test/places");
    const signal: AbortSignal = inner.mock.calls[0][1].signal;
    jest.advanceTimersByTime(89_999);
    expect(signal.aborted).toBe(false);
    jest.advanceTimersByTime(1);
    expect(signal.aborted).toBe(true);
  });

  it("다른 주소(Supabase 등)는 init을 건드리지 않는다", () => {
    load()();
    const init = { method: "GET" };
    fetch("https://xyz.supabase.co/rest", init);
    expect(inner.mock.calls[0][1]).toBe(init);
  });

  it("호출하는 쪽이 signal을 주면 그대로 둔다", () => {
    load()();
    const ctrl = new AbortController();
    fetch("https://api.test/weather", { signal: ctrl.signal });
    expect(inner.mock.calls[0][1].signal).toBe(ctrl.signal);
  });

  it("원래 init 값(method·headers·body)은 유지한다", () => {
    load()();
    fetch("https://api.test/posts", { method: "POST", headers: { a: "1" }, body: "x" });
    expect(inner.mock.calls[0][1]).toMatchObject({ method: "POST", headers: { a: "1" }, body: "x" });
  });

  it("URL 객체 입력도 우리 서버로 알아본다", () => {
    load()();
    fetch(new URL("https://api.test/places"));
    expect(inner.mock.calls[0][1]?.signal).toBeDefined();
  });

  it("Request 비슷한 객체(url 속성)도 알아본다", () => {
    load()();
    fetch({ url: "https://api.test/x" } as unknown as Request);
    expect(inner.mock.calls[0][1]?.signal).toBeDefined();
  });

  it("(현재 동작) 접두사만 비교 — api.test.evil.com 같은 주소도 우리 서버로 친다", () => {
    load()();
    fetch("https://api.test.evil.com/x");
    expect(inner.mock.calls[0][1]?.signal).toBeDefined();
  });

  it("두 번 설치해도 한 번만 감싼다", () => {
    const install = load();
    install();
    const wrapped = globalThis.fetch;
    install();
    expect(globalThis.fetch).toBe(wrapped);
  });

  it("axios 기본 시간 제한이 없으면 90초로", () => {
    load()();
    expect(isoAxios.defaults.timeout).toBe(90_000);
  });

  it("axios 기본 시간 제한이 이미 있으면 그대로", () => {
    load(5000)();
    expect(isoAxios.defaults.timeout).toBe(5000);
  });
});
