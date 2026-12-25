// 실시간 인기글 52차 — 기존 테스트가 안 본 갈래: 게시판 칩 이름(아는 게시판·모르는 key·닫힌 이벤트·없음), 날짜 글자(UTC → 한국 날짜,
// 못 읽으면 빈칸), 조회수 없으면 0, 순위 1~3만 강조색, 응답이 배열이 아니면 실패 안내, 안내 띠 문구.
// 공통 목은 __tests__/jest.setup.tsx
import React from "react";
import { StyleSheet } from "react-native";
import { render, screen, fireEvent } from "@testing-library/react-native";
import HotPostsScreen from "@/screens/community/HotPostsScreen";
import { invalidateCachedQuery } from "@/hooks/useCachedQuery";
import { colors } from "@/styles";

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
const serve = (list: unknown) => fetchMock.mockImplementation(() => json(200, list));

beforeEach(() => {
  jest.clearAllMocks();
  invalidateCachedQuery();
  fetchMock = jest.fn();
  global.fetch = fetchMock as unknown as typeof fetch;
});

test("안내 띠: 최근 7일 기준 문구", async () => {
  serve([]);
  render(<HotPostsScreen />);
  expect(screen.getByText("최근 7일 글을 좋아요 · 댓글 · 조회수로 매겼어요")).toBeTruthy();
  await screen.findByText("아직 인기글이 없어요");
});

test.each([
  ["free", "자유게시판"],
  ["question", "질문 Q&A"],
  ["shopping", "쇼핑 성지"],
])("게시판 %s는 칩에 '%s'", async (category, label) => {
  serve([post(1, "칩 글", { category })]);
  render(<HotPostsScreen />);
  await screen.findByText("칩 글");
  expect(screen.getByText(label)).toBeTruthy();
});

test("모르는 게시판 key는 key 글자 그대로, 등록 안 된 이벤트 게시판은 '이벤트'", async () => {
  serve([post(1, "가 글", { category: "mystery" }), post(2, "나 글", { category: "event_closed" })]);
  render(<HotPostsScreen />);
  await screen.findByText("가 글");
  expect(screen.getByText("mystery")).toBeTruthy();
  expect(screen.getByText("이벤트")).toBeTruthy();
});

test("게시판이 없으면 칩을 그리지 않음", async () => {
  serve([post(1, "칩 없음", { category: null })]);
  render(<HotPostsScreen />);
  await screen.findByText("칩 없음");
  for (const l of ["자유게시판", "여행후기", "질문 Q&A", "맛집 추천", "애니 성지", "쇼핑 성지", "이벤트"]) expect(screen.queryByText(l)).toBeNull();
});

test("현재 동작 고정: 날짜는 UTC를 한국 날짜로 바꾸지만 글자가 '1225.'처럼 월·일 사이 점이 빠지고 끝에 점이 남음", async () => {
  // 2026-12-24 15:30 UTC = 한국 12월 25일 00:30. toLocaleDateString 'ko-KR' → "12. 25." → replace 두 번 → "1225."
  serve([post(1, "날짜 글", { created_at: "2026-12-24T15:30:00" })]);
  render(<HotPostsScreen />);
  await screen.findByText("날짜 글");
  expect(screen.getByText("1225.")).toBeTruthy();
  expect(screen.queryByText("12.25")).toBeNull();
});

test("날짜를 못 읽으면 날짜 칸은 빈 글자, 목록은 그대로", async () => {
  serve([post(1, "이상한 날짜", { created_at: "어제쯤" }), post(2, "날짜 없음", { created_at: null })]);
  render(<HotPostsScreen />);
  await screen.findByText("이상한 날짜");
  expect(screen.getByText("날짜 없음")).toBeTruthy();
  expect(screen.getAllByText("")).toHaveLength(2);
});

test("조회수가 없으면(undefined) 0, 있으면 그 숫자", async () => {
  serve([post(1, "조회 없음", { views: undefined, likes_count: 7, comments_count: 5 })]);
  render(<HotPostsScreen />);
  await screen.findByText("조회 없음");
  expect(screen.getByText("7")).toBeTruthy();
  expect(screen.getByText("5")).toBeTruthy();
  expect(screen.getByText("0")).toBeTruthy();
});

test("순위 1~3만 강조색, 4위부터는 회색 글자", async () => {
  serve([1, 2, 3, 4].map((i) => post(i, `글${i}`, { likes_count: 90 + i, comments_count: 80 + i, views: 70 + i })));
  render(<HotPostsScreen />);
  await screen.findByText("글1");
  const color = (n: string) => StyleSheet.flatten(screen.getByText(n).props.style).color;
  expect(color("1")).toBe(colors.primary);
  expect(color("3")).toBe(colors.primary);
  expect(color("4")).not.toBe(colors.primary);
  expect(color("4")).toBe(colors.textTertiary);
});

test("서버 순서 그대로 순위 — 좋아요가 적어도 앞에 오면 1위", async () => {
  serve([post(5, "적은 글", { likes_count: 1 }), post(6, "많은 글", { likes_count: 99 })]);
  render(<HotPostsScreen />);
  fireEvent.press(await screen.findByText("적은 글"));
  expect(mockNav.navigate).toHaveBeenLastCalledWith("PostDetailScreen", { postId: 5 });
  fireEvent.press(screen.getByText("많은 글"));
  expect(mockNav.navigate).toHaveBeenLastCalledWith("PostDetailScreen", { postId: 6 });
});

test("200이어도 응답이 배열이 아니면 실패 안내(빈 안내 아님)", async () => {
  serve({ posts: [] });
  render(<HotPostsScreen />);
  expect(await screen.findByText("인기글을 불러오지 못했어요")).toBeTruthy();
  expect(screen.queryByText("아직 인기글이 없어요")).toBeNull();
});

test("네트워크 오류(fetch reject)도 실패 안내 + 다시 시도", async () => {
  fetchMock.mockImplementation(() => Promise.reject(new TypeError("Network request failed")));
  render(<HotPostsScreen />);
  expect(await screen.findByText("인기글을 불러오지 못했어요")).toBeTruthy();
  expect(screen.getByText("다시 시도")).toBeTruthy();
});
