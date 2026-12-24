// 니루톡 첫 화면 — 진짜 CommunityProvider + fetch 목: 불러오는 중, 빈 게시판, 401·500이면 실패 문구 + 다시 시도,
// 목록 끝에서 다음 쪽(offset), 다음 쪽 실패면 끝에 '다시 시도'(2026-12-24 오토파일럿 화면 테스트 6차)
import React from "react";
import { FlatList } from "react-native";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react-native";
import { CommunityProvider } from "@/contexts/CommunityContext";
import CommunityScreenContainer from "@/screens/community/CommunityScreen.container";

const mockNav = { navigate: jest.fn(), goBack: jest.fn(), setParams: jest.fn() };
jest.mock("@react-navigation/native", () => ({
  useNavigation: () => mockNav,
  useRoute: () => ({ params: undefined }),
  // 첫 진입 받기는 useEffect가 함 — 포커스 콜백(돌아왔을 때 다시 받기)은 이 테스트 범위 밖
  useFocusEffect: () => {},
}));

const json = (status: number, body: unknown) =>
  Promise.resolve({ ok: status >= 200 && status < 300, status, json: () => Promise.resolve(body) } as Response);
const post = (id: number) => ({
  id,
  user_id: 1,
  title: `질문 ${id}`,
  content: `내용 ${id}`,
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
  views: 0,
  category: "question",
  likes_count: 0,
  comments_count: 0,
  nickname: "여행자",
});
const page = (from: number, n: number) => Array.from({ length: n }, (_, i) => post(from + i));
const QUESTION = "https://api.test/community/category/question";

let fetchMock: jest.Mock;
// 질문 게시판 요청마다 응답을 정함(offset별). 이벤트 게시판은 빈 목록
let listReply: (offset: number) => Promise<Response>;
beforeEach(() => {
  jest.clearAllMocks();
  fetchMock = jest.fn((url: string) => {
    if (url.includes("/community/events")) return json(200, []);
    if (url.startsWith(QUESTION)) return listReply(Number(new URL(url).searchParams.get("offset")));
    return json(404, {});
  });
  global.fetch = fetchMock as unknown as typeof fetch;
});

const renderScreen = () =>
  render(
    <CommunityProvider>
      <CommunityScreenContainer />
    </CommunityProvider>
  );
const listCalls = () => fetchMock.mock.calls.map(([u]) => u as string).filter((u) => u.startsWith(QUESTION));

test("첫 탭은 질문 게시판 — 받는 동안 '불러오는 중', 글이 오면 목록", async () => {
  let resolve!: (r: Response) => void;
  listReply = () => new Promise<Response>((r) => (resolve = r));
  renderScreen();
  expect(await screen.findByText("불러오는 중이에요")).toBeTruthy();
  await act(async () => resolve(await json(200, page(1, 3))));
  expect(await screen.findByText("질문 1")).toBeTruthy();
  expect(screen.getByText("질문 3")).toBeTruthy();
  expect(listCalls()[0]).toBe(`${QUESTION}?limit=20&offset=0`);
});

test("빈 게시판이면 '첫 글을 남겨보세요'(실패 문구 아님)", async () => {
  listReply = () => json(200, []);
  renderScreen();
  expect(await screen.findByText("첫 글을 남겨보세요")).toBeTruthy();
  expect(screen.queryByText("글을 불러오지 못했어요")).toBeNull();
});

test.each([401, 500])("목록이 %i이면 실패 문구 + 다시 시도, 누르면 다시 받아 목록", async (status) => {
  let fail = true;
  listReply = () => (fail ? json(status, { error: "x" }) : json(200, page(1, 2)));
  renderScreen();
  expect(await screen.findByText("글을 불러오지 못했어요")).toBeTruthy();
  expect(screen.queryByText("첫 글을 남겨보세요")).toBeNull();
  fail = false;
  fireEvent.press(screen.getByText("다시 시도"));
  expect(await screen.findByText("질문 2")).toBeTruthy();
  expect(screen.queryByText("글을 불러오지 못했어요")).toBeNull();
  expect(listCalls()).toHaveLength(2);
});

test("목록 끝에 닿으면 다음 쪽(offset=20)을 붙이고, 20개 미만이면 더 안 받음", async () => {
  listReply = (offset) => json(200, offset === 0 ? page(1, 20) : page(21, 5));
  renderScreen();
  expect(await screen.findByText("질문 1")).toBeTruthy();
  const list = screen.UNSAFE_getByType(FlatList);
  await act(async () => list.props.onEndReached());
  await waitFor(() => expect(listCalls()).toContain(`${QUESTION}?limit=20&offset=20`));
  await act(async () => list.props.onEndReached());
  expect(listCalls()).toHaveLength(2);
});

test("다음 쪽이 500이면 끝에 '다시 시도' 줄, 누르면 다시 받아 붙임", async () => {
  let moreFail = true;
  listReply = (offset) => (offset === 0 ? json(200, page(1, 20)) : moreFail ? json(500, {}) : json(200, page(21, 3)));
  renderScreen();
  expect(await screen.findByText("질문 1")).toBeTruthy();
  const list = screen.UNSAFE_getByType(FlatList);
  await act(async () => list.props.onEndReached());
  expect(await screen.findByText("더 불러오지 못했어요. 눌러서 다시 시도")).toBeTruthy();
  moreFail = false;
  fireEvent.press(screen.getByText("더 불러오지 못했어요. 눌러서 다시 시도"));
  await waitFor(() => expect(screen.queryByText("더 불러오지 못했어요. 눌러서 다시 시도")).toBeNull());
  expect(listCalls().filter((u) => u.endsWith("offset=20"))).toHaveLength(2);
});

test("글을 누르면 상세로, 글쓰기는 지금 게시판(질문)으로", async () => {
  listReply = () => json(200, page(1, 1));
  renderScreen();
  fireEvent.press(await screen.findByText("질문 1"));
  expect(mockNav.navigate).toHaveBeenCalledWith("PostDetailScreen", { postId: 1 });
  fireEvent.press(screen.getByLabelText("글쓰기"));
  expect(mockNav.navigate).toHaveBeenCalledWith("PostCreateScreen", { boardType: "question" });
});
