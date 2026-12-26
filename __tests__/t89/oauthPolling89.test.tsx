// 화면 테스트 89차 — screens/auth/hooks/useOAuthPolling 단독. 로그인 화면 테스트(LoginScreen.test)가 안 덮는
// 앱 상태(AppState) 회차: 브라우저에서 그냥 돌아오면 6초 뒤 버튼이 풀림·결과가 오면 안 풀림·5분 타임아웃·화면을 떠나면 폴링 멈춤,
// 구글 시작 주소·secret 없는 consume 주소·init 실패 시 onError.
// 2026-12-26 오토파일럿(tests-screens-89). 공통 목은 __tests__/jest.setup.tsx
import { Alert, AppState, Linking } from "react-native";
import { renderHook, act } from "@testing-library/react-native";
import { useOAuthPolling } from "@/screens/auth/hooks/useOAuthPolling";

const ok = (body: unknown) => ({ ok: true, status: 200, json: async () => body });
const fetchMock = jest.fn();
let appListener: ((s: string) => void) | null = null;
const removeMock = jest.fn();

const advance = (ms: number) => act(async () => { await jest.advanceTimersByTimeAsync(ms); });

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  fetchMock.mockReset();
  appListener = null;
  global.fetch = fetchMock as unknown as typeof fetch;
  jest.spyOn(Alert, "alert").mockImplementation(() => {});
  jest.spyOn(Linking, "openURL").mockResolvedValue(true);
  jest.spyOn(AppState, "addEventListener").mockImplementation(((_: string, cb: (s: string) => void) => {
    appListener = cb;
    return { remove: removeMock };
  }) as never);
});
afterEach(() => jest.useRealTimers());

const pendingForever = () => fetchMock.mockImplementation(async (url: string) =>
  url.endsWith("/init") ? ok({ tempSessionId: "s9", secret: "sec" }) : ok({ status: "pending" }));

test("구글: init 뒤 google 시작 주소로 브라우저를 엶, loading true", async () => {
  pendingForever();
  const { result } = renderHook(() => useOAuthPolling("google", "구글", jest.fn()));
  await act(async () => { result.current.start(); });
  expect(Linking.openURL).toHaveBeenCalledWith("https://api.test/auth/google/start?session=s9");
  expect(result.current.loading).toBe(true);
});

test("브라우저를 그냥 닫고 돌아오면 6초 뒤 버튼이 풀리고 리스너 제거, 그 뒤 폴링도 멈춤", async () => {
  pendingForever();
  const { result } = renderHook(() => useOAuthPolling("kakao", "카카오", jest.fn()));
  await act(async () => { result.current.start(); });
  act(() => { appListener!("background"); appListener!("active"); });
  await advance(5900);
  expect(result.current.loading).toBe(true);
  await advance(200);
  expect(result.current.loading).toBe(false);
  expect(removeMock).toHaveBeenCalled();
  const calls = fetchMock.mock.calls.length;
  await advance(6000);
  expect(fetchMock.mock.calls.length).toBe(calls);
});

test("앱을 떠난 적 없이 active만 오면 버튼을 풀지 않음", async () => {
  pendingForever();
  const { result } = renderHook(() => useOAuthPolling("kakao", "카카오", jest.fn()));
  await act(async () => { result.current.start(); });
  act(() => { appListener!("active"); });
  await advance(7000);
  expect(result.current.loading).toBe(true);
});

test("pending만 계속되면 5분 뒤 타임아웃으로 버튼이 풀리고 '시간이 지났어요' 알림(oauth-timeout-notice)", async () => {
  pendingForever();
  const { result } = renderHook(() => useOAuthPolling("kakao", "카카오", jest.fn()));
  await act(async () => { result.current.start(); });
  await advance(5 * 60 * 1000 - 1000);
  expect(result.current.loading).toBe(true);
  await advance(2000);
  expect(result.current.loading).toBe(false);
  expect(Alert.alert).toHaveBeenCalledWith("카카오 로그인", "로그인 시간이 지났어요. 다시 눌러 주세요.");
});

test("돌아와서 6초에 이미 풀렸으면 5분 타임아웃 알림은 안 뜸", async () => {
  pendingForever();
  const { result } = renderHook(() => useOAuthPolling("kakao", "카카오", jest.fn()));
  await act(async () => { result.current.start(); });
  act(() => { appListener!("background"); appListener!("active"); });
  await advance(5 * 60 * 1000 + 1000);
  expect(result.current.loading).toBe(false);
  expect(Alert.alert).not.toHaveBeenCalled();
});

test("secret 없이 온 세션이면 consume 주소에 ?secret 없음, onSuccess에 데이터", async () => {
  const onSuccess = jest.fn();
  fetchMock.mockImplementation(async (url: string) => {
    if (url.endsWith("/init")) return ok({ tempSessionId: "s1" });
    if (url.includes("/status/")) return ok({ status: "success" });
    return ok({ user: { id: 1 }, accessToken: "a", refreshToken: "r" });
  });
  const { result } = renderHook(() => useOAuthPolling("kakao", "카카오", onSuccess));
  await act(async () => { result.current.start(); });
  await advance(2000);
  expect(fetchMock.mock.calls.map((c) => c[0])).toContain("https://api.test/auth/session/consume/s1");
  expect(onSuccess).toHaveBeenCalledWith({ user: { id: 1 }, accessToken: "a", refreshToken: "r" });
  expect(result.current.loading).toBe(false);
});

test("init이 401·500이면 onError에 한국어 오류, 알림 제목은 '<라벨> 로그인 실패'", async () => {
  const onError = jest.fn();
  fetchMock.mockResolvedValue({ ok: false, status: 401, json: async () => ({}) });
  const { result } = renderHook(() => useOAuthPolling("google", "구글", jest.fn(), onError));
  await act(async () => { await result.current.start(); });
  expect(onError).toHaveBeenCalledWith(expect.objectContaining({ message: "서버가 깨어나는 중이에요. 잠시 후 다시 눌러 주세요." }));
  expect((Alert.alert as jest.Mock).mock.calls[0][0]).toBe("구글 로그인 실패");
  expect(result.current.loading).toBe(false);
});

test("화면을 떠나면(언마운트) 폴링 fetch를 더 하지 않음", async () => {
  pendingForever();
  const { result, unmount } = renderHook(() => useOAuthPolling("kakao", "카카오", jest.fn()));
  await act(async () => { result.current.start(); });
  await advance(2000);
  const calls = fetchMock.mock.calls.length;
  unmount();
  await advance(10000);
  expect(fetchMock.mock.calls.length).toBe(calls);
  expect(removeMock).toHaveBeenCalled();
});
