// 화면 테스트 68차 — 로그인 폴링 훅(screens/auth/hooks/useOAuthPolling): 세션 실패·연타 막기·돌아와서 기다리기(6초)·
// 5분 타임아웃·status invalid·consume 실패·네트워크 오류 뒤 계속·언마운트 뒤 멈춤. fetch·Linking·AppState·Alert는 목, 가짜 타이머.
import { act, renderHook } from "@testing-library/react-native";
import { Alert, AppState, Linking } from "react-native";
import { useOAuthPolling } from "@/screens/auth/hooks/useOAuthPolling";

type Res = { ok?: boolean; json?: () => any };
const res = (body: any, ok = true): Res => ({ ok, json: async () => body });

let appStateHandler: ((s: string) => void) | null;
const removeSub = jest.fn();
let fetchMock: jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
  jest.useFakeTimers();
  appStateHandler = null;
  removeSub.mockReset();
  jest.spyOn(AppState, "addEventListener").mockImplementation(((_: string, h: any) => {
    appStateHandler = h;
    return { remove: removeSub };
  }) as any);
  jest.spyOn(Linking, "openURL").mockResolvedValue(true as any);
  jest.spyOn(Alert, "alert").mockImplementation(() => {});
  fetchMock = jest.fn();
  (global as any).fetch = fetchMock;
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

// 마이크로태스크(await) 비우기
const flush = async () => {
  for (let i = 0; i < 10; i++) await Promise.resolve();
};
const tick = async (ms: number) => {
  await act(async () => {
    jest.advanceTimersByTime(ms);
    await flush();
  });
};

function setup(provider: "kakao" | "google" = "kakao") {
  const onSuccess = jest.fn();
  const onError = jest.fn();
  const h = renderHook(() => useOAuthPolling(provider, provider === "kakao" ? "카카오" : "구글", onSuccess, onError));
  return { ...h, onSuccess, onError };
}
const start = async (h: ReturnType<typeof setup>) => {
  await act(async () => {
    h.result.current.start();
    await flush();
  });
};
const initOk = () => fetchMock.mockResolvedValueOnce(res({ tempSessionId: "S1", secret: "a b" }));

describe("useOAuthPolling — 시작·세션 만들기", () => {
  it("처음엔 loading false", () => {
    const h = setup();
    expect(h.result.current.loading).toBe(false);
  });

  it("세션 init이 HTTP 실패(콜드스타트 502)면 깨어나는 중 안내, loading 풀림, onError", async () => {
    fetchMock.mockResolvedValueOnce(res(null, false));
    const h = setup();
    await start(h);
    expect(h.result.current.loading).toBe(false);
    expect(h.onError).toHaveBeenCalled();
    expect(Alert.alert).toHaveBeenCalledWith("카카오 로그인 실패", "서버가 깨어나는 중이에요. 잠시 후 다시 눌러 주세요.");
    expect(Linking.openURL).not.toHaveBeenCalled();
  });

  it("init 네트워크 예외면 라벨 붙은 실패 알림", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("Network request failed"));
    const h = setup("google");
    await start(h);
    expect((Alert.alert as jest.Mock).mock.calls[0][0]).toBe("구글 로그인 실패");
    expect(h.result.current.loading).toBe(false);
  });

  it("성공하면 provider 시작 주소를 세션 id로 열고 loading true", async () => {
    initOk();
    const h = setup("google");
    await start(h);
    expect(fetchMock).toHaveBeenCalledWith("https://api.test/auth/session/init");
    expect(Linking.openURL).toHaveBeenCalledWith("https://api.test/auth/google/start?session=S1");
    expect(h.result.current.loading).toBe(true);
  });

  it("진행 중에 다시 눌러도 세션을 또 만들지 않음(연타)", async () => {
    initOk();
    const h = setup();
    await act(async () => {
      h.result.current.start();
      h.result.current.start();
      await flush();
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(Linking.openURL).toHaveBeenCalledTimes(1);
  });

  it("브라우저 열기가 실패하면 실패 알림 후 다시 누를 수 있음", async () => {
    initOk();
    (Linking.openURL as jest.Mock).mockRejectedValueOnce(new Error("no browser"));
    const h = setup();
    await start(h);
    expect(Alert.alert).toHaveBeenCalled();
    expect(h.result.current.loading).toBe(false);
    initOk();
    await start(h);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

describe("useOAuthPolling — 폴링 결과", () => {
  it("pending이면 계속 2초마다 status를 물음", async () => {
    initOk();
    fetchMock.mockResolvedValue(res({ status: "pending" }));
    const h = setup();
    await start(h);
    await tick(2000);
    await tick(2000);
    const statusCalls = fetchMock.mock.calls.filter((c) => String(c[0]).includes("/status/S1"));
    expect(statusCalls).toHaveLength(2);
    expect(h.result.current.loading).toBe(true);
  });

  it("success → consume(secret 인코딩) → onSuccess, loading 풀림", async () => {
    initOk();
    const data = { user: { id: 1 }, accessToken: "A", refreshToken: "R" };
    fetchMock.mockResolvedValueOnce(res({ status: "success" })).mockResolvedValueOnce(res(data));
    const h = setup();
    await start(h);
    await tick(2000);
    expect(fetchMock).toHaveBeenCalledWith("https://api.test/auth/session/consume/S1?secret=a%20b");
    expect(h.onSuccess).toHaveBeenCalledWith(data);
    expect(h.result.current.loading).toBe(false);
  });

  it("secret이 없으면 consume 주소에 ?secret을 붙이지 않음", async () => {
    fetchMock.mockResolvedValueOnce(res({ tempSessionId: "S2" }));
    fetchMock.mockResolvedValueOnce(res({ status: "success" })).mockResolvedValueOnce(res({ accessToken: "A" }));
    const h = setup();
    await start(h);
    await tick(2000);
    expect(fetchMock).toHaveBeenCalledWith("https://api.test/auth/session/consume/S2");
  });

  it("consume이 HTTP 실패면 onSuccess 없이 '로그인 정보를 받지 못했어요'", async () => {
    initOk();
    fetchMock.mockResolvedValueOnce(res({ status: "success" })).mockResolvedValueOnce(res(null, false));
    const h = setup();
    await start(h);
    await tick(2000);
    expect(h.onSuccess).not.toHaveBeenCalled();
    expect(Alert.alert).toHaveBeenCalledWith("로그인 실패", "로그인 정보를 받지 못했어요. 다시 시도해주세요.");
    expect(h.result.current.loading).toBe(false);
  });

  it("invalid면 세션 만료 안내 후 폴링 멈춤", async () => {
    initOk();
    fetchMock.mockResolvedValueOnce(res({ status: "invalid" }));
    const h = setup();
    await start(h);
    await tick(2000);
    expect(Alert.alert).toHaveBeenCalledWith("로그인 실패", "세션이 만료되었어요. 다시 시도해주세요.");
    const n = fetchMock.mock.calls.length;
    await tick(6000);
    expect(fetchMock.mock.calls.length).toBe(n);
  });

  it("status 요청이 네트워크 오류여도 다음 회차에 다시 물음", async () => {
    initOk();
    fetchMock.mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce(res({ status: "pending" }));
    const h = setup();
    await start(h);
    await tick(2000);
    await tick(2000);
    expect(fetchMock.mock.calls.filter((c) => String(c[0]).includes("/status/")).length).toBe(2);
    expect(Alert.alert).not.toHaveBeenCalled();
  });

  it("알 수 없는 status('weird')는 pending처럼 계속", async () => {
    initOk();
    fetchMock.mockResolvedValue(res({ status: "weird" }));
    const h = setup();
    await start(h);
    await tick(2000);
    await tick(2000);
    expect(h.result.current.loading).toBe(true);
    expect(Alert.alert).not.toHaveBeenCalled();
  });
});

describe("useOAuthPolling — 타이머·앱 상태", () => {
  it("5분이 지나면 조용히 포기(알림 없이 loading 풀림), 리스너 제거", async () => {
    initOk();
    fetchMock.mockResolvedValue(res({ status: "pending" }));
    const h = setup();
    await start(h);
    await tick(5 * 60 * 1000);
    expect(h.result.current.loading).toBe(false);
    expect(Alert.alert).not.toHaveBeenCalled();
    expect(removeSub).toHaveBeenCalled();
  });

  it("앱을 떠났다 돌아온 뒤 6초 안에 결과가 없으면 버튼을 풂", async () => {
    initOk();
    fetchMock.mockResolvedValue(res({ status: "pending" }));
    const h = setup();
    await start(h);
    act(() => appStateHandler!("background"));
    act(() => appStateHandler!("active"));
    await tick(5999);
    expect(h.result.current.loading).toBe(true);
    await tick(1);
    expect(h.result.current.loading).toBe(false);
  });

  it("떠난 적 없이 active만 오면 기다리기 타이머를 걸지 않음", async () => {
    initOk();
    fetchMock.mockResolvedValue(res({ status: "pending" }));
    const h = setup();
    await start(h);
    act(() => appStateHandler!("active"));
    await tick(8000);
    expect(h.result.current.loading).toBe(true);
  });

  it("돌아온 뒤 기다리는 중 success가 오면 6초가 지나도 성공 처리", async () => {
    initOk();
    let resolveConsume: (v: Res) => void = () => {};
    fetchMock
      .mockResolvedValueOnce(res({ status: "success" }))
      .mockReturnValueOnce(new Promise<Res>((r) => (resolveConsume = r)));
    const h = setup();
    await start(h);
    act(() => appStateHandler!("background"));
    act(() => appStateHandler!("active"));
    await tick(2000); // status success → consume 대기
    await tick(6000); // 기다리기 타이머는 꺼졌어야
    expect(h.result.current.loading).toBe(true);
    await act(async () => {
      resolveConsume(res({ accessToken: "A" }));
      await flush();
    });
    expect(h.onSuccess).toHaveBeenCalledWith({ accessToken: "A" });
  });

  it("언마운트하면 폴링이 더 돌지 않음", async () => {
    initOk();
    fetchMock.mockResolvedValue(res({ status: "pending" }));
    const h = setup();
    await start(h);
    h.unmount();
    const n = fetchMock.mock.calls.length;
    await tick(10000);
    expect(fetchMock.mock.calls.length).toBe(n);
    expect(removeSub).toHaveBeenCalled();
  });

  it("init 응답 전에 언마운트하면 브라우저를 열지 않음", async () => {
    let resolveInit: (v: Res) => void = () => {};
    fetchMock.mockReturnValueOnce(new Promise<Res>((r) => (resolveInit = r)));
    const h = setup();
    await start(h);
    h.unmount();
    await act(async () => {
      resolveInit(res({ tempSessionId: "S9", secret: "x" }));
      await flush();
    });
    expect(Linking.openURL).not.toHaveBeenCalled();
    expect(Alert.alert).not.toHaveBeenCalled();
  });
});
