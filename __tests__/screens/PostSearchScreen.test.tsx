// 니루톡 글 검색 — view(두 글자 미만 안내·받는 중·실패·0건·결과 누르기)와 container(fetch 목: 401·500이면 실패 문구,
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
  test("두 글자 미만이면 안내만 — 넘겨받은 글이 있어도 그리지 않음", () => {
    render(<PostSearchView {...viewBase} tooShort posts={[post(1, "라멘 맛집")]} />);
    expect(screen.getByText("두 글자 이상 넣으면 제목·본문에서 찾아요")).toBeTruthy();
    expect(screen.queryByText("라멘 맛집")).toBeNull();
  });

  test("받는 중이면 로딩 표시, '맞는 글이 없어요'는 숨김", () => {
    render(<PostSearchView {...viewBase} query="라멘" loading />);
    expect(screen.getByLabelText("불러오는 중")).toBeTruthy();
    expect(screen.queryByText("맞는 글이 없어요")).toBeNull();
  });

  test("실패면 0건과 다른 문구", () => {
    render(<PostSearchView {...viewBase} query="라멘" failed />);
    expect(screen.getByText("검색하지 못했어요. 잠시 뒤 다시 해 주세요")).toBeTruthy();
    expect(screen.queryByText("맞는 글이 없어요")).toBeNull();
  });

  test("0건이면 '맞는 글이 없어요'", () => {
    render(<PostSearchView {...viewBase} query="라멘" />);
    expect(screen.getByText("맞는 글이 없어요")).toBeTruthy();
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
    expect(await screen.findByText("검색하지 못했어요. 잠시 뒤 다시 해 주세요")).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledWith("https://api.test/community/posts?q=%EB%9D%BC%EB%A9%98&limit=30", expect.anything());

    fetchMock.mockImplementation(() => json(200, [{ id: 3, title: "스시 오마카세", content: "", likes_count: 4, comments_count: 1, created_at: new Date().toISOString() }]));
    type("스시");
    expect(await screen.findByText("스시 오마카세")).toBeTruthy();
    expect(screen.queryByText("검색하지 못했어요. 잠시 뒤 다시 해 주세요")).toBeNull();
    // 서버 likes_count/comments_count → 줄의 숫자
    expect(screen.getByLabelText("댓글 1개")).toBeTruthy();
    expect(screen.getByLabelText("좋아요 4개")).toBeTruthy();
    fireEvent.press(screen.getByText("스시 오마카세"));
    expect(mockNav.navigate).toHaveBeenCalledWith("PostDetailScreen", { postId: 3 });
  });

  test("401이어도 실패 문구(빈 결과로 속이지 않음)", async () => {
    fetchMock.mockImplementation(() => json(401, { error: "unauthorized" }));
    render(<PostSearchScreenContainer />);
    type("교토");
    expect(await screen.findByText("검색하지 못했어요. 잠시 뒤 다시 해 주세요")).toBeTruthy();
    expect(screen.queryByText("맞는 글이 없어요")).toBeNull();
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

  // 리뷰 13:34 회차 5번(2026-12-26): 새 검색어를 받는 동안 앞 결과가 보이던 것 / 30개에서 끊기던 것
  const row = (id: number, title: string) => ({ id, title, content: "", created_at: new Date().toISOString() });

  test("검색어를 바꾸면 앞 결과를 바로 비우고, 늦게 온 앞 검색 응답은 버림", async () => {
    let resolveFirst: (v: Response) => void = () => {};
    fetchMock.mockImplementationOnce(() => json(200, [row(1, "라멘 맛집")]));
    render(<PostSearchScreenContainer />);
    type("라멘");
    expect(await screen.findByText("라멘 맛집")).toBeTruthy();

    // 두 번째 검색어 응답은 늦게 오게 붙잡아 둠
    fetchMock.mockImplementationOnce(() => new Promise<Response>((r) => (resolveFirst = r)));
    type("라멘집");
    // 입력 즉시(디바운스 전) 앞 결과가 사라지고 로딩 표시
    expect(screen.queryByText("라멘 맛집")).toBeNull();
    expect(screen.getByLabelText("불러오는 중")).toBeTruthy();
    await act(() => new Promise((r) => setTimeout(r, 350)));

    // 그 사이 검색어를 또 바꿈 → 세 번째 결과가 그려지고, 늦게 온 두 번째 응답은 덮어쓰지 않음
    fetchMock.mockImplementationOnce(() => json(200, [row(9, "스시 오마카세")]));
    type("스시");
    expect(await screen.findByText("스시 오마카세")).toBeTruthy();
    await act(async () => resolveFirst((await json(200, [row(2, "라멘집 늦은 응답")])) as Response));
    expect(screen.queryByText("라멘집 늦은 응답")).toBeNull();
    expect(screen.getByText("스시 오마카세")).toBeTruthy();
  });

  test("30개가 꽉 차면 끝에 닿을 때 offset=30으로 다음 쪽을 붙이고, 덜 차면 더 안 받음", async () => {
    const page1 = Array.from({ length: 30 }, (_, i) => row(i + 1, `라멘 ${i + 1}`));
    fetchMock.mockImplementationOnce(() => json(200, page1)).mockImplementationOnce(() => json(200, [row(30, "라멘 30"), row(31, "라멘 31")]));
    render(<PostSearchScreenContainer />);
    type("라멘");
    expect(await screen.findByText("라멘 1")).toBeTruthy();

    const list = screen.UNSAFE_getByType(require("react-native").FlatList);
    await act(async () => list.props.onEndReached());
    expect(fetchMock).toHaveBeenLastCalledWith("https://api.test/community/posts?q=%EB%9D%BC%EB%A9%98&limit=30&offset=30", expect.anything());
    // FlatList는 테스트에서 앞 몇 줄만 그려서 data로 확인 — 31개, 쪽 사이에 겹친 글(30)은 한 번만
    const ids = () => (screen.UNSAFE_getByType(require("react-native").FlatList).props.data as Post[]).map((p) => p.id);
    expect(ids()).toHaveLength(31);
    expect(ids().filter((id) => id === 30)).toHaveLength(1);

    // 두 번째 쪽이 2개(30 미만)였으니 끝 — 다시 닿아도 요청 없음
    await act(async () => screen.UNSAFE_getByType(require("react-native").FlatList).props.onEndReached());
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
