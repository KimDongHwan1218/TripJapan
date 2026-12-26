// AuthContext — 저장된 토큰으로 바로 진입하고 갱신은 백그라운드(/auth/refresh), 갱신 결과별 처리:
// 성공 = 새 토큰 저장(새 refreshToken도) / 401 = 세션 무효라 로그아웃 / 5xx·네트워크·accessToken 없는 200 = 기존 세션 유지 /
// 동시에 두 번 불러도 요청은 한 번 / 늦게 온 갱신 응답이 로그아웃 뒤 옛 토큰을 되살리지 않음 /
// login·logout 저장소, deleteAccount·updateProfile(401이면 갱신 후 한 번 더, 실패는 throw).
// 2026-12-24 오토파일럿(tests-screens-14). 공통 목은 __tests__/jest.setup.tsx
import React from "react";
import { renderHook, act, waitFor } from "@testing-library/react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";

jest.mock("@/services/notifications", () => ({
  retryPendingPushUnregister: jest.fn(async () => {}),
  syncPushTokenSilently: jest.fn(async () => {}),
  unregisterPushToken: jest.fn(async () => {}),
}));
const notifications = jest.requireMock("@/services/notifications") as {
  syncPushTokenSilently: jest.Mock;
  unregisterPushToken: jest.Mock;
};

const USER = { id: "u1", nickname: "동환" };
const res = (status: number, body: unknown = {}) => ({ ok: status >= 200 && status < 300, status, json: async () => body });
const fetchMock = jest.fn();
const wrapper = ({ children }: { children: React.ReactNode }) => <AuthProvider>{children}</AuthProvider>;
const setup = () => renderHook(() => useAuth(), { wrapper });
const store = async () => ({
  user: await AsyncStorage.getItem("user"),
  access: await AsyncStorage.getItem("accessToken"),
  refresh: await AsyncStorage.getItem("refreshToken"),
});
const saveSession = async (access = "old", refresh = "r1") => {
  await AsyncStorage.setItem("user", JSON.stringify(USER));
  await AsyncStorage.setItem("accessToken", access);
  await AsyncStorage.setItem("refreshToken", refresh);
};
const refreshCalls = () => fetchMock.mock.calls.filter(([url]) => String(url).endsWith("/auth/refresh"));
const ready = async (result: { current: { loading: boolean } }) =>
  waitFor(() => expect(result.current.loading).toBe(false), { timeout: 3000 });

beforeEach(async () => {
  await AsyncStorage.clear();
  fetchMock.mockReset();
  (global as any).fetch = fetchMock;
  jest.clearAllMocks();
  jest.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

it("Provider 밖에서 쓰면 알 수 있는 오류", () => {
  expect(() => renderHook(() => useAuth())).toThrow("useAuth must be used within AuthProvider");
});

it("저장된 세션이 없으면 비로그인으로 시작하고 서버에 묻지 않음", async () => {
  const { result } = setup();
  expect(result.current.loading).toBe(true);
  await ready(result);
  expect(result.current.user).toBeNull();
  expect(result.current.accessToken).toBeNull();
  expect(fetchMock).not.toHaveBeenCalled();
});

it("저장된 토큰으로 바로 들어가고, 백그라운드 갱신이 성공하면 새 토큰·새 refreshToken을 저장", async () => {
  await saveSession();
  let resolve!: (v: unknown) => void;
  fetchMock.mockReturnValueOnce(new Promise((r) => (resolve = r)));
  const { result } = setup();
  // 갱신 응답을 기다리지 않고 저장된 토큰으로 먼저 진입
  await waitFor(() => expect(result.current.accessToken).toBe("old"));
  expect(result.current.user).toEqual(USER);
  expect(notifications.syncPushTokenSilently).toHaveBeenCalledWith("old", expect.any(Function));
  const [url, init] = fetchMock.mock.calls[0];
  expect(url).toBe("https://api.test/auth/refresh");
  expect(init.method).toBe("POST");
  expect(JSON.parse(init.body)).toEqual({ refreshToken: "r1" });
  await act(async () => {
    resolve(res(200, { accessToken: "new", refreshToken: "r2" }));
  });
  await waitFor(() => expect(result.current.accessToken).toBe("new"));
  expect(await store()).toMatchObject({ access: "new", refresh: "r2" });
  await ready(result);
});

it("갱신이 401이면 세션이 무효 — 로그아웃하고 저장소를 비움(알림 토큰 해제는 저장된 토큰으로)", async () => {
  await saveSession();
  fetchMock.mockResolvedValueOnce(res(401));
  const { result } = setup();
  await waitFor(() => expect(result.current.user).toBeNull());
  expect(result.current.accessToken).toBeNull();
  expect(await store()).toEqual({ user: null, access: null, refresh: null });
  expect(notifications.unregisterPushToken).toHaveBeenCalledWith("old");
  await ready(result);
});

it.each([
  ["500", () => fetchMock.mockResolvedValueOnce(res(500))],
  ["네트워크 오류", () => fetchMock.mockRejectedValueOnce(new Error("Network request failed"))],
  ["accessToken 없는 200", () => fetchMock.mockResolvedValueOnce(res(200, { message: "ok" }))],
])("갱신이 %s면 기존 세션을 그대로 유지", async (_name, arrange) => {
  await saveSession();
  arrange();
  const { result } = setup();
  await ready(result);
  await waitFor(() => expect(refreshCalls()).toHaveLength(1));
  await act(async () => {});
  expect(result.current.accessToken).toBe("old");
  expect(result.current.user).toEqual(USER);
  expect(await store()).toMatchObject({ access: "old", refresh: "r1" });
});

it("갱신을 동시에 여러 번 불러도 요청은 한 번, 결과를 같이 받음", async () => {
  const { result } = setup();
  await ready(result);
  await AsyncStorage.setItem("refreshToken", "r1");
  let resolve!: (v: unknown) => void;
  fetchMock.mockReturnValueOnce(new Promise((r) => (resolve = r)));
  let a!: Promise<string | null>, b!: Promise<string | null>;
  act(() => {
    a = result.current.refreshAccessToken();
    b = result.current.refreshAccessToken();
  });
  expect(a).toBe(b);
  await act(async () => {
    resolve(res(200, { accessToken: "new" }));
    await expect(a).resolves.toBe("new");
  });
  expect(refreshCalls()).toHaveLength(1);
  expect(await AsyncStorage.getItem("refreshToken")).toBe("r1"); // 응답에 새 refreshToken이 없으면 그대로
});

it("갱신 응답이 오기 전에 로그아웃하면 늦게 온 옛 토큰을 되살리지 않음", async () => {
  await saveSession();
  let resolve!: (v: unknown) => void;
  fetchMock.mockReturnValueOnce(new Promise((r) => (resolve = r)));
  const { result } = setup();
  await waitFor(() => expect(result.current.accessToken).toBe("old"));
  await act(async () => {
    await result.current.logout();
  });
  await act(async () => {
    resolve(res(200, { accessToken: "late", refreshToken: "r9" }));
  });
  await ready(result);
  expect(result.current.accessToken).toBeNull();
  expect(await store()).toEqual({ user: null, access: null, refresh: null });
});

it("login은 상태와 저장소에 세션을 넣고 알림 토큰을 다시 등록, logout은 모두 비움", async () => {
  const { result } = setup();
  await ready(result);
  await act(async () => {
    await result.current.login({ user: USER, accessToken: "a1", refreshToken: "r1" });
  });
  expect(result.current.user).toEqual(USER);
  expect(result.current.accessToken).toBe("a1");
  expect(notifications.syncPushTokenSilently).toHaveBeenCalledWith("a1");
  expect(await store()).toEqual({ user: JSON.stringify(USER), access: "a1", refresh: "r1" });
  await act(async () => {
    await result.current.logout();
  });
  expect(result.current.user).toBeNull();
  expect(result.current.accessToken).toBeNull();
  expect(notifications.unregisterPushToken).toHaveBeenCalledWith("a1");
  expect(await store()).toEqual({ user: null, access: null, refresh: null });
});

describe("deleteAccount", () => {
  const loggedIn = async () => {
    const r = setup();
    await ready(r.result);
    await act(async () => {
      await r.result.current.login({ user: USER, accessToken: "a1", refreshToken: "r1" });
    });
    return r;
  };

  it("비로그인이면 서버에 묻지 않고 throw", async () => {
    const { result } = setup();
    await ready(result);
    await expect(result.current.deleteAccount()).rejects.toThrow("로그인 정보를 찾지 못했어요.");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("서버가 성공하면 Bearer 토큰으로 DELETE 후 로그아웃", async () => {
    const { result } = await loggedIn();
    fetchMock.mockResolvedValueOnce(res(200));
    await act(async () => {
      await result.current.deleteAccount();
    });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.test/users/u1");
    expect(init.method).toBe("DELETE");
    expect(init.headers.Authorization).toBe("Bearer a1");
    expect(result.current.user).toBeNull();
  });

  it("서버가 실패하면 로그아웃하지 않고 throw", async () => {
    const { result } = await loggedIn();
    fetchMock.mockResolvedValueOnce(res(500));
    await act(async () => {
      await expect(result.current.deleteAccount()).rejects.toThrow("탈퇴 실패 (code: 500)");
    });
    expect(result.current.user).toEqual(USER);
  });
});

describe("updateProfile", () => {
  it("토큰이 없으면 말없이 끝내지 않고 throw", async () => {
    const { result } = setup();
    await ready(result);
    await expect(result.current.updateProfile({ nickname: "x" })).rejects.toThrow("로그인이 만료됐어요");
  });

  it("users·profiles를 나눠 PATCH하고, 응답의 서명 주소로 사진을 바꿔 로컬에 병합", async () => {
    const { result } = setup();
    await ready(result);
    await act(async () => {
      await result.current.login({ user: USER, accessToken: "a1", refreshToken: "r1" });
    });
    fetchMock
      .mockResolvedValueOnce(res(200))
      .mockResolvedValueOnce(res(200, { profile: { profile_image: "https://signed/p.jpg" } }));
    await act(async () => {
      await result.current.updateProfile({ phone: "010", nickname: "새이름", profile_image: "u1/profile/p.jpg" });
    });
    expect(fetchMock.mock.calls.map(([u, i]) => `${i.method} ${u}`)).toEqual([
      "PATCH https://api.test/users/u1",
      "PATCH https://api.test/profiles/u1",
    ]);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ phone: "010" });
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ nickname: "새이름", profile_image: "u1/profile/p.jpg" });
    expect(result.current.user).toEqual({ ...USER, phone: "010", nickname: "새이름", profile_image: "https://signed/p.jpg" });
    expect(JSON.parse((await AsyncStorage.getItem("user"))!).nickname).toBe("새이름");
  });

  it("저장 중에 로그아웃하면 늦게 온 성공 응답이 로그인 상태를 되살리지 않음(내 정보 리뷰 4번)", async () => {
    const { result } = setup();
    await ready(result);
    await act(async () => {
      await result.current.login({ user: USER, accessToken: "a1", refreshToken: "r1" });
    });
    let answer!: (v: unknown) => void;
    fetchMock.mockReturnValueOnce(new Promise((r) => (answer = r)));
    let p!: Promise<void>;
    act(() => {
      p = result.current.updateProfile({ nickname: "새이름" });
    });
    await act(async () => {
      await result.current.logout();
    });
    await act(async () => {
      answer(res(200, {}));
      await p;
    });
    expect(result.current.user).toBeNull();
    expect(await AsyncStorage.getItem("user")).toBeNull();
  });

  it("401이면 토큰을 갱신해 한 번 더 보내고, 두 번째 PATCH는 새 토큰으로 바로", async () => {
    const { result } = setup();
    await ready(result);
    await act(async () => {
      await result.current.login({ user: USER, accessToken: "a1", refreshToken: "r1" });
    });
    fetchMock
      .mockResolvedValueOnce(res(401)) // users PATCH
      .mockResolvedValueOnce(res(200, { accessToken: "a2" })) // /auth/refresh
      .mockResolvedValueOnce(res(200)) // users PATCH 재시도
      .mockResolvedValueOnce(res(200, {})); // profiles PATCH
    await act(async () => {
      await result.current.updateProfile({ email: "a@b.c", bio: "안녕" });
    });
    const auths = fetchMock.mock.calls.map(([u, i]) => `${String(u).replace("https://api.test", "")} ${i.headers?.Authorization ?? "-"}`);
    expect(auths).toEqual(["/users/u1 Bearer a1", "/auth/refresh -", "/users/u1 Bearer a2", "/profiles/u1 Bearer a2"]);
    expect(result.current.accessToken).toBe("a2");
    expect(result.current.user).toMatchObject({ email: "a@b.c", bio: "안녕" });
  });

  it("서버 실패면 throw하고 로컬 사용자는 그대로", async () => {
    const { result } = setup();
    await ready(result);
    await act(async () => {
      await result.current.login({ user: USER, accessToken: "a1", refreshToken: "r1" });
    });
    fetchMock.mockResolvedValueOnce(res(500));
    await act(async () => {
      await expect(result.current.updateProfile({ nickname: "x" })).rejects.toThrow("잠시 후 다시 해 주세요.");
    });
    expect(result.current.user).toEqual(USER);
  });
});
