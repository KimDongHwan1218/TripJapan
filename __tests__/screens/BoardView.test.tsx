// 게시판 한 곳 view(BoardScreen.view) — BoardScreen.test(8차)는 CommunityProvider + fetch 목으로 큰 흐름 6개만 봤고
// view를 직접 import한 테스트는 master와 tests-screens-1~32 어디에도 없었음. props만 넣어 그리는 쪽을 봄:
// 오류(설명 문구·다시 시도 = onRefresh, 오류가 로딩을 이김), 첫 로딩 점 3개(8초 뒤 '다시 불러오기' = onRefresh), 다시 받는 중엔 보던 글 유지,
// 공지 줄, 빈 상태(일반만 — 이벤트·사진 이벤트는 안내로 대신), 더 받는 중(스피너·참가작 'n+개')·더 받기 실패 줄(onRetryMore),
// 끝에 닿으면 onLoadMore·당겨서 새로고침, 이벤트 머리(오늘 마감·D-n·'n월 n일까지'·지난 마감 숨김), 사진 이벤트 격자(사진 있는 글만, 누르면 상세),
// 아래 버튼(일반 = 떠 있는 연필, 이벤트 = [참여하기]/[사진 올리고 참여하기]), 뒤로. 테스트 33차(2026-12-25 오토파일럿). 공통 목은 __tests__/jest.setup.tsx
import React from "react";
import { FlatList, RefreshControl } from "react-native";
import { render, screen, fireEvent, act } from "@testing-library/react-native";
import BoardScreenView from "@/screens/community/BoardScreen.view";
import type { Post } from "@/contexts/CommunityContext";

jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useNavigation: () => ({ goBack: jest.fn(), navigate: jest.fn() }),
}));

const KANA = /[\u3040-\u30ff]/;
type Props = React.ComponentProps<typeof BoardScreenView>;
const post = (id: number, title: string, extra: Partial<Post> = {}): Post => ({
  id, user_id: 1, title, content: `${title} 본문`, created_at: new Date(Date.now() - 3600000).toISOString(), updated_at: "",
  views: 0, likesCount: 1, commentsCount: 0, profileId: 1, nickname: "여행자", profile_image_url: "", ...extra,
});
const make = (over: Partial<Props> = {}): Props => ({
  board: { key: "food", label: "맛집 추천" },
  posts: [],
  loading: false,
  loadingMore: false,
  error: null,
  refreshing: false,
  onRefresh: jest.fn(),
  onLoadMore: jest.fn(),
  onPressPost: jest.fn(),
  onPressCreate: jest.fn(),
  onGoBack: jest.fn(),
  ...over,
});
const renderView = (over: Partial<Props> = {}) => {
  const p = make(over);
  return { p, ...render(<BoardScreenView {...p} />) };
};
const daysFromNow = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  d.setHours(23, 59, 59, 0); // 저녁에 돌려도 "오늘 마감"이 지난 마감이 되지 않게
  return d;
};

afterEach(() => jest.useRealTimers());

describe("오류·로딩", () => {
  test("오류면 '불러오지 못했어요' + 받은 설명 + 다시 시도 → onRefresh, 목록·빈 상태 없음", () => {
    const { p } = renderView({ error: "게시글을 불러오지 못했어요.", posts: [post(1, "보던 글")] });
    expect(screen.getByText("불러오지 못했어요")).toBeTruthy();
    expect(screen.getByText("게시글을 불러오지 못했어요.")).toBeTruthy();
    expect(screen.queryByText("보던 글")).toBeNull();
    fireEvent.press(screen.getByText("다시 시도"));
    expect(p.onRefresh).toHaveBeenCalledTimes(1);
  });

  test("오류가 로딩을 이김(로딩 중이어도 오류 화면)", () => {
    renderView({ error: "x", loading: true });
    expect(screen.getByText("불러오지 못했어요")).toBeTruthy();
    expect(screen.queryByLabelText("불러오는 중")).toBeNull();
  });

  test("이벤트 게시판에서 오류가 나면 아래 [참여하기]를 숨김(다시 시도만)", () => {
    renderView({ error: "x", board: { key: "event_a", label: "이벤트", event: { description: null, endsAt: null, requireImage: false } } });
    // 33차 의심점을 고침: 전엔 목록을 못 받았는데도 참여 버튼이 살아 있었음
    expect(screen.queryByText("참여하기")).toBeNull();
    expect(screen.queryByText("마감됐어요")).toBeNull();
    expect(screen.getByText("다시 시도")).toBeTruthy();
  });

  test("첫 로딩(글 0개)은 점 3개, 8초 지나면 '다시 불러오기' → onRefresh", () => {
    jest.useFakeTimers();
    const { p } = renderView({ loading: true });
    expect(screen.getByLabelText("불러오는 중")).toBeTruthy();
    expect(screen.queryByText("다시 불러오기")).toBeNull();
    act(() => {
      jest.advanceTimersByTime(8000);
    });
    fireEvent.press(screen.getByLabelText("다시 불러오기"));
    expect(p.onRefresh).toHaveBeenCalledTimes(1);
  });

  test("이미 글이 있으면 로딩 중에도 목록 유지(점 화면으로 안 바뀜)", () => {
    renderView({ loading: true, posts: [post(1, "보던 글")] });
    expect(screen.getByText("보던 글")).toBeTruthy();
    expect(screen.queryByLabelText("불러오는 중")).toBeNull();
  });
});

describe("일반 게시판 목록", () => {
  test("머리 제목·뒤로 → onGoBack, 가나 없음", () => {
    const { p } = renderView({ posts: [post(1, "오사카 라멘")] });
    expect(screen.getByText("맛집 추천")).toBeTruthy();
    fireEvent.press(screen.getByLabelText("뒤로"));
    expect(p.onGoBack).toHaveBeenCalled();
    expect(screen.queryAllByText(KANA)).toHaveLength(0);
  });

  test("글 줄(제목·본문·닉네임·좋아요·댓글)을 그리고 누르면 onPressPost(id)", () => {
    const { p } = renderView({ posts: [post(4, "교토 맛집", { likesCount: 3, commentsCount: 2 }), post(5, "나라 사슴")] });
    expect(screen.getByText("교토 맛집 본문")).toBeTruthy();
    expect(screen.getByLabelText("좋아요 3개")).toBeTruthy();
    expect(screen.getByLabelText("댓글 2개")).toBeTruthy();
    fireEvent.press(screen.getByText("나라 사슴"));
    expect(p.onPressPost).toHaveBeenCalledWith(5);
  });

  test("0개면 '아직 글이 없어요' + 글쓰기 → onPressCreate", () => {
    const { p } = renderView();
    expect(screen.getByText("아직 글이 없어요")).toBeTruthy();
    expect(screen.getByText("첫 글을 남겨 보세요")).toBeTruthy();
    fireEvent.press(screen.getByText("글쓰기"));
    expect(p.onPressCreate).toHaveBeenCalledTimes(1);
  });

  test("떠 있는 연필(글쓰기) → onPressCreate, 참여하기 버튼 없음", () => {
    const { p } = renderView({ posts: [post(1, "a")] });
    fireEvent.press(screen.getByLabelText("글쓰기"));
    expect(p.onPressCreate).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("참여하기")).toBeNull();
  });

  test("공지가 있으면 목록 위에 공지 줄", () => {
    renderView({ board: { key: "free", label: "자유", notice: "광고 글은 지워져요" }, posts: [post(1, "a")] });
    expect(screen.getByText("광고 글은 지워져요")).toBeTruthy();
  });

  test("끝에 닿으면 onLoadMore, 당기면 onRefresh(refreshing 전달)", () => {
    const { p, UNSAFE_getByType } = renderView({ posts: [post(1, "a")], refreshing: true });
    fireEvent(UNSAFE_getByType(FlatList), "onEndReached");
    expect(p.onLoadMore).toHaveBeenCalled();
    const rc = UNSAFE_getByType(RefreshControl);
    expect(rc.props.refreshing).toBe(true);
    act(() => rc.props.onRefresh());
    expect(p.onRefresh).toHaveBeenCalled();
  });

  test("더 받는 중이면 아래에 작은 점(실패 줄은 없음)", () => {
    renderView({ posts: [post(1, "a")], loadingMore: true, loadMoreFailed: true });
    expect(screen.getByLabelText("불러오는 중")).toBeTruthy();
    expect(screen.queryByText("더 불러오지 못했어요. 눌러서 다시 시도")).toBeNull();
  });

  test("더 받기 실패면 한 줄 → 누르면 onRetryMore", () => {
    const onRetryMore = jest.fn();
    renderView({ posts: [post(1, "a")], loadMoreFailed: true, onRetryMore });
    fireEvent.press(screen.getByText("더 불러오지 못했어요. 눌러서 다시 시도"));
    expect(onRetryMore).toHaveBeenCalledTimes(1);
  });
});

describe("이벤트 게시판", () => {
  const event = (over: Partial<NonNullable<Props["board"]["event"]>> = {}) => ({
    key: "event_snow",
    label: "눈 사진 이벤트",
    event: { description: "눈 내린 거리를 찍어 주세요", endsAt: daysFromNow(3).toISOString(), requireImage: false, ...over },
  });

  test("D-3 + 'n월 n일까지 참여할 수 있어요' + 설명 + 참가작 수, 글 줄도 그림", () => {
    const d = daysFromNow(3);
    renderView({ board: event(), posts: [post(1, "삿포로 눈"), post(2, "오타루")] });
    expect(screen.getByText("D-3")).toBeTruthy();
    expect(screen.getByText(`${d.getMonth() + 1}월 ${d.getDate()}일까지 참여할 수 있어요`)).toBeTruthy();
    expect(screen.getByText("눈 내린 거리를 찍어 주세요")).toBeTruthy();
    expect(screen.getByText("참가작 2개")).toBeTruthy();
    expect(screen.getByText("삿포로 눈")).toBeTruthy();
  });

  test("오늘 마감이면 '오늘 마감'", () => {
    renderView({ board: event({ endsAt: daysFromNow(0).toISOString() }), posts: [post(1, "a")] });
    expect(screen.getByText("오늘 마감")).toBeTruthy();
  });

  test("마감이 지났으면 D-day·'까지' 줄을 숨기고 [참여하기] 대신 꺼진 '마감됐어요'", () => {
    const { p } = renderView({ board: event({ endsAt: new Date(Date.now() - 2 * 86400000).toISOString() }), posts: [post(1, "a")] });
    expect(screen.queryByText(/^D-\d+$/)).toBeNull();
    expect(screen.queryByText("오늘 마감")).toBeNull();
    expect(screen.queryByText(/참여할 수 있어요$/)).toBeNull();
    // 33차 의심점을 고침: 전엔 마감 지난 이벤트도 [참여하기]가 그대로 보였음
    expect(screen.queryByText("참여하기")).toBeNull();
    fireEvent.press(screen.getByText("마감됐어요"));
    expect(p.onPressCreate).not.toHaveBeenCalled();
  });

  test("마감·설명이 없으면 참가작 줄만", () => {
    renderView({ board: event({ endsAt: null, description: null }), posts: [post(1, "a")] });
    expect(screen.getByText("참가작 1개")).toBeTruthy();
    expect(screen.queryByText("눈 내린 거리를 찍어 주세요")).toBeNull();
  });

  test("더 받는 중이면 '참가작 n+개'", () => {
    renderView({ board: event(), posts: [post(1, "a"), post(2, "b")], loadingMore: true });
    expect(screen.getByText("참가작 2+개")).toBeTruthy();
  });

  test("0개면 첫 참가작 안내만(일반 빈 상태 '아직 글이 없어요'는 안 보임)", () => {
    renderView({ board: event() });
    expect(screen.getByText("아직 참가작이 없어요. 첫 참가작이 되어 보세요")).toBeTruthy();
    expect(screen.queryByText("아직 글이 없어요")).toBeNull();
  });

  test("아래 [참여하기] → onPressCreate, 떠 있는 연필 없음", () => {
    const { p } = renderView({ board: event(), posts: [post(1, "a")] });
    fireEvent.press(screen.getByText("참여하기"));
    expect(p.onPressCreate).toHaveBeenCalledTimes(1);
    expect(screen.queryByLabelText("글쓰기")).toBeNull();
  });

  test("사진 이벤트: 사진 있는 글만 격자·개수, 글 줄은 안 그림, 칸을 누르면 그 글", () => {
    const { p } = renderView({
      board: event({ requireImage: true }),
      posts: [
        post(1, "사진 없음"),
        post(2, "눈 사진", { image_urls: ["https://cdn.test/2.jpg"] }),
        post(3, "빈 배열", { image_urls: [] }),
        post(4, "또 사진", { image_urls: ["https://cdn.test/4.jpg", "https://cdn.test/4b.jpg"] }),
      ],
    });
    expect(screen.getByText("참가작 2개")).toBeTruthy();
    expect(screen.getByText("사진 올리고 참여하기")).toBeTruthy();
    expect(screen.queryByText("눈 사진")).toBeNull();
    expect(screen.queryByText("사진 없음")).toBeNull();
    const tiles = screen.getAllByLabelText("사진 글 보기");
    expect(tiles).toHaveLength(2);
    fireEvent.press(tiles[0]);
    expect(p.onPressPost).toHaveBeenCalledWith(2);
  });

  test("사진 이벤트에 글이 있어도 사진 글이 0개면 첫 참가작 안내", () => {
    renderView({ board: event({ requireImage: true }), posts: [post(1, "글만")] });
    expect(screen.getByText("아직 참가작이 없어요. 첫 참가작이 되어 보세요")).toBeTruthy();
    expect(screen.queryAllByLabelText("사진 글 보기")).toHaveLength(0);
  });
});
