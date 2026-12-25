// 내 글(MyPostsScreen.container + useMyPosts) — fetch 목으로: 500·401이면 오류 + 다시 시도 → 목록,
// 100개씩 끝까지 받기, 남의 글 거르기·중복 제거, 비로그인이면 요청 안 함, 두 번째 포커스부터 다시 받기, 뒤로(returnTo).
// 2026-12-25 오토파일럿(tests-screens-45). 공통 목은 __tests__/jest.setup.tsx
import React from "react";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react-native";
import MyPostsScreenContainer from "@/screens/community/MyPostsScreen.container";

const mockNav = { goBack: jest.fn(), navigate: jest.fn(), dispatch: jest.fn(), getParent: jest.fn() };
let mockParams: Record<string, unknown> | undefined;
// 포커스 콜백을 모아 두고 테스트에서 직접 부름(두 번째 포커스 = 글 상세에서 돌아옴)
const mockFocus: Array<() => void> = [];
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useNavigation: () => mockNav,
  useRoute: () => ({ params: mockParams }),
  useFocusEffect: (cb: () => void) => {
    const R = jest.requireActual("react");
    R.useEffect(() => {
      mockFocus.push(cb);
      cb();
    }, [cb]);
  },
}));
let mockUser: { id: string } | null = { id: "1" };
jest.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: mockUser }) }));

const ok = (body: unknown) => Promise.resolve({ ok: true, status: 200, json: async () => body } as Response);
const fail = (status: number) => Promise.resolve({ ok: false, status, json: async () => ({ error: "x" }) } as Response);
const post = (id: number, user_id: number | string = 1, extra: Record<string, unknown> = {}) => ({
  id, user_id, title: `글${id}`, content: `본문${id}`, created_at: "2026-12-20T09:00:00", updated_at: "",
  views: 0, likes_count: 0, comments_count: 0, nickname: "나", profile_image_url: "", category: "free", ...extra,
});
const fetchMock = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();
  mockFocus.length = 0;
  mockParams = undefined;
  mockUser = { id: "1" };
  global.fetch = fetchMock as unknown as typeof fetch;
});

test("500이면 오류 안내, '다시 시도'를 누르면 다시 받아 목록을 그림", async () => {
  fetchMock.mockImplementationOnce(() => fail(500)).mockImplementation(() => ok([post(1)]));
  render(<MyPostsScreenContainer />);
  expect(await screen.findByText("불러오지 못했어요")).toBeTruthy();
  expect(screen.getByText("게시글을 불러오지 못했어요.")).toBeTruthy();
  fireEvent.press(screen.getByText("다시 시도"));
  expect(await screen.findByText("글1")).toBeTruthy();
  expect(screen.queryByText("불러오지 못했어요")).toBeNull();
});

test("401이어도 빈 목록으로 속이지 않고 오류 안내", async () => {
  fetchMock.mockImplementation(() => fail(401));
  render(<MyPostsScreenContainer />);
  expect(await screen.findByText("게시글을 불러오지 못했어요.")).toBeTruthy();
});

test("요청 주소는 내 user_id + limit=100·offset=0", async () => {
  fetchMock.mockImplementation(() => ok([]));
  render(<MyPostsScreenContainer />);
  await waitFor(() => expect(fetchMock).toHaveBeenCalled());
  expect(fetchMock.mock.calls[0][0]).toBe("https://api.test/community/posts?user_id=1&limit=100&offset=0");
});

test("한 쪽이 100개로 꽉 차면 다음 쪽(offset=100)도 받고, 덜 차면 멈춤", async () => {
  const page1 = Array.from({ length: 100 }, (_, i) => post(i + 1));
  fetchMock.mockImplementationOnce(() => ok(page1)).mockImplementationOnce(() => ok([post(101)]));
  render(<MyPostsScreenContainer />);
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
  expect(fetchMock.mock.calls[1][0]).toContain("offset=100");
  expect(await screen.findByText("글1")).toBeTruthy();
});

test("서버가 남의 글을 섞어 줘도 내 글만, 같은 id는 한 번만", async () => {
  fetchMock.mockImplementation(() => ok([post(1), post(2, 99), post(1), post(3, "1")]));
  render(<MyPostsScreenContainer />);
  expect(await screen.findByText("글1")).toBeTruthy();
  expect(screen.getAllByText("글1")).toHaveLength(1);
  expect(screen.queryByText("글2")).toBeNull();
  expect(screen.getByText("글3")).toBeTruthy();
});

test("비로그인(user 없음)이면 요청하지 않음", async () => {
  mockUser = null;
  fetchMock.mockImplementation(() => ok([post(1)]));
  render(<MyPostsScreenContainer />);
  await act(async () => {});
  expect(fetchMock).not.toHaveBeenCalled();
});

test("첫 포커스는 다시 받지 않고, 두 번째 포커스(상세에서 돌아옴)부터 다시 받아 지운 글을 뺌", async () => {
  fetchMock.mockImplementationOnce(() => ok([post(1), post(2)])).mockImplementation(() => ok([post(2)]));
  render(<MyPostsScreenContainer />);
  expect(await screen.findByText("글1")).toBeTruthy();
  expect(fetchMock).toHaveBeenCalledTimes(1);
  await act(async () => mockFocus[mockFocus.length - 1]());
  await waitFor(() => expect(screen.queryByText("글1")).toBeNull());
  expect(fetchMock).toHaveBeenCalledTimes(2);
  expect(screen.getByText("글2")).toBeTruthy();
});

test("글을 누르면 그 id로 상세, 뒤로는 goBack(같은 탭에서 들어옴)", async () => {
  fetchMock.mockImplementation(() => ok([post(5)]));
  render(<MyPostsScreenContainer />);
  fireEvent.press(await screen.findByText("글5"));
  expect(mockNav.navigate).toHaveBeenCalledWith("PostDetailScreen", { postId: 5 });
  fireEvent.press(screen.getByLabelText("뒤로"));
  expect(mockNav.goBack).toHaveBeenCalledTimes(1);
});

test("내 정보에서 왔으면(returnTo) 뒤로 = 스택에서 빼고 그 탭으로", async () => {
  const parent = { navigate: jest.fn() };
  mockNav.getParent.mockReturnValue(parent);
  mockParams = { returnTo: "내 정보" };
  fetchMock.mockImplementation(() => ok([]));
  render(<MyPostsScreenContainer />);
  await act(async () => {});
  fireEvent.press(screen.getByLabelText("뒤로"));
  expect(mockNav.goBack).not.toHaveBeenCalled();
  expect(mockNav.dispatch).toHaveBeenCalledTimes(1);
  expect(parent.navigate).toHaveBeenCalledWith("내 정보");
});

// 의심점: 보던 목록이 있는데 다시 받기(포커스)가 실패하면 목록을 통째로 오류 화면으로 바꿈(posts는 그대로 들고 있음).
// 글 검색(PostSearch)은 같은 경우 보던 결과를 남김(27차) — 현재 동작을 기대값으로 둠
test("보던 목록이 있어도 다시 받기가 500이면 오류 화면으로 바뀜(현재 동작)", async () => {
  fetchMock.mockImplementationOnce(() => ok([post(1)])).mockImplementation(() => fail(500));
  render(<MyPostsScreenContainer />);
  expect(await screen.findByText("글1")).toBeTruthy();
  await act(async () => mockFocus[mockFocus.length - 1]());
  expect(await screen.findByText("불러오지 못했어요")).toBeTruthy();
  expect(screen.queryByText("글1")).toBeNull();
});

// 의심점: 비로그인이면 요청 없이 '아직 쓴 글이 없어요'(로그인 안내가 아님) — 현재 동작
test("비로그인이면 빈 안내 '아직 쓴 글이 없어요'(현재 동작)", async () => {
  mockUser = null;
  render(<MyPostsScreenContainer />);
  expect(await screen.findByText("아직 쓴 글이 없어요")).toBeTruthy();
});
