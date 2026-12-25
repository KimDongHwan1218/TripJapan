// 우리 서버 fetch 기본 시간 제한(utils/fetchTimeout) — 서버 주소에만 90초 abort signal, 호출자 signal·다른 주소는 그대로,
// 두 번 설치해도 한 번만 감쌈, axios 기본 timeout. 2026-12-25 오토파일럿(tests-screens-45)

const original = globalThis.fetch;
let inner: jest.Mock;
let installFetchTimeout: () => void;
let axios: typeof import("axios").default;

beforeEach(() => {
  jest.useFakeTimers();
  jest.resetModules();
  inner = jest.fn(() => Promise.resolve({ ok: true } as Response));
  globalThis.fetch = inner as unknown as typeof fetch;
  // resetModules 뒤에는 모듈이 보는 axios도 새 것 — 같은 것을 잡음
  axios = require("axios").default;
  axios.defaults.timeout = 0;
  // 모듈의 installed 플래그를 테스트마다 새로
  installFetchTimeout = require("@/utils/fetchTimeout").installFetchTimeout;
});
afterEach(() => {
  jest.useRealTimers();
  globalThis.fetch = original;
});

test("서버 주소면 signal을 붙이고, 90초가 지나면 abort", () => {
  installFetchTimeout();
  fetch("https://api.test/community/posts", { method: "GET" });
  const init = inner.mock.calls[0][1] as RequestInit;
  expect(init.method).toBe("GET");
  expect(init.signal).toBeDefined();
  jest.advanceTimersByTime(89_999);
  expect(init.signal!.aborted).toBe(false);
  jest.advanceTimersByTime(1);
  expect(init.signal!.aborted).toBe(true);
});

test("호출자가 signal을 주면(날씨 등 자체 시간 제한) 건드리지 않음", () => {
  installFetchTimeout();
  const ctrl = new AbortController();
  const init = { signal: ctrl.signal };
  fetch("https://api.test/weather", init);
  expect(inner).toHaveBeenCalledWith("https://api.test/weather", init);
});

test("다른 주소(Supabase·open-meteo)는 그대로", () => {
  installFetchTimeout();
  fetch("https://api.open-meteo.com/v1/forecast");
  expect(inner).toHaveBeenCalledWith("https://api.open-meteo.com/v1/forecast", undefined);
});

test("URL 객체도 서버 주소면 signal을 붙임", () => {
  installFetchTimeout();
  fetch(new URL("https://api.test/places?limit=30"));
  expect((inner.mock.calls[0][1] as RequestInit).signal).toBeDefined();
});

test("두 번 설치해도 한 번만 감쌈", () => {
  installFetchTimeout();
  const wrapped = globalThis.fetch;
  installFetchTimeout();
  expect(globalThis.fetch).toBe(wrapped);
});

test("axios 기본 timeout이 없으면 90초, 이미 있으면 그대로", () => {
  installFetchTimeout();
  expect(axios.defaults.timeout).toBe(90_000);
  jest.resetModules();
  axios = require("axios").default;
  axios.defaults.timeout = 5_000;
  require("@/utils/fetchTimeout").installFetchTimeout();
  expect(axios.defaults.timeout).toBe(5_000);
});
