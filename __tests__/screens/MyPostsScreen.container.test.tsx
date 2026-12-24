// 내가 쓴 글(container) — 처음 포커스는 훅이 받으니 건너뛰고 두 번째 포커스부터 새로고침(지운 글이 남던 버그, 2026-12-03),
// 글을 누르면 상세로, 내 정보에서 왔으면 뒤로 = 내 정보 탭. view는 MyPostsScreen.view.test에서. 2026-12-24 오토파일럿(tests-screens-20)
import React from "react";
import { render } from "@testing-library/react-native";

const mockNav = { navigate: jest.fn(), goBack: jest.fn() };
let mockFocus: (() => void) | null = null;
jest.mock("@react-navigation/native", () => ({
  useNavigation: () => mockNav,
  useFocusEffect: (cb: () => void) => {
    mockFocus = cb;
  },
}));
jest.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { id: "7" } }) }));
const mockHook = { posts: [{ id: 1 }], loading: false, error: null, refresh: jest.fn() };
const mockUseMyPosts = jest.fn((_id?: string) => mockHook);
jest.mock("@/screens/community/hooks/useMyPosts", () => ({ useMyPosts: (id?: string) => mockUseMyPosts(id) }));
let mockBack: (() => void) | null = null;
jest.mock("@/hooks/useReturnToTab", () => ({ useReturnToTab: () => mockBack }));
let mockViewProps: Record<string, any> = {};
jest.mock("@/screens/community/MyPostsScreen.view", () => (props: Record<string, any>) => {
  mockViewProps = props;
  return null;
});

import MyPostsScreenContainer from "@/screens/community/MyPostsScreen.container";

beforeEach(() => {
  jest.clearAllMocks();
  mockBack = null;
  mockFocus = null;
});

it("내 id로 글을 받고 훅 결과를 view에 그대로 넘김", () => {
  render(<MyPostsScreenContainer />);
  expect(mockUseMyPosts).toHaveBeenCalledWith("7");
  expect(mockViewProps).toMatchObject({ posts: [{ id: 1 }], loading: false, error: null, onRefresh: mockHook.refresh });
});

it("처음 포커스는 건너뛰고 두 번째 포커스부터 새로고침", () => {
  render(<MyPostsScreenContainer />);
  mockFocus!();
  expect(mockHook.refresh).not.toHaveBeenCalled();
  mockFocus!();
  mockFocus!();
  expect(mockHook.refresh).toHaveBeenCalledTimes(2);
});

it("글을 누르면 글 상세로", () => {
  render(<MyPostsScreenContainer />);
  mockViewProps.onPressPost(42);
  expect(mockNav.navigate).toHaveBeenCalledWith("PostDetailScreen", { postId: 42 });
});

it("뒤로: 돌아갈 탭이 없으면 goBack, 있으면 그 탭으로", () => {
  const { unmount } = render(<MyPostsScreenContainer />);
  mockViewProps.onGoBack();
  expect(mockNav.goBack).toHaveBeenCalledTimes(1);
  unmount();
  mockBack = jest.fn();
  render(<MyPostsScreenContainer />);
  mockViewProps.onGoBack();
  expect(mockBack).toHaveBeenCalledTimes(1);
  expect(mockNav.goBack).toHaveBeenCalledTimes(1);
});
