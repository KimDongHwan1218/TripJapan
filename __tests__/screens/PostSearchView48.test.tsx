// 니루톡 글 찾기 화면(screens/community/PostSearchScreen.view) — 글 줄(FeedRow)은 제목만 그리는 목으로:
// 짧은 검색어·실패·로딩·결과 없음 안내, 글 누르기, 뒤로, 검색어 입력. 2026-12-25 오토파일럿(tests-screens-48)
import React from "react";
import { render, fireEvent, screen } from "@testing-library/react-native";
import PostSearchView from "@/screens/community/PostSearchScreen.view";

jest.mock("@react-navigation/native", () => ({ useNavigation: () => ({ navigate: jest.fn(), goBack: jest.fn() }) }));
jest.mock("@/screens/community/CommunityScreen.view", () => {
  const { Text } = jest.requireActual("react-native");
  return {
    FeedRow: ({ post, onPress, showBoard }: { post: { id: number; title: string }; onPress: () => void; showBoard?: boolean }) => (
      <Text onPress={onPress}>{`row:${post.title}:${showBoard ? "board" : "-"}`}</Text>
    ),
  };
});

const posts = [{ id: 1, title: "라멘" }, { id: 2, title: "스시" }] as any[];
const setup = (over: Partial<React.ComponentProps<typeof PostSearchView>> = {}) => {
  const props = {
    query: "라멘",
    onChangeQuery: jest.fn(),
    posts: [] as any[],
    loading: false,
    failed: false,
    tooShort: false,
    onBack: jest.fn(),
    onPressPost: jest.fn(),
    ...over,
  };
  render(<PostSearchView {...props} />);
  return props;
};

test("두 글자 미만이면 안내만, 글이 있어도 목록 숨김", () => {
  setup({ tooShort: true, posts });
  expect(screen.getByText("두 글자 이상 넣으면 제목·본문에서 찾아요")).toBeTruthy();
  expect(screen.queryByText(/^row:/)).toBeNull();
});

test("실패하면 실패 안내", () => {
  setup({ failed: true });
  expect(screen.getByText("검색하지 못했어요. 잠시 뒤 다시 해 주세요")).toBeTruthy();
});

test("읽는 중이면 진행 표시, 빈 안내 없음", () => {
  setup({ loading: true });
  expect(screen.getByLabelText("불러오는 중")).toBeTruthy();
  expect(screen.queryByText("맞는 글이 없어요")).toBeNull();
});

test("결과 0개면 '맞는 글이 없어요'", () => {
  setup();
  expect(screen.getByText("맞는 글이 없어요")).toBeTruthy();
  expect(screen.queryByLabelText("불러오는 중")).toBeNull();
});

test("글 줄은 게시판 이름 보이기(showBoard)로, 누르면 그 id", () => {
  const p = setup({ posts });
  expect(screen.getByText("row:라멘:board")).toBeTruthy();
  fireEvent.press(screen.getByText("row:스시:board"));
  expect(p.onPressPost).toHaveBeenCalledWith(2);
});

test("현재 동작 고정: 실패해도 이전 결과가 있으면 글을 그대로 보여 주고 실패 안내는 안 나옴", () => {
  setup({ failed: true, posts });
  expect(screen.getByText("row:라멘:board")).toBeTruthy();
  expect(screen.queryByText("검색하지 못했어요. 잠시 뒤 다시 해 주세요")).toBeNull();
});

test("현재 동작 고정: 짧은 검색어 + 실패면 짧은 검색어 안내가 이김", () => {
  setup({ tooShort: true, failed: true });
  expect(screen.getByText("두 글자 이상 넣으면 제목·본문에서 찾아요")).toBeTruthy();
});

test("뒤로 버튼, 검색창 입력", () => {
  const p = setup();
  fireEvent.press(screen.getByLabelText("뒤로"));
  expect(p.onBack).toHaveBeenCalled();
  const input = screen.getByPlaceholderText("니루톡 글 찾기");
  expect(input.props.value).toBe("라멘");
  fireEvent.changeText(input, "우동");
  expect(p.onChangeQuery).toHaveBeenCalledWith("우동");
});
