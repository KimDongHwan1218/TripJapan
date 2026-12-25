// 화면 테스트 44차 — 카카오·구글 로그인 폴링(useOAuthPolling): 세션 생성 502·네트워크 오류, consume 실패, 세션 만료, 성공
// 2초 폴링은 가짜 타이머로 넘김
import { renderHook, act } from "@testing-library/react-native";
import { Alert, Linking } from "react-native";
import { useOAuthPolling } from "@/screens/auth/hooks/useOAuthPolling";

const res = (status: number, body: unknown = {}) => ({ ok: status >= 200 && status < 300, status, json: async () => body });
let fetchMock: jest.Mock;
let alertSpy: jest.SpyInstance;

beforeEach(() => {
  // jest-expo 목에서 Linking.openURL은 이미 jest.fn이라 restoreAllMocks로 호출 기록이 안 지워짐 → 매번 비움
  jest.clearAllMocks();
  jest.useFakeTimers();
  fetchMock = jest.fn();
  (global as unknown as { fetch: jest.Mock }).fetch = fetchMock;
  alertSpy = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  jest.spyOn(Linking, "openURL").mockResolvedValue(true);
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

// 폴링 한 바퀴(2초 대기 + fetch·json 마이크로태스크)
const tick = async () => {
  await act(async () => {
    await jest.advanceTimersByTimeAsync(2000);
  });
};

test("세션 생성이 502면 '서버가 깨어나는 중' 알림 + onError, 버튼 풀림, 브라우저 안 엶", async () => {
  fetchMock.mockResolvedValueOnce(res(502));
  const onError = jest.fn();
  const { result } = renderHook(() => useOAuthPolling("kakao", "카카오", jest.fn(), onError));
  await act(async () => {
    await result.current.start();
  });
  expect(alertSpy).toHaveBeenCalledWith("카카오 로그인 실패", "서버가 깨어나는 중이에요. 잠시 후 다시 눌러 주세요.");
  expect(onError).toHaveBeenCalledTimes(1);
  expect(result.current.loading).toBe(false);
  expect(Linking.openURL).not.toHaveBeenCalled();
});

test("네트워크 오류(영어 메시지)면 기본 한국어 문구로 알림", async () => {
  fetchMock.mockRejectedValueOnce(new Error("Network request failed"));
  const { result } = renderHook(() => useOAuthPolling("google", "구글", jest.fn()));
  await act(async () => {
    await result.current.start();
  });
  expect(alertSpy).toHaveBeenCalledWith("구글 로그인 실패", "인터넷 연결을 확인하고 다시 시도해 주세요.");
});

test("pending 다음 success면 consume에 secret을 붙여 받고 onSuccess, 버튼 풀림", async () => {
  const data = { user: { id: 1 }, accessToken: "a", refreshToken: "r" };
  fetchMock
    .mockResolvedValueOnce(res(200, { tempSessionId: "s1", secret: "x y" }))
    .mockResolvedValueOnce(res(200, { status: "pending" }))
    .mockResolvedValueOnce(res(200, { status: "success" }))
    .mockResolvedValueOnce(res(200, data));
  const onSuccess = jest.fn();
  const { result } = renderHook(() => useOAuthPolling("kakao", "카카오", onSuccess));
  await act(async () => {
    await result.current.start();
  });
  expect(result.current.loading).toBe(true);
  expect(Linking.openURL).toHaveBeenCalledWith("https://api.test/auth/kakao/start?session=s1");
  await tick();
  expect(onSuccess).not.toHaveBeenCalled();
  await tick();
  expect(fetchMock.mock.calls[3][0]).toBe("https://api.test/auth/session/consume/s1?secret=x%20y");
  expect(onSuccess).toHaveBeenCalledWith(data);
  expect(result.current.loading).toBe(false);
});

test("consume이 400이면 onSuccess를 부르지 않고 '로그인 정보를 받지 못했어요'", async () => {
  fetchMock
    .mockResolvedValueOnce(res(200, { tempSessionId: "s2", secret: "k" }))
    .mockResolvedValueOnce(res(200, { status: "success" }))
    .mockResolvedValueOnce(res(400));
  const onSuccess = jest.fn();
  const { result } = renderHook(() => useOAuthPolling("google", "구글", onSuccess));
  await act(async () => {
    await result.current.start();
  });
  await tick();
  expect(onSuccess).not.toHaveBeenCalled();
  expect(alertSpy).toHaveBeenCalledWith("로그인 실패", "로그인 정보를 받지 못했어요. 다시 시도해주세요.");
  expect(result.current.loading).toBe(false);
});

test("status가 invalid면 '세션이 만료되었어요'", async () => {
  fetchMock.mockResolvedValueOnce(res(200, { tempSessionId: "s3" })).mockResolvedValueOnce(res(200, { status: "invalid" }));
  const { result } = renderHook(() => useOAuthPolling("kakao", "카카오", jest.fn()));
  await act(async () => {
    await result.current.start();
  });
  await tick();
  expect(alertSpy).toHaveBeenCalledWith("로그인 실패", "세션이 만료되었어요. 다시 시도해주세요.");
  expect(result.current.loading).toBe(false);
});

test("폴링 중 네트워크 오류는 넘기고 계속 폴링", async () => {
  fetchMock
    .mockResolvedValueOnce(res(200, { tempSessionId: "s4" }))
    .mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValueOnce(res(200, { status: "pending" }));
  const { result } = renderHook(() => useOAuthPolling("kakao", "카카오", jest.fn()));
  await act(async () => {
    await result.current.start();
  });
  await tick();
  await tick();
  expect(fetchMock).toHaveBeenCalledTimes(3);
  expect(alertSpy).not.toHaveBeenCalled();
  expect(result.current.loading).toBe(true);
});

test("진행 중에 다시 누르면 무시(세션을 하나만 만듦)", async () => {
  fetchMock.mockResolvedValueOnce(res(200, { tempSessionId: "s5" })).mockResolvedValue(res(200, { status: "pending" }));
  const { result, unmount } = renderHook(() => useOAuthPolling("kakao", "카카오", jest.fn()));
  await act(async () => {
    await Promise.all([result.current.start(), result.current.start()]);
  });
  const inits = fetchMock.mock.calls.filter((c) => String(c[0]).endsWith("/auth/session/init"));
  expect(inits).toHaveLength(1);
  expect(Linking.openURL).toHaveBeenCalledTimes(1);
  unmount();
});
