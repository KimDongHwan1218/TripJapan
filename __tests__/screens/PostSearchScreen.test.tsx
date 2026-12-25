// 니루톡 글 검색 — view(두 글자 미만 안내·스켈레톤·실패+다시 시도·0건·개수 줄·결과 누르기)와 container(fetch 목: 401·500이면 실패 문구,
// 두 글자 미만은 요청 안 함, 옛 서버가 전체 글을 주면 검색어로 한 번 더 거름, 실패 뒤 검색어를 바꾸면 다시 받음). 2026-12-24 오토파일럿.
// 입력 뒤 300ms 디바운스는 진짜 타이머로 기다림(findBy 기본 1초 안). 공통 목은 __tests__/jest.setup.tsx
import React from "react";
import { act, render, screen, fireEvent } from "@testing-library/react-native";
import PostSearchView from "@/screens/community/PostSearchScreen.view";
import PostSearchScreenContainer from "@/screens/community/PostSearchScreen.container";
import type { Post } from "@/contexts/CommunityContext";

const mockNav = { goBack: jest.fn(), navigate: jest.fn() };
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useNavigation: () => mockNav,
  useFocusEffect: () => {},
}));

const post = (id: number, title: string, content = "본문") =>
  ({ id, title, content, nickname: "여행자", created_at: new Date().toISOString(), likesCount: 1, commentsCount: 2 }) as unknown as Post;

const viewBase = {
  query: "",
  onChangeQuery: jest.fn(),
  posts: [] as Post[],
  loading: false,
  failed: false,
  tooShort: false,
  onBack: jest.fn(),
  onPressPost: jest.fn(),
};

beforeEach(() => jest.clearAllMocks());

describe("PostSearchView", () => {
  test("두 글자 미만이면 안내만 — 넘겨받은 글이 있어도 그리지 않음, 개수 줄 없음", () => {
    render(<PostSearchView {...viewBase} tooShort posts={[post(1, "라멘 맛집")]} />);
    expect(screen.getByText("어떤 글을 찾을까요?")).toBeTruthy();
    expect(screen.getByText("두 글자 이상 넣으면 제목·본문에서 찾아요")).toBeTruthy();
    expect(screen.queryByText("라멘 맛집")).toBeNull();
    expect(screen.queryByLabelText(/검색 결과/)).toBeNull();
  });

  test("결과 없이 받는 중이면 스켈레톤(불러오는 중), 0건 문구는 숨김", () => {
    render(<PostSearchView {...viewBase} query="라멘" loading />);
    expect(screen.getByLabelText("불러오는 중")).toBeTruthy();
    expect(screen.queryByText(/글이 없어요/)).toBeNull();
  });

  test("결과가 있는 채로 다시 받는 중이면 결과는 그대로 + 머리 줄에 작은 로딩", () => {
    render(<PostSearchView {...viewBase} query="라멘" loading posts={[post(1, "라멘 맛집")]} />);
    expect(screen.getByText("라멘 맛집")).toBeTruthy();
    expect(screen.getByLabelText("검색 결과 1개")).toBeTruthy();
    expect(screen.getByLabelText("불러오는 중")).toBeTruthy();
  });

  test("실패면 0건과 다른 안내 + '다시 시도'가 onRetry를 부름", () => {
    const onRetry = jest.fn();
    render(<PostSearchView {...viewBase} query="라멘" failed onRetry={onRetry} />);
    expect(screen.getByText("검색하지 못했어요")).toBeTruthy();
    expect(screen.queryByText(/글이 없어요/)).toBeNull();
    fireEvent.press(screen.getByText("다시 시도"));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  test("onRetry가 없으면 실패 안내에 버튼 없음", () => {
    render(<PostSearchView {...viewBase} query="라멘" failed />);
    expect(screen.queryByText("다시 시도")).toBeNull();
  });

  test("0건이면 검색어를 넣은 안내", () => {
    render(<PostSearchView {...viewBase} query=" 라멘 " />);
    expect(screen.getByText("'라멘' 글이 없어요")).toBeTruthy();
    expect(screen.getByText("다른 낱말로 찾아 보세요")).toBeTruthy();
  });

  test("결과 개수 줄 — 한 번에 받는 수를 채우면 '+'", () => {
    const { rerender } = render(<PostSearchView {...viewBase} query="라멘" posts={[post(1, "가"), post(2, "나")]} />);
    expect(screen.getByLabelText("검색 결과 2개")).toBeTruthy();
    rerender(<PostSearchView {...viewBase} query="라멘" posts={[post(1, "가"), post(2, "나")]} capped />);
    expect(screen.getByLabelText("검색 결과 2개 이상")).toBeTruthy();
    expect(screen.getByText("2+")).toBeTruthy();
  });

  test("결과 줄을 누르면 그 글 id로 onPressPost, 입력은 onChangeQuery", () => {
    render(<PostSearchView {...viewBase} query="라멘" posts={[post(5, "라멘 맛집")]} />);
    fireEvent.press(screen.getByText("라멘 맛집"));
    expect(viewBase.onPressPost).toHaveBeenCalledWith(5);
    fireEvent.changeText(screen.getByPlaceholderText("니루톡 글 찾기"), "스시");
    expect(viewBase.onChangeQuery).toHaveBeenCalledWith("스시");
  });
});

describe("PostSearchScreenContainer (fetch 목)", () => {
  const json = (status: number, body: unknown) =>
    Promise.resolve({ ok: status >= 200 && status < 300, status, json: () => Promise.resolve(body) } as Response);
  let fetchMock: jest.Mock;
  beforeEach(() => {
    fetchMock = jest.fn();
    global.fetch = fetchMock as unknown as typeof fetch;
  });
  const type = (v: string) => fireEvent.changeText(screen.getByPlaceholderText("니루톡 글 찾기"), v);

  test("두 글자 미만이면 요청하지 않음", async () => {
    render(<PostSearchScreenContainer />);
    type("라");
    // 디바운스(300ms)가 지나도 요청이 없어야 함 — act 안에서 기다려 목록 갱신 경고가 안 나게
    await act(() => new Promise((r) => setTimeout(r, 400)));
    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.getByText("두 글자 이상 넣으면 제목·본문에서 찾아요")).toBeTruthy();
  });

  test("500이면 실패 문구, 검색어를 바꾸면 다시 받아 결과를 그림", async () => {
    fetchMock.mockImplementation(() => json(500, null));
    render(<PostSearchScreenContainer />);
    type("라멘");
    expect(await screen.findByText("검색하지 못했어요")).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledWith("https://api.test/community/posts?q=%EB%9D%BC%EB%A9%98&limit=30", expect.anything());

    fetchMock.mockImplementation(() => json(200, [{ id: 3, title: "스시 오마카세", content: "", likes_count: 4, comments_count: 1, created_at: new Date().toISOString() }]));
    type("스시");
    expect(await screen.findByText("스시 오마카세")).toBeTruthy();
    expect(screen.queryByText("검색하지 못했어요")).toBeNull();
    // 서버 likes_count/comments_count → 줄의 숫자
    expect(screen.getByLabelText("댓글 1개")).toBeTruthy();
    expect(screen.getByLabelText("좋아요 4개")).toBeTruthy();
    fireEvent.press(screen.getByText("스시 오마카세"));
    expect(mockNav.navigate).toHaveBeenCalledWith("PostDetailScreen", { postId: 3 });
  });

  test("실패 뒤 '다시 시도'를 누르면 같은 검색어로 다시 받음", async () => {
    fetchMock.mockImplementation(() => json(500, null));
    render(<PostSearchScreenContainer />);
    type("교토");
    expect(await screen.findByText("검색하지 못했어요")).toBeTruthy();
    fetchMock.mockImplementation(() => json(200, [{ id: 9, title: "교토 단풍", content: "", created_at: new Date().toISOString() }]));
    fireEvent.press(screen.getByText("다시 시도"));
    expect(await screen.findByText("교토 단풍")).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  test("401이어도 실패 문구(빈 결과로 속이지 않음)", async () => {
    fetchMock.mockImplementation(() => json(401, { error: "unauthorized" }));
    render(<PostSearchScreenContainer />);
    type("교토");
    expect(await screen.findByText("검색하지 못했어요")).toBeTruthy();
    expect(screen.queryByText(/글이 없어요/)).toBeNull();
  });

  test("검색어를 모르는 옛 서버가 전체 글을 줘도 제목·본문에 검색어가 있는 것만", async () => {
    fetchMock.mockImplementation(() =>
      json(200, [
        { id: 1, title: "오사카 라멘", content: "", created_at: new Date().toISOString() },
        { id: 2, title: "환전 질문", content: "엔화 어디서", created_at: new Date().toISOString() },
        { id: 3, title: "맛집", content: "라멘 추천해요", created_at: new Date().toISOString() },
      ])
    );
    render(<PostSearchScreenContainer />);
    type("라멘");
    expect(await screen.findByText("오사카 라멘")).toBeTruthy();
    expect(screen.getByText("맛집")).toBeTruthy();
    expect(screen.queryByText("환전 질문")).toBeNull();
  });
});
