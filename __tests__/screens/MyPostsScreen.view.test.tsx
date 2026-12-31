// 내가 쓴 글(view) — 화면을 띄우지 않고 로딩·오류·빈 목록·목록·누름 콜백을 검사(RNTL 시범, 2026-12-23 오토파일럿)
import React from "react";
// SubTop이 useSafeAreaInsets를 씀 — Provider 없이 렌더하려고 라이브러리 공식 목
jest.mock("react-native-safe-area-context", () => require("react-native-safe-area-context/jest/mock").default);
// FeedRow(CommunityScreen.view)가 장소 훅까지 끌어와서 AsyncStorage·env·supabase를 목으로(.env 없는 CI)
jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));
jest.mock("@/config/env", () => ({ ENV: { API_BASE_URL: "https://api.test" } }));
jest.mock("@/utils/supabaseClient", () => ({ supabase: {} }));
// BackButton이 useNavigation을 부름(onPress를 줘도) — NavigationContainer 없이 렌더하려고
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), useNavigation: () => ({ goBack: jest.fn() }) }));
// 아이콘 폰트 비동기 로딩이 act() 밖 setState 경고를 내서 이름만 그리는 가짜로
jest.mock("@expo/vector-icons", () => {
  const { Text } = jest.requireActual("react-native");
  const Icon = ({ name }: { name: string }) => <Text>{`icon:${name}`}</Text>;
  return new Proxy({}, { get: () => Icon });
});
import { render, screen, fireEvent, act } from "@testing-library/react-native";
import MyPostsView from "@/screens/community/MyPostsScreen.view";
import { FeedRow } from "@/screens/community/CommunityScreen.view";
import { formatCount } from "@/utils/format";
import type { Post } from "@/contexts/CommunityContext";

const post = (id: number, over: Partial<Post> = {}): Post => ({
  id,
  user_id: 1,
  title: `글 ${id}`,
  content: `본문 ${id}`,
  created_at: "2026-12-01T00:00:00Z",
  updated_at: "2026-12-01T00:00:00Z",
  views: 0,
  likesCount: 0,
  commentsCount: 0,
  profileId: 1,
  nickname: "여행자",
  profile_image_url: "",
  ...over,
});

const base = {
  posts: [] as Post[],
  loading: false,
  error: null as string | null,
  onPressPost: jest.fn(),
  onGoBack: jest.fn(),
  onRefresh: jest.fn(),
};

beforeEach(() => jest.clearAllMocks());

test("처음 불러오는 중이면 로딩 표시, 8초 뒤 '다시 불러오기'를 누르면 onRefresh", () => {
  jest.useFakeTimers();
  try {
    render(<MyPostsView {...base} loading />);
    expect(screen.getByLabelText("불러오는 중")).toBeTruthy();
    expect(screen.queryByText("다시 불러오기")).toBeNull();
    act(() => jest.advanceTimersByTime(8000));
    fireEvent.press(screen.getByText("다시 불러오기"));
    expect(base.onRefresh).toHaveBeenCalledTimes(1);
  } finally {
    jest.useRealTimers();
  }
});

test("오류면 안내 + '다시 시도'가 onRefresh를 부름", () => {
  render(<MyPostsView {...base} error="게시글을 불러오지 못했어요." />);
  expect(screen.getByText("불러오지 못했어요")).toBeTruthy();
  expect(screen.getByText("게시글을 불러오지 못했어요.")).toBeTruthy();
  fireEvent.press(screen.getByText("다시 시도"));
  expect(base.onRefresh).toHaveBeenCalledTimes(1);
});

test("글이 없으면 빈 안내", () => {
  render(<MyPostsView {...base} />);
  expect(screen.getByText(/아직 쓴 글이 없어요/)).toBeTruthy();
  expect(screen.queryByText("최신순")).toBeNull(); // 글이 1개 이하면 정렬 칸 없음
});

test("글을 누르면 그 id로 onPressPost, '반응 많은 순'이면 반응 많은 글이 위로", () => {
  const posts = [post(1, { title: "조용한 글" }), post(2, { title: "인기 글", commentsCount: 3 })];
  render(<MyPostsView {...base} posts={posts} />);
  fireEvent.press(screen.getByText("인기 글"));
  expect(base.onPressPost).toHaveBeenCalledWith(2);

  const order = () => screen.getAllByText(/조용한 글|인기 글/).map((n) => n.props.children);
  expect(order()).toEqual(["조용한 글", "인기 글"]);
  fireEvent.press(screen.getByText("반응 많은 순"));
  expect(order()).toEqual(["인기 글", "조용한 글"]);
});

test("뒤로 버튼은 로딩 중에도 동작", () => {
  render(<MyPostsView {...base} loading />);
  fireEvent.press(screen.getByLabelText("뒤로"));
  expect(base.onGoBack).toHaveBeenCalled();
});

// FeedRow 숫자 표기(사용자 #284): 999 그대로 · 1,000~9,999 쉼표 · 1만 이상 "1.2만"(버림, .0 버림) + 인기·게시판 라벨
test("FeedRow: 좋아요·댓글 숫자를 국내 앱식으로, 반응 많으면 '인기' 라벨, 섞인 목록이면 게시판 라벨", () => {
  expect(formatCount(0)).toBe("0");
  expect(formatCount(999)).toBe("999");
  expect(formatCount(1234)).toBe("1,234");
  expect(formatCount(9999)).toBe("9,999");
  expect(formatCount(10000)).toBe("1만");
  expect(formatCount(12999)).toBe("1.2만");
  expect(formatCount(253000)).toBe("25.3만");
  render(<FeedRow post={post(7, { likesCount: 12345, commentsCount: 1500, category: "question" })} onPress={jest.fn()} showBoard />);
  expect(screen.getByText("1.2만")).toBeTruthy();
  expect(screen.getByText("1,500")).toBeTruthy();
  expect(screen.getByText("인기")).toBeTruthy();
  expect(screen.getByText("질문")).toBeTruthy();
});

test("FeedRow: 반응이 적으면 '인기' 없음, showBoard 없으면 게시판 라벨 없음", () => {
  render(<FeedRow post={post(8, { likesCount: 3, commentsCount: 2, category: "question" })} onPress={jest.fn()} />);
  expect(screen.queryByText("인기")).toBeNull();
  expect(screen.queryByText("질문")).toBeNull();
  expect(screen.getByLabelText("좋아요 3개")).toBeTruthy();
});

// 저장본에서 서명 주소를 뺀 사진("")은 회색 자리로 남고, 주소가 아닌 path는 안 그림(12-24 38개 합친 뒤 리뷰 — PostRow에만 있던 처리)
test("FeedRow 썸네일: '' → 회색 자리, path → 안 그림, 주소 → 사진", () => {
  const { Image } = jest.requireActual("react-native");
  const r1 = render(<FeedRow post={post(9, { image_urls: [""] })} onPress={jest.fn()} />);
  expect(screen.getByTestId("feed-thumb-empty")).toBeTruthy();
  expect(r1.UNSAFE_queryAllByType(Image)).toHaveLength(0);
  r1.unmount();
  const r2 = render(<FeedRow post={post(10, { image_urls: ["u1/post/a.jpg"] })} onPress={jest.fn()} />);
  expect(screen.queryByTestId("feed-thumb-empty")).toBeNull();
  expect(r2.UNSAFE_queryAllByType(Image)).toHaveLength(0);
  r2.unmount();
  const r3 = render(<FeedRow post={post(11, { image_urls: ["https://x.test/a.jpg"] })} onPress={jest.fn()} />);
  expect(r3.UNSAFE_queryAllByType(Image)).toHaveLength(1);
});

// memo + 같은 onPress 하나(12-25 코드 리뷰 3번): 줄은 누를 때 자기 id를 넘기고, props가 같으면 다시 그리지 않음
test("FeedRow: 누르면 onPress(id), 같은 props로 다시 렌더해도 줄은 그대로(memo)", () => {
  const onPress = jest.fn();
  const p = post(12);
  const r = render(<FeedRow post={p} onPress={onPress} />);
  fireEvent.press(screen.getByText("글 12"));
  expect(onPress).toHaveBeenCalledWith(12);
  const before = screen.getByText("글 12");
  r.rerender(<FeedRow post={p} onPress={onPress} />);
  expect(screen.getByText("글 12")).toBe(before);
  expect((FeedRow as any).$$typeof).toBe(Symbol.for("react.memo"));
});
