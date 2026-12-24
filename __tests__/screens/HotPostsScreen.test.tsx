// 실시간 인기글 — fetch 목: 받는 중 로딩, 401·500이면 실패 안내 + 다시 시도로 다시 받아 순위 목록, 0건이면 빈 안내,
// 줄을 누르면 글 상세. 2026-12-24 오토파일럿 7차. 공통 목은 jest.setup.tsx
import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react-native";
import HotPostsScreen from "@/screens/community/HotPostsScreen";
import { invalidateCachedQuery } from "@/hooks/useCachedQuery";

const mockNav = { navigate: jest.fn(), goBack: jest.fn() };
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), useNavigation: () => mockNav }));

const json = (status: number, body: unknown) =>
  Promise.resolve({ ok: status >= 200 && status < 300, status, json: () => Promise.resolve(body) } as Response);
let fetchMock: jest.Mock;

const post = (id: number, title: string, over: Record<string, unknown> = {}) => ({
  id,
  title,
  category: null,
  created_at: "2026-12-20T03:00:00",
  likes_count: 3,
  comments_count: 1,
  views: 10,
  ...over,
});

beforeEach(() => {
  jest.clearAllMocks();
  invalidateCachedQuery(); // "community-hot" 모듈 캐시 — 테스트마다 처음 들어온 것처럼
  fetchMock = jest.fn();
  global.fetch = fetchMock as unknown as typeof fetch;
});

test("받는 중이면 빈 안내·실패 안내 없이 로딩", () => {
  fetchMock.mockImplementation(() => new Promise(() => {}));
  render(<HotPostsScreen />);
  expect(screen.getByText("실시간 인기글")).toBeTruthy();
  expect(screen.queryByText("아직 인기글이 없어요")).toBeNull();
  expect(screen.queryByText("인기글을 불러오지 못했어요")).toBeNull();
  return waitFor(() => expect(String(fetchMock.mock.calls[0]?.[0])).toBe("https://api.test/community/posts/hot?days=7&limit=30"));
});

test.each([401, 500])("서버가 %i이면 실패 안내, 다시 시도하면 순위 목록", async (status) => {
  fetchMock.mockImplementation(() => json(status, { error: "x" }));
  render(<HotPostsScreen />);
  expect(await screen.findByText("인기글을 불러오지 못했어요")).toBeTruthy();
  expect(screen.queryByText("아직 인기글이 없어요")).toBeNull();

  fetchMock.mockImplementation(() => json(200, [post(11, "첫째 글", { likes_count: 9, comments_count: 8, views: 70 }), post(12, "둘째 글", { likes_count: 5, comments_count: 4, views: 30 })]));
  fireEvent.press(screen.getByText("다시 시도"));
  expect(await screen.findByText("첫째 글")).toBeTruthy();
  expect(screen.getByText("둘째 글")).toBeTruthy();
  expect(screen.queryByText("인기글을 불러오지 못했어요")).toBeNull();
  // 순위 배지 1·2 — 서버가 준 순서 그대로
  expect(screen.getByText("1")).toBeTruthy();
  expect(screen.getByText("2")).toBeTruthy();
  expect(fetchMock).toHaveBeenCalledTimes(2);
});

test("0건이면 '아직 인기글이 없어요'", async () => {
  fetchMock.mockImplementation(() => json(200, []));
  render(<HotPostsScreen />);
  expect(await screen.findByText("아직 인기글이 없어요")).toBeTruthy();
});

test("줄을 누르면 그 글 상세로, 좋아요·댓글 수가 없으면 0", async () => {
  fetchMock.mockImplementation(() => json(200, [post(21, "인기 글", { likes_count: null, comments_count: null, views: null })]));
  render(<HotPostsScreen />);
  fireEvent.press(await screen.findByText("인기 글"));
  expect(mockNav.navigate).toHaveBeenCalledWith("PostDetailScreen", { postId: 21 });
  expect(screen.getAllByText("0")).toHaveLength(3);
});

test("다시 들어오면 캐시를 바로 보여 줌(로딩 없이)", async () => {
  fetchMock.mockImplementation(() => json(200, [post(31, "캐시 글")]));
  const first = render(<HotPostsScreen />);
  await screen.findByText("캐시 글");
  first.unmount();
  fetchMock.mockImplementation(() => new Promise(() => {}));
  render(<HotPostsScreen />);
  expect(screen.getByText("캐시 글")).toBeTruthy();
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
});

test("개수는 formatCount 표기(1,234·1.2만), 순위는 숫자만", async () => {
  fetchMock.mockReturnValue(json(200, [post(31, "많이 본 글", { likes_count: 1234, comments_count: 0, views: 12345 })]));
  render(<HotPostsScreen />);
  await screen.findByText("많이 본 글");
  expect(screen.getByText("1,234")).toBeTruthy();
  expect(screen.getByText("1.2만")).toBeTruthy();
  expect(screen.getByText("1")).toBeTruthy();
  expect(screen.getByLabelText("조회 12345회")).toBeTruthy();
});
