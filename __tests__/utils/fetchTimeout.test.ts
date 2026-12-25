// fetch 기본 시간 제한(utils/fetchTimeout) — 우리 서버 주소에만 90초 signal을 붙이고, 호출 쪽 signal·다른 주소는 그대로.
// 한 번만 감쌈. 모듈 안 installed 플래그 때문에 테스트마다 모듈을 새로 불러옴. 2026-12-25 오토파일럿(tests-screens-58)
let original: jest.Mock;
let axiosDefaults: { timeout?: number };

function install() {
  let mod: typeof import("@/utils/fetchTimeout") | undefined;
  jest.isolateModules(() => {
    mod = require("@/utils/fetchTimeout");
    axiosDefaults = require("axios").defaults;
  });
  mod!.installFetchTimeout();
  return mod!;
}

beforeEach(() => {
  original = jest.fn().mockResolvedValue({ ok: true });
  (globalThis as any).fetch = original;
});

test("우리 서버 주소면 signal을 붙여 원래 fetch로", async () => {
  install();
  await fetch("https://api.test/places?limit=30");
  expect(original).toHaveBeenCalledTimes(1);
  expect(original.mock.calls[0][1].signal).toBeDefined();
});

test("다른 주소(Supabase 등)는 손대지 않음", async () => {
  install();
  await fetch("https://example.supabase.co/rest/v1/x", { method: "GET" });
  expect(original.mock.calls[0][1]).toEqual({ method: "GET" });
});

test("호출 쪽이 signal을 주면 그대로 둠", async () => {
  install();
  const ctrl = new AbortController();
  await fetch("https://api.test/weather", { signal: ctrl.signal });
  expect(original.mock.calls[0][1].signal).toBe(ctrl.signal);
});

test("URL 객체로 불러도 우리 서버면 signal을 붙임", async () => {
  install();
  await fetch(new URL("https://api.test/x"));
  expect(original.mock.calls[0][1].signal).toBeDefined();
});

test("90초가 지나면 abort", async () => {
  jest.useFakeTimers();
  try {
    install();
    await fetch("https://api.test/slow");
    const signal: AbortSignal = original.mock.calls[0][1].signal;
    expect(signal.aborted).toBe(false);
    jest.advanceTimersByTime(90_000);
    expect(signal.aborted).toBe(true);
  } finally {
    jest.useRealTimers();
  }
});

test("두 번 불러도 한 번만 감쌈, axios 기본 시간 제한도 90초", async () => {
  const mod = install();
  const wrapped = globalThis.fetch;
  mod.installFetchTimeout();
  expect(globalThis.fetch).toBe(wrapped);
  expect(axiosDefaults.timeout).toBe(90_000);
});
