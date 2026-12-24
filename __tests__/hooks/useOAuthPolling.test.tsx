// 카카오·구글 로그인 폴링(screens/auth/hooks/useOAuthPolling) — 로그인 화면 테스트(LoginScreen.test)가 다루지 않는 갈래만.
// 브라우저를 그냥 닫고 돌아오면 6초 뒤 버튼이 풀림(예전엔 5분 동안 빙글빙글), 그 6초 안에 결과가 오면 로그인,
// 5분 타임아웃, init이 JSON이 아닌 응답(콜드스타트 502 HTML)이면 영어 파싱 오류 대신 한국어, 화면을 떠나면 폴링이 멈춤,
// consume 주소에 secret을 붙임(인코딩), 실패 시 onError. 2026-12-24 오토파일럿(tests-screens-22). 공통 목은 __tests__/jest.setup.tsx
import { Alert, AppState, Linking } from "react-native";
import { renderHook, act } from "@testing-library/react-native";
import { useOAuthPolling } from "@/screens/auth/hooks/useOAuthPolling";

const ok = (body: unknown) => ({ ok: true, status: 200, json: async () => body });
const fetchMock = jest.fn();
let appCb: ((s: string) => void) | null = null;
const removeSub = jest.fn();

const tick = async (ms: number) => {
  await act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
  });
};

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  fetchMock.mockReset();
  appCb = null;
  global.fetch = fetchMock as unknown as typeof fetch;
  jest.spyOn(Alert, "alert").mockImplementation(() => {});
  jest.spyOn(Linking, "openURL").mockResolvedValue(true);
  jest.spyOn(AppState, "addEventListener").mockImplementation(((_: string, cb: (s: string) => void) => {
    appCb = cb;
    return { remove: removeSub };
  }) as never);
});
afterEach(() => jest.useRealTimers());

const statusUrls = () => fetchMock.mock.calls.map((c) => String(c[0])).filter((u) => u.includes("/status/"));

function setup(onSuccess = jest.fn(), onError = jest.fn()) {
  const hook = renderHook(() => useOAuthPolling("google", "구글", onSuccess, onError));
  return { ...hook, onSuccess, onError };
}

it("브라우저를 닫고 돌아오면 6초 뒤 버튼이 풀리고 폴링이 멈춤", async () => {
  fetchMock.mockImplementation(async (u: string) => (u.includes("/init") ? ok({ tempSessionId: "s1", secret: "k" }) : ok({ status: "pending" })));
  const { result } = setup();
  await act(async () => {
    await result.current.start();
  });
  expect(result.current.loading).toBe(true);
  expect(Linking.openURL).toHaveBeenCalledWith("https://api.test/auth/google/start?session=s1");
  act(() => appCb!("background"));
  act(() => appCb!("active"));
  await tick(5900);
  expect(result.current.loading).toBe(true);
  await tick(200);
  expect(result.current.loading).toBe(false);
  expect(removeSub).toHaveBeenCalled();
  const n = statusUrls().length;
  await tick(10000);
  expect(statusUrls().length).toBe(n);
  expect(Alert.alert).not.toHaveBeenCalled(); // 그냥 닫은 거라 알림 없음
});

it("앱을 떠난 적 없이 active만 오면 6초 타이머를 걸지 않음", async () => {
  fetchMock.mockImplementation(async (u: string) => (u.includes("/init") ? ok({ tempSessionId: "s1" }) : ok({ status: "pending" })));
  const { result } = setup();
  await act(async () => {
    await result.current.start();
  });
  act(() => appCb!("active"));
  await tick(7000);
  expect(result.current.loading).toBe(true);
});

it("돌아온 뒤 6초 안에 success면 consume(secret 인코딩)이 느려도 로그인", async () => {
  let resolveConsume: (v: unknown) => void = () => {};
  fetchMock.mockImplementation((u: string) => {
    if (u.includes("/init")) return Promise.resolve(ok({ tempSessionId: "s1", secret: "a b&c" }));
    if (u.includes("/status/")) return Promise.resolve(ok({ status: "success" }));
    return new Promise((r) => (resolveConsume = r));
  });
  const { result, onSuccess } = setup();
  await act(async () => {
    await result.current.start();
  });
  act(() => appCb!("background"));
  act(() => appCb!("active"));
  await tick(2000); // 첫 폴링 → success → consume 대기
  const consumeUrl = fetchMock.mock.calls.map((c) => String(c[0])).find((u) => u.includes("/consume/"));
  expect(consumeUrl).toBe("https://api.test/auth/session/consume/s1?secret=a%20b%26c");
  await tick(8000); // grace(6초)를 넘겨도 버튼을 풀지 않음
  expect(result.current.loading).toBe(true);
  await act(async () => resolveConsume(ok({ user: { id: 1 }, accessToken: "t", refreshToken: "r" })));
  expect(onSuccess).toHaveBeenCalledWith({ user: { id: 1 }, accessToken: "t", refreshToken: "r" });
  expect(result.current.loading).toBe(false);
});

it("secret이 없으면 consume 주소에 ?secret을 붙이지 않음", async () => {
  fetchMock.mockImplementation(async (u: string) => {
    if (u.includes("/init")) return ok({ tempSessionId: "s9" });
    if (u.includes("/status/")) return ok({ status: "success" });
    return ok({ user: {}, accessToken: "t", refreshToken: "r" });
  });
  const { result } = setup();
  await act(async () => {
    await result.current.start();
  });
  await tick(2000);
  expect(fetchMock.mock.calls.map((c) => String(c[0]))).toContain("https://api.test/auth/session/consume/s9");
});

it("5분 동안 pending이면 버튼이 풀리고 폴링이 멈춤", async () => {
  fetchMock.mockImplementation(async (u: string) => (u.includes("/init") ? ok({ tempSessionId: "s1" }) : ok({ status: "pending" })));
  const { result } = setup();
  await act(async () => {
    await result.current.start();
  });
  await tick(5 * 60 * 1000 - 100);
  expect(result.current.loading).toBe(true);
  await tick(200);
  expect(result.current.loading).toBe(false);
  const n = statusUrls().length;
  await tick(6000);
  expect(statusUrls().length).toBe(n);
});

it("init이 200인데 본문이 HTML(JSON 아님)이어도 알림은 한국어, onError 호출, 버튼 풀림", async () => {
  fetchMock.mockResolvedValue({ ok: true, status: 200, json: async () => { throw new SyntaxError("JSON Parse error: Unexpected character: <"); } });
  const { result, onError } = setup();
  await act(async () => {
    await result.current.start();
  });
  expect(onError).toHaveBeenCalled();
  expect(result.current.loading).toBe(false);
  const [title, msg] = (Alert.alert as jest.Mock).mock.calls[0];
  expect(title).toBe("구글 로그인 실패");
  expect(msg).not.toMatch(/JSON|Parse|Unexpected/);
});

it("브라우저 열기(openURL)가 실패해도 알림 + 버튼 풀림", async () => {
  fetchMock.mockResolvedValue(ok({ tempSessionId: "s1" }));
  (Linking.openURL as jest.Mock).mockRejectedValueOnce(new Error("No Activity found to handle Intent"));
  const { result, onError } = setup();
  await act(async () => {
    await result.current.start();
  });
  expect(onError).toHaveBeenCalled();
  expect(result.current.loading).toBe(false);
  expect((Alert.alert as jest.Mock).mock.calls[0][1]).not.toMatch(/Activity|Intent/);
});

it("화면을 떠나면(언마운트) 폴링을 멈추고 리스너를 지움", async () => {
  fetchMock.mockImplementation(async (u: string) => (u.includes("/init") ? ok({ tempSessionId: "s1" }) : ok({ status: "pending" })));
  const { result, unmount, onSuccess } = setup();
  await act(async () => {
    await result.current.start();
  });
  await tick(2000);
  const n = statusUrls().length;
  expect(n).toBe(1);
  unmount();
  expect(removeSub).toHaveBeenCalled();
  await tick(10000);
  expect(statusUrls().length).toBe(n);
  expect(onSuccess).not.toHaveBeenCalled();
});

it("init 응답을 기다리는 사이 화면을 떠나면 브라우저를 열지 않음", async () => {
  let resolveInit: (v: unknown) => void = () => {};
  fetchMock.mockImplementation(() => new Promise((r) => (resolveInit = r)));
  const { result, unmount } = setup();
  let p: Promise<void> = Promise.resolve();
  act(() => {
    p = result.current.start();
  });
  unmount();
  await act(async () => {
    resolveInit(ok({ tempSessionId: "s1" }));
    await p;
  });
  expect(Linking.openURL).not.toHaveBeenCalled();
  expect(Alert.alert).not.toHaveBeenCalled();
});
