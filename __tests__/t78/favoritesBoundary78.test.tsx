// FavoritesContext 경계 — 로그아웃 정리(목록·기기 사본·처음부터 비로그인은 지우지 않음), 다시 로그인하면 다시 받기,
// 깨진 기기 사본, 아주 많은 목록, 일괄 저장·해제 빈 경우, 비로그인 일괄. 2026-12-25 오토파일럿(tests-screens-78)
import React from "react";
import { renderHook, act, waitFor } from "@testing-library/react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { FavoritesProvider, useFavorites, type FavoritePlace } from "@/contexts/FavoritesContext";

type AuthMock = { user: { id: number } | null; accessToken: string | null; refreshAccessToken: jest.Mock };
let mockAuth: AuthMock;
jest.mock("@/contexts/AuthContext", () => ({ useAuth: () => mockAuth }));

const KEY = "@tabi_favorites";
const place = (id: number): FavoritePlace => ({
  id,
  name: `장소${id}`,
  address: "",
  thumbnail_url: "",
  latitude: null,
  longitude: null,
  category: null,
});
const res = (status: number, body: unknown = {}) => ({ ok: status >= 200 && status < 300, status, json: async () => body });
const fetchMock = jest.fn();
const wrapper = ({ children }: { children: React.ReactNode }) => <FavoritesProvider>{children}</FavoritesProvider>;
const setup = () => renderHook(() => useFavorites(), { wrapper });
const ids = (list: FavoritePlace[]) => list.map((f) => f.id);
const loggedIn = (id = 1, token = "tok"): AuthMock => ({ user: { id }, accessToken: token, refreshAccessToken: jest.fn(async () => null) });
const loggedOut = (): AuthMock => ({ user: null, accessToken: null, refreshAccessToken: jest.fn(async () => null) });

beforeEach(async () => {
  await AsyncStorage.clear();
  fetchMock.mockReset();
  (global as any).fetch = fetchMock;
  mockAuth = loggedIn();
  jest.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

it("로그아웃하면 목록이 비고 기기 사본도 지워진다", async () => {
  fetchMock.mockResolvedValueOnce(res(200, [place(1), place(2)]));
  const { result, rerender } = setup();
  await waitFor(() => expect(ids(result.current.favorites)).toEqual([1, 2]));
  mockAuth = loggedOut();
  rerender({});
  await waitFor(() => expect(result.current.favorites).toEqual([]));
  await waitFor(async () => expect(await AsyncStorage.getItem(KEY)).toBeNull());
});

it("로그아웃 뒤엔 isFavorite가 전부 false", async () => {
  fetchMock.mockResolvedValueOnce(res(200, [place(5)]));
  const { result, rerender } = setup();
  await waitFor(() => expect(result.current.isFavorite(5)).toBe(true));
  mockAuth = loggedOut();
  rerender({});
  await waitFor(() => expect(result.current.isFavorite(5)).toBe(false));
});

it("처음부터 비로그인이면 기기 사본을 지우지 않는다(로그인했던 사람이 나갈 때만 비움)", async () => {
  mockAuth = loggedOut();
  await AsyncStorage.setItem(KEY, JSON.stringify([place(9)]));
  const { result } = setup();
  await waitFor(() => expect(ids(result.current.favorites)).toEqual([9]));
  expect(await AsyncStorage.getItem(KEY)).not.toBeNull();
});

it("로그아웃 → 다른 계정 로그인이면 새 토큰으로 서버 목록을 다시 받는다", async () => {
  fetchMock.mockResolvedValueOnce(res(200, [place(1)]));
  const { result, rerender } = setup();
  await waitFor(() => expect(ids(result.current.favorites)).toEqual([1]));
  mockAuth = loggedOut();
  rerender({});
  await waitFor(() => expect(result.current.favorites).toEqual([]));
  fetchMock.mockResolvedValueOnce(res(200, [place(30)]));
  mockAuth = loggedIn(2, "tok2");
  rerender({});
  await waitFor(() => expect(ids(result.current.favorites)).toEqual([30]));
  const last = fetchMock.mock.calls[fetchMock.mock.calls.length - 1];
  expect(last[1].headers.Authorization).toBe("Bearer tok2");
});

it("같은 사용자 토큰만 바뀌면(갱신) 이미 받은 목록을 다시 받지 않는다", async () => {
  fetchMock.mockResolvedValueOnce(res(200, [place(1)]));
  const { result, rerender } = setup();
  await waitFor(() => expect(result.current.loadState).toBe("done"));
  mockAuth = loggedIn(1, "tok-new");
  rerender({});
  await act(async () => {});
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

it("기기 사본이 깨진 JSON이어도 깨지지 않고 빈 목록", async () => {
  mockAuth = loggedOut();
  await AsyncStorage.setItem(KEY, "{깨짐");
  const { result } = setup();
  await act(async () => {});
  expect(result.current.favorites).toEqual([]);
  expect(result.current.loadState).toBe("idle");
});

it("아주 많은 목록(1000곳)도 isFavorite가 정확", async () => {
  const many = Array.from({ length: 1000 }, (_, i) => place(i + 1));
  fetchMock.mockResolvedValueOnce(res(200, many));
  const { result } = setup();
  await waitFor(() => expect(result.current.favorites).toHaveLength(1000));
  expect(result.current.isFavorite(1)).toBe(true);
  expect(result.current.isFavorite(1000)).toBe(true);
  expect(result.current.isFavorite(1001)).toBe(false);
});

it("addFavorites — 전부 이미 있으면 요청하지 않는다", async () => {
  fetchMock.mockResolvedValueOnce(res(200, [place(1), place(2)]));
  const { result } = setup();
  await waitFor(() => expect(result.current.loadState).toBe("done"));
  await act(async () => {
    await result.current.addFavorites([place(1), place(2)]);
  });
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

it("addFavorites — 빈 배열이면 아무것도 안 함", async () => {
  fetchMock.mockResolvedValueOnce(res(200, []));
  const { result } = setup();
  await waitFor(() => expect(result.current.loadState).toBe("done"));
  await act(async () => {
    await result.current.addFavorites([]);
  });
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(result.current.favorites).toEqual([]);
});

it("removeFavorites — 저장 안 된 id만 주면 요청하지 않는다", async () => {
  fetchMock.mockResolvedValueOnce(res(200, [place(1)]));
  const { result } = setup();
  await waitFor(() => expect(result.current.loadState).toBe("done"));
  await act(async () => {
    await result.current.removeFavorites([77, 78]);
  });
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(ids(result.current.favorites)).toEqual([1]);
});

it("비로그인 일괄 저장·해제는 기기에만(요청 없음)", async () => {
  mockAuth = loggedOut();
  const { result } = setup();
  await act(async () => {
    await result.current.addFavorites([place(1), place(2), place(3)]);
  });
  expect(ids(result.current.favorites)).toEqual([1, 2, 3]);
  await act(async () => {
    await result.current.removeFavorites([2]);
  });
  expect(ids(result.current.favorites)).toEqual([1, 3]);
  expect(fetchMock).not.toHaveBeenCalled();
  expect(ids(JSON.parse((await AsyncStorage.getItem(KEY))!))).toEqual([1, 3]);
});

it("일괄 저장 — 넘겨준 목록 안의 중복 id는 걸러지지 않는다(의심점 확인용)", async () => {
  mockAuth = loggedOut();
  const { result } = setup();
  await act(async () => {
    await result.current.addFavorites([place(4), place(4)]);
  });
  // known은 기존 목록만 보므로 같은 호출 안의 중복은 두 번 들어감
  expect(ids(result.current.favorites)).toEqual([4, 4]);
});
