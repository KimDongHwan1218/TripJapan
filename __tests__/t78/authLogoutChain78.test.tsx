// 진짜 AuthProvider + FavoritesProvider를 겹쳐 — logout() 하나로 세션 저장소와 즐겨찾기가 함께 정리되는지,
// login() 하면 새 계정 목록을 받는지, 로그아웃 때 알림 토큰 해제에 저장된 토큰을 쓰는지.
// 2026-12-25 오토파일럿(tests-screens-78)
import React from "react";
import { renderHook, act, waitFor } from "@testing-library/react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import { FavoritesProvider, useFavorites } from "@/contexts/FavoritesContext";

jest.mock("@/services/notifications", () => ({
  retryPendingPushUnregister: jest.fn(async () => {}),
  syncPushTokenSilently: jest.fn(async () => {}),
  unregisterPushToken: jest.fn(async () => {}),
}));
const notifications = jest.requireMock("@/services/notifications") as { unregisterPushToken: jest.Mock };

const USER = { id: "u1", nickname: "동환" };
const FKEY = "@tabi_favorites";
const res = (status: number, body: unknown = {}) => ({ ok: status >= 200 && status < 300, status, json: async () => body });
const fav = (id: number) => ({ id, name: `곳${id}`, address: "", thumbnail_url: "", latitude: null, longitude: null, category: null });
const fetchMock = jest.fn();
const wrapper = ({ children }: { children: React.ReactNode }) => (
  <AuthProvider>
    <FavoritesProvider>{children}</FavoritesProvider>
  </AuthProvider>
);
const setup = () => renderHook(() => ({ auth: useAuth(), fav: useFavorites() }), { wrapper });
const route = (favs: unknown[]) => (url: string) => {
  const u = String(url);
  if (u.endsWith("/auth/refresh")) return Promise.resolve(res(500));
  if (u.endsWith("/favorites")) return Promise.resolve(res(200, favs));
  return Promise.resolve(res(404));
};

beforeEach(async () => {
  await AsyncStorage.clear();
  fetchMock.mockReset();
  (global as any).fetch = fetchMock;
  notifications.unregisterPushToken.mockClear();
  jest.spyOn(console, "error").mockImplementation(() => {});
  await AsyncStorage.setItem("user", JSON.stringify(USER));
  await AsyncStorage.setItem("accessToken", "acc1");
  await AsyncStorage.setItem("refreshToken", "ref1");
});
afterEach(() => jest.restoreAllMocks());

it("저장된 세션으로 시작하면 즐겨찾기를 그 토큰으로 받는다", async () => {
  fetchMock.mockImplementation(route([fav(1), fav(2)]));
  const { result } = setup();
  await waitFor(() => expect(result.current.fav.favorites.map((f) => f.id)).toEqual([1, 2]));
  const favCall = fetchMock.mock.calls.find(([u]) => String(u).endsWith("/favorites"));
  expect(favCall![1].headers.Authorization).toBe("Bearer acc1");
});

it("logout() → user·토큰 null, 즐겨찾기 빈 목록", async () => {
  fetchMock.mockImplementation(route([fav(1)]));
  const { result } = setup();
  await waitFor(() => expect(result.current.fav.favorites).toHaveLength(1));
  await act(async () => {
    await result.current.auth.logout();
  });
  expect(result.current.auth.user).toBeNull();
  expect(result.current.auth.accessToken).toBeNull();
  await waitFor(() => expect(result.current.fav.favorites).toEqual([]));
});

it("logout() → 세션 세 키와 즐겨찾기 기기 사본이 모두 지워진다", async () => {
  fetchMock.mockImplementation(route([fav(1)]));
  const { result } = setup();
  await waitFor(() => expect(result.current.fav.favorites).toHaveLength(1));
  await act(async () => {
    await result.current.auth.logout();
  });
  await waitFor(async () => {
    expect(await AsyncStorage.multiGet(["user", "accessToken", "refreshToken", FKEY])).toEqual([
      ["user", null],
      ["accessToken", null],
      ["refreshToken", null],
      [FKEY, null],
    ]);
  });
});

it("logout()은 알림 토큰 해제에 저장된 accessToken을 넘긴다", async () => {
  fetchMock.mockImplementation(route([]));
  const { result } = setup();
  await waitFor(() => expect(result.current.auth.user).not.toBeNull());
  await act(async () => {
    await result.current.auth.logout();
  });
  expect(notifications.unregisterPushToken).toHaveBeenCalledWith("acc1");
});

it("로그아웃 뒤 하트는 기기에만(서버 요청 없음)", async () => {
  fetchMock.mockImplementation(route([]));
  const { result } = setup();
  await waitFor(() => expect(result.current.auth.user).not.toBeNull());
  await act(async () => {
    await result.current.auth.logout();
  });
  fetchMock.mockClear();
  await act(async () => {
    await result.current.fav.toggleFavorite(fav(3));
  });
  expect(result.current.fav.isFavorite(3)).toBe(true);
  expect(fetchMock).not.toHaveBeenCalled();
});

it("로그아웃 → login()이면 새 계정 토큰으로 즐겨찾기를 다시 받는다", async () => {
  fetchMock.mockImplementation(route([fav(1)]));
  const { result } = setup();
  await waitFor(() => expect(result.current.fav.favorites).toHaveLength(1));
  await act(async () => {
    await result.current.auth.logout();
  });
  await waitFor(() => expect(result.current.fav.favorites).toEqual([]));
  fetchMock.mockImplementation(route([fav(40), fav(41)]));
  await act(async () => {
    await result.current.auth.login({ user: { id: "u2" } as never, accessToken: "acc2", refreshToken: "ref2" });
  });
  await waitFor(() => expect(result.current.fav.favorites.map((f) => f.id)).toEqual([40, 41]));
  const last = fetchMock.mock.calls.filter(([u]) => String(u).endsWith("/favorites")).pop();
  expect(last![1].headers.Authorization).toBe("Bearer acc2");
});

it("저장된 세션이 없으면 비로그인 — 즐겨찾기 요청 없이 idle", async () => {
  await AsyncStorage.clear();
  fetchMock.mockImplementation(route([fav(1)]));
  const { result } = setup();
  await waitFor(() => expect(result.current.auth.loading).toBe(false), { timeout: 3000 });
  expect(result.current.auth.user).toBeNull();
  expect(result.current.fav.loadState).toBe("idle");
  expect(fetchMock.mock.calls.some(([u]) => String(u).endsWith("/favorites"))).toBe(false);
});

it("logout()을 두 번 불러도 오류 없음", async () => {
  fetchMock.mockImplementation(route([]));
  const { result } = setup();
  await waitFor(() => expect(result.current.auth.user).not.toBeNull());
  await act(async () => {
    await result.current.auth.logout();
    await result.current.auth.logout();
  });
  expect(result.current.auth.user).toBeNull();
});
