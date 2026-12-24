// 푸시 알림 토큰 등록·해제(services/notifications) — 서버에 남은 폰 토큰 때문에 끈 알림이 계속 오던 버그들(21·23·25·27차)의
// 규칙을 고정: 성공 때만 기기 기록 정리, 실패·오프라인이면 '지울 토큰'을 남겨 다음 시작 때 로그인 없는 길로 다시 지움,
// 30일 지난 기록은 버림, 권한·설정이 꺼져 있으면 조용히 등록하지 않음, 등록·해제는 한 줄로 세움.
// 모듈 안 상태(chain·isExpoGo)가 있어 테스트마다 resetModules 후 새로 불러옴. 2026-12-24 오토파일럿(tests-screens-20)

const PUSH_TOKEN_KEY = "push_token";
const PENDING_KEY = "push_unregister_pending";
const SETTINGS_KEY = "notification_settings";

type Mod = typeof import("@/services/notifications");
let mod: Mod;
let AsyncStorage: { getItem: (k: string) => Promise<string | null>; setItem: (k: string, v: string) => Promise<void>; clear: () => Promise<void> };
let N: { getPermissionsAsync: jest.Mock; requestPermissionsAsync: jest.Mock; getExpoPushTokenAsync: jest.Mock; setNotificationHandler: jest.Mock };
let execEnv = "standalone";

const res = (status: number) => ({ ok: status >= 200 && status < 300, status }) as Response;
const fetchMock = jest.fn();

function load() {
  jest.resetModules();
  jest.doMock("expo-notifications", () => ({
    setNotificationHandler: jest.fn(),
    getPermissionsAsync: jest.fn(async () => ({ status: "granted" })),
    requestPermissionsAsync: jest.fn(async () => ({ status: "granted" })),
    getExpoPushTokenAsync: jest.fn(async () => ({ data: "ExponentPushToken[abc]" })),
  }));
  jest.doMock("expo-constants", () => ({ __esModule: true, default: { executionEnvironment: execEnv } }));
  const as = require("@react-native-async-storage/async-storage");
  AsyncStorage = as.default ?? as;
  N = require("expo-notifications");
  mod = require("@/services/notifications");
}

beforeEach(async () => {
  execEnv = "standalone";
  fetchMock.mockReset();
  global.fetch = fetchMock as unknown as typeof fetch;
  jest.spyOn(console, "warn").mockImplementation(() => {});
  load();
  await AsyncStorage.clear();
});
afterEach(() => jest.restoreAllMocks());

describe("registerPushToken", () => {
  it("권한이 있으면 POST /push/token으로 보내고, 성공하면 토큰을 저장·밀린 해제 기록을 지움", async () => {
    await AsyncStorage.setItem(PENDING_KEY, JSON.stringify({ token: "old", at: new Date().toISOString() }));
    fetchMock.mockResolvedValue(res(200));
    await mod.registerPushToken("acc");
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.test/push/token");
    expect(init.method).toBe("POST");
    expect(init.headers.Authorization).toBe("Bearer acc");
    expect(JSON.parse(init.body)).toEqual({ token: "ExponentPushToken[abc]", platform: expect.any(String) });
    expect(await AsyncStorage.getItem(PUSH_TOKEN_KEY)).toBe("ExponentPushToken[abc]");
    expect(await AsyncStorage.getItem(PENDING_KEY)).toBeNull();
  });

  it("권한을 거절하면 서버에 보내지 않음", async () => {
    N.getPermissionsAsync.mockResolvedValue({ status: "undetermined" });
    N.requestPermissionsAsync.mockResolvedValue({ status: "denied" });
    await mod.registerPushToken("acc");
    expect(fetchMock).not.toHaveBeenCalled();
    expect(await AsyncStorage.getItem(PUSH_TOKEN_KEY)).toBeNull();
  });

  it("서버가 실패하면 토큰을 저장하지 않고 밀린 기록도 그대로 둠", async () => {
    await AsyncStorage.setItem(PENDING_KEY, "x");
    fetchMock.mockResolvedValue(res(500));
    await mod.registerPushToken("acc");
    expect(await AsyncStorage.getItem(PUSH_TOKEN_KEY)).toBeNull();
    expect(await AsyncStorage.getItem(PENDING_KEY)).toBe("x");
  });

  it("401이면 갱신한 토큰으로 한 번 다시 보냄", async () => {
    fetchMock.mockResolvedValueOnce(res(401)).mockResolvedValueOnce(res(200));
    await mod.registerPushToken("old", async () => "new");
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[1][1].headers.Authorization).toBe("Bearer new");
    expect(await AsyncStorage.getItem(PUSH_TOKEN_KEY)).toBe("ExponentPushToken[abc]");
  });

  it("네트워크 오류여도 던지지 않음", async () => {
    fetchMock.mockRejectedValue(new Error("offline"));
    await expect(mod.registerPushToken("acc")).resolves.toBeUndefined();
  });

  it("Expo Go에서는 아무것도 하지 않음", async () => {
    execEnv = "storeClient";
    load();
    await mod.registerPushToken("acc");
    expect(N.getPermissionsAsync).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("unregisterPushToken", () => {
  it("저장된 토큰이 없으면 서버에 보내지 않음", async () => {
    await mod.unregisterPushToken("acc");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("성공하면 토큰·밀린 기록을 지움", async () => {
    await AsyncStorage.setItem(PUSH_TOKEN_KEY, "tok");
    fetchMock.mockResolvedValue(res(204));
    await mod.unregisterPushToken("acc");
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.test/push/token");
    expect(init.method).toBe("DELETE");
    expect(JSON.parse(init.body)).toEqual({ token: "tok" });
    expect(await AsyncStorage.getItem(PUSH_TOKEN_KEY)).toBeNull();
    expect(await AsyncStorage.getItem(PENDING_KEY)).toBeNull();
  });

  it("서버가 실패하면 토큰은 남기고 '지울 토큰' 기록만 남김(로그인 토큰은 저장하지 않음)", async () => {
    await AsyncStorage.setItem(PUSH_TOKEN_KEY, "tok");
    fetchMock.mockResolvedValue(res(503));
    await mod.unregisterPushToken("acc");
    expect(await AsyncStorage.getItem(PUSH_TOKEN_KEY)).toBe("tok");
    const pending = JSON.parse((await AsyncStorage.getItem(PENDING_KEY))!);
    expect(pending).toEqual({ token: "tok", at: expect.any(String) });
    expect(JSON.stringify(pending)).not.toContain("acc");
  });

  it("오프라인(던짐)이어도 '지울 토큰'을 남김", async () => {
    await AsyncStorage.setItem(PUSH_TOKEN_KEY, "tok");
    fetchMock.mockRejectedValue(new Error("offline"));
    await mod.unregisterPushToken("acc");
    expect(JSON.parse((await AsyncStorage.getItem(PENDING_KEY))!).token).toBe("tok");
  });

  it("로그인 토큰이 없으면 서버에 보내지 않고 '지울 토큰'만 남김", async () => {
    await AsyncStorage.setItem(PUSH_TOKEN_KEY, "tok");
    await mod.unregisterPushToken(null);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(JSON.parse((await AsyncStorage.getItem(PENDING_KEY))!).token).toBe("tok");
  });

  it("해제→등록을 빠르게 해도 순서대로 끝남(DELETE가 POST를 앞지르지 않음)", async () => {
    await AsyncStorage.setItem(PUSH_TOKEN_KEY, "tok");
    const order: string[] = [];
    let releaseDelete!: () => void;
    fetchMock.mockImplementation((_u: string, init: RequestInit) => {
      if (init.method === "DELETE")
        return new Promise((r) => (releaseDelete = () => (order.push("DELETE"), r(res(204)))));
      order.push("POST");
      return Promise.resolve(res(200));
    });
    const a = mod.unregisterPushToken("acc");
    const b = mod.registerPushToken("acc");
    await new Promise((r) => setTimeout(r, 0));
    expect(order).toEqual([]); // POST는 DELETE가 끝날 때까지 기다림
    releaseDelete();
    await Promise.all([a, b]);
    expect(order).toEqual(["DELETE", "POST"]);
    expect(await AsyncStorage.getItem(PUSH_TOKEN_KEY)).toBe("ExponentPushToken[abc]");
  });
});

describe("retryPendingPushUnregister", () => {
  const savePending = (p: object) => AsyncStorage.setItem(PENDING_KEY, JSON.stringify(p));

  it("기록이 없으면 아무것도 보내지 않음", async () => {
    await mod.retryPendingPushUnregister();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("로그인 없는 release 길로 보내고 성공하면 기록을 지움(PUSH_TOKEN_KEY는 건드리지 않음)", async () => {
    const at = new Date().toISOString();
    await savePending({ token: "tok", at });
    await AsyncStorage.setItem(PUSH_TOKEN_KEY, "new-login-token");
    fetchMock.mockResolvedValue(res(200));
    await mod.retryPendingPushUnregister();
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.test/push/token/release");
    expect(init.headers.Authorization).toBeUndefined();
    expect(JSON.parse(init.body)).toEqual({ token: "tok", before: at });
    expect(await AsyncStorage.getItem(PENDING_KEY)).toBeNull();
    expect(await AsyncStorage.getItem(PUSH_TOKEN_KEY)).toBe("new-login-token");
  });

  it.each([
    [400, null],
    [404, "keep"],
    [500, "keep"],
  ])("응답 %s → 기록 %s", async (status, expected) => {
    await savePending({ token: "tok", at: new Date().toISOString() });
    fetchMock.mockResolvedValue(res(status));
    await mod.retryPendingPushUnregister();
    const left = await AsyncStorage.getItem(PENDING_KEY);
    if (expected === null) expect(left).toBeNull();
    else expect(left).not.toBeNull();
  });

  it.each([
    ["30일 지난 기록", { token: "tok", at: new Date(Date.now() - 31 * 864e5).toISOString() }],
    ["토큰 없는 기록", { at: new Date().toISOString() }],
    ["시각이 깨진 기록", { token: "tok", at: "not-a-date" }],
    ["26차 모양(로그인 토큰 포함, at 없음)", { token: "tok", accessToken: "acc" }],
  ])("%s은 보내지 않고 버림", async (_l, p) => {
    await savePending(p);
    await mod.retryPendingPushUnregister();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(await AsyncStorage.getItem(PENDING_KEY)).toBeNull();
  });

  it("아직 오프라인이면 기록을 남겨 다음에", async () => {
    await savePending({ token: "tok", at: new Date().toISOString() });
    fetchMock.mockRejectedValue(new Error("offline"));
    await mod.retryPendingPushUnregister();
    expect(await AsyncStorage.getItem(PENDING_KEY)).not.toBeNull();
  });
});

describe("syncPushTokenSilently", () => {
  it("설정 기본값(저장 없음)·권한 허용이면 등록", async () => {
    fetchMock.mockResolvedValue(res(200));
    await mod.syncPushTokenSilently("acc");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("알림 설정을 껐으면 등록하지 않음", async () => {
    await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify({ push: false }));
    await mod.syncPushTokenSilently("acc");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("권한이 아직 없으면 권한 창을 띄우지 않고 넘어감", async () => {
    N.getPermissionsAsync.mockResolvedValue({ status: "undetermined" });
    await mod.syncPushTokenSilently("acc");
    expect(N.requestPermissionsAsync).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("설정 저장본이 깨져 있어도 던지지 않음", async () => {
    await AsyncStorage.setItem(SETTINGS_KEY, "{broken");
    await expect(mod.syncPushTokenSilently("acc")).resolves.toBeUndefined();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
