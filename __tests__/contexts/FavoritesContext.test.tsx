// FavoritesContext — 서버 목록 받기 상태(loadState)와 하트 저장·해제·일괄 저장의 되돌림 규칙.
// 비로그인: 묻지 않고 기기 사본만(idle) / 로그인: loading → done(서버 목록, 기기에도 저장) /
// 500·네트워크: error + 기기 사본 → reload로 다시 받기 / 하트 POST·DELETE, 실패하면 그 항목만 되돌리고 throw,
// 401이면 토큰 갱신 후 한 번 더 / 가는 중 두 번째 누름 무시 / 일괄 저장은 이미 있는 건 빼고 한 번에, 실패하면 이번 것만 되돌림 /
// 로그아웃하면 비움. 2026-12-24 오토파일럿(tests-screens-13). 공통 목은 __tests__/jest.setup.tsx
import React from "react";
import { renderHook, act, waitFor } from "@testing-library/react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { FavoritesProvider, useFavorites, type FavoritePlace } from "@/contexts/FavoritesContext";

type AuthMock = { user: { id: number } | null; accessToken: string | null; refreshAccessToken: jest.Mock };
let mockAuth: AuthMock;
jest.mock("@/contexts/AuthContext", () => ({ useAuth: () => mockAuth }));
// 저장·해제가 성공하면 둘러보기 지도·목록 캐시를 비우는지(서버가 즐겨찾기로 순서를 바꿈)
const mockClearCaches = jest.fn();
jest.mock("@/hooks/placeCacheBus", () => ({ clearPlaceListCaches: (id?: number) => mockClearCaches(id) }));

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
const calls = () => fetchMock.mock.calls.map(([url, init]) => `${init?.method ?? "GET"} ${String(url).replace("https://api.test", "")}`);

beforeEach(async () => {
  await AsyncStorage.clear();
  fetchMock.mockReset();
  (global as any).fetch = fetchMock;
  mockAuth = { user: { id: 1 }, accessToken: "tok", refreshAccessToken: jest.fn(async () => null) };
  jest.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

it("Provider 밖에서 쓰면 알 수 있는 오류", () => {
  jest.spyOn(console, "error").mockImplementation(() => {});
  expect(() => renderHook(() => useFavorites())).toThrow("useFavorites must be used within FavoritesProvider");
});

it("비로그인이면 서버에 묻지 않고 기기 사본을 보이며(idle), 하트도 기기에만 저장", async () => {
  mockAuth = { user: null, accessToken: null, refreshAccessToken: jest.fn() };
  await AsyncStorage.setItem(KEY, JSON.stringify([place(3)]));
  const { result } = setup();
  await waitFor(() => expect(ids(result.current.favorites)).toEqual([3]));
  expect(result.current.loadState).toBe("idle");
  await act(async () => {
    await result.current.toggleFavorite(place(4));
  });
  expect(ids(result.current.favorites)).toEqual([4, 3]);
  expect(result.current.isFavorite(4)).toBe(true);
  expect(fetchMock).not.toHaveBeenCalled();
  expect(ids(JSON.parse((await AsyncStorage.getItem(KEY))!))).toEqual([4, 3]);
});

it("로그인이면 loading → done, 서버 목록을 Bearer 토큰으로 받아 기기에도 저장", async () => {
  let resolve!: (v: unknown) => void;
  fetchMock.mockReturnValueOnce(new Promise((r) => (resolve = r)));
  const { result } = setup();
  await waitFor(() => expect(result.current.loadState).toBe("loading"));
  expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe("Bearer tok");
  await act(async () => {
    resolve(res(200, [place(1), place(2)]));
  });
  await waitFor(() => expect(result.current.loadState).toBe("done"));
  expect(ids(result.current.favorites)).toEqual([1, 2]);
  await waitFor(async () => expect(ids(JSON.parse((await AsyncStorage.getItem(KEY))!))).toEqual([1, 2]));
});

it("서버 목록이 빈 배열이면 done + 빈 목록(빈 상태)", async () => {
  fetchMock.mockResolvedValueOnce(res(200, []));
  const { result } = setup();
  await waitFor(() => expect(result.current.loadState).toBe("done"));
  expect(result.current.favorites).toEqual([]);
});

it.each([
  ["500", () => fetchMock.mockResolvedValueOnce(res(500))],
  ["401", () => fetchMock.mockResolvedValueOnce(res(401))],
  ["네트워크", () => fetchMock.mockRejectedValueOnce(new TypeError("Network request failed"))],
])("%s면 error + 기기 사본, reload하면 다시 받아 done", async (_l, arrange) => {
  await AsyncStorage.setItem(KEY, JSON.stringify([place(9)]));
  arrange();
  const { result } = setup();
  await waitFor(() => expect(result.current.loadState).toBe("error"));
  await waitFor(() => expect(ids(result.current.favorites)).toEqual([9]));
  fetchMock.mockResolvedValueOnce(res(200, [place(1)]));
  act(() => result.current.reload());
  await waitFor(() => expect(result.current.loadState).toBe("done"));
  expect(ids(result.current.favorites)).toEqual([1]);
  expect(fetchMock).toHaveBeenCalledTimes(2);
});

it("하트: 없으면 POST로 저장, 있으면 DELETE로 해제", async () => {
  fetchMock.mockResolvedValueOnce(res(200, []));
  const { result } = setup();
  await waitFor(() => expect(result.current.loadState).toBe("done"));
  fetchMock.mockResolvedValue(res(200));
  await act(async () => {
    await result.current.toggleFavorite(place(5));
  });
  expect(result.current.isFavorite(5)).toBe(true);
  await act(async () => {
    await result.current.toggleFavorite(place(5));
  });
  expect(result.current.isFavorite(5)).toBe(false);
  expect(calls().slice(1)).toEqual(["POST /favorites", "DELETE /favorites/5"]);
  expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ placeId: 5 });
});

it("하트 저장·해제·일괄 저장이 성공하면 둘러보기 캐시를 비우고, 실패하면 안 비움", async () => {
  fetchMock.mockResolvedValueOnce(res(200, []));
  const { result } = setup();
  await waitFor(() => expect(result.current.loadState).toBe("done"));
  mockClearCaches.mockClear();
  fetchMock.mockResolvedValueOnce(res(500));
  await act(async () => {
    await expect(result.current.toggleFavorite(place(5))).rejects.toThrow("500");
  });
  expect(mockClearCaches).not.toHaveBeenCalled();
  fetchMock.mockResolvedValue(res(200));
  await act(async () => {
    await result.current.toggleFavorite(place(5));
  });
  expect(mockClearCaches).toHaveBeenLastCalledWith(1);
  await act(async () => {
    await result.current.addFavorites([place(6)]);
  });
  await act(async () => {
    await result.current.removeFavorites([6]);
  });
  expect(mockClearCaches).toHaveBeenCalledTimes(3);
});

it("하트 저장이 500이면 그 항목만 되돌리고 오류를 던진다(다른 하트는 그대로)", async () => {
  fetchMock.mockResolvedValueOnce(res(200, [place(1)]));
  const { result } = setup();
  await waitFor(() => expect(result.current.loadState).toBe("done"));
  fetchMock.mockResolvedValueOnce(res(500));
  await act(async () => {
    await expect(result.current.toggleFavorite(place(2))).rejects.toThrow("500");
  });
  expect(ids(result.current.favorites)).toEqual([1]);
  // 해제 실패는 다시 넣음
  fetchMock.mockRejectedValueOnce(new TypeError("Network request failed"));
  await act(async () => {
    await expect(result.current.toggleFavorite(place(1))).rejects.toThrow();
  });
  expect(result.current.isFavorite(1)).toBe(true);
});

it("하트가 401이면 토큰을 갱신해 새 토큰으로 한 번 더 보낸다", async () => {
  fetchMock.mockResolvedValueOnce(res(200, []));
  mockAuth.refreshAccessToken = jest.fn(async () => "new-tok");
  const { result } = setup();
  await waitFor(() => expect(result.current.loadState).toBe("done"));
  fetchMock.mockResolvedValueOnce(res(401)).mockResolvedValueOnce(res(200));
  await act(async () => {
    await result.current.toggleFavorite(place(7));
  });
  expect(mockAuth.refreshAccessToken).toHaveBeenCalledTimes(1);
  expect(fetchMock.mock.calls[1][1].headers.Authorization).toBe("Bearer tok");
  expect(fetchMock.mock.calls[2][1].headers.Authorization).toBe("Bearer new-tok");
  expect(result.current.isFavorite(7)).toBe(true);
});

it("저장 요청이 가는 중이면 같은 장소의 두 번째 누름은 무시(POST·DELETE 엇갈림 방지)", async () => {
  fetchMock.mockResolvedValueOnce(res(200, []));
  const { result } = setup();
  await waitFor(() => expect(result.current.loadState).toBe("done"));
  let resolve!: (v: unknown) => void;
  fetchMock.mockReturnValueOnce(new Promise((r) => (resolve = r)));
  let first!: Promise<void>;
  act(() => {
    first = result.current.toggleFavorite(place(8));
  });
  await act(async () => {
    await result.current.toggleFavorite(place(8));
  });
  await act(async () => {
    resolve(res(200));
    await first;
  });
  expect(result.current.isFavorite(8)).toBe(true);
  expect(calls().slice(1)).toEqual(["POST /favorites"]);
});

it("일괄 저장: 이미 있는 건 빼고 한 번에 보내고, 실패하면 이번에 넣은 것만 되돌림", async () => {
  fetchMock.mockResolvedValueOnce(res(200, [place(1)]));
  const { result } = setup();
  await waitFor(() => expect(result.current.loadState).toBe("done"));
  fetchMock.mockResolvedValueOnce(res(200));
  await act(async () => {
    await result.current.addFavorites([place(1), place(2), place(3)]);
  });
  expect(calls()[1]).toBe("POST /favorites/bulk");
  expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ placeIds: [2, 3] });
  expect(ids(result.current.favorites).sort()).toEqual([1, 2, 3]);

  fetchMock.mockResolvedValueOnce(res(500));
  await act(async () => {
    await expect(result.current.addFavorites([place(4), place(5)])).rejects.toThrow("500");
  });
  expect(ids(result.current.favorites).sort()).toEqual([1, 2, 3]);

  // 이미 다 있으면 요청 없음
  const n = fetchMock.mock.calls.length;
  await act(async () => {
    await result.current.addFavorites([place(1)]);
  });
  expect(fetchMock.mock.calls.length).toBe(n);
});

it("일괄 해제가 실패하면 뺀 것을 다시 넣는다", async () => {
  fetchMock.mockResolvedValueOnce(res(200, [place(1), place(2)]));
  const { result } = setup();
  await waitFor(() => expect(result.current.loadState).toBe("done"));
  fetchMock.mockResolvedValueOnce(res(500));
  await act(async () => {
    await expect(result.current.removeFavorites([2, 99])).rejects.toThrow();
  });
  expect(calls()[1]).toBe("POST /favorites/bulk/remove");
  expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ placeIds: [2] });
  expect(ids(result.current.favorites).sort()).toEqual([1, 2]);
});

it("로그아웃하면 이전 사용자 즐겨찾기를 화면·기기에서 비운다", async () => {
  fetchMock.mockResolvedValueOnce(res(200, [place(1)]));
  const { result, rerender } = setup();
  await waitFor(() => expect(ids(result.current.favorites)).toEqual([1]));
  mockAuth = { user: null, accessToken: null, refreshAccessToken: jest.fn() };
  rerender({});
  await waitFor(() => expect(result.current.favorites).toEqual([]));
  await waitFor(async () => expect(await AsyncStorage.getItem(KEY)).toBeNull());
});
