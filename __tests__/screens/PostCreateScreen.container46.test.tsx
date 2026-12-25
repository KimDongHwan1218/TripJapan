// 글쓰기 container(PostCreateScreen.container) — usePostCreate·컨텍스트·view 목으로:
// 수정 글의 제목·본문·사진 초기값, 등록/수정 성공 시 토스트·이동·markAllStale, '여행후기' 칩 전환 확인창,
// 수정 중엔 여행후기 전용 화면으로 안 바뀜, userId 숫자 변환. 2026-12-25 오토파일럿(tests-screens-46)
import React from "react";
import { Alert } from "react-native";
import { render, act } from "@testing-library/react-native";
import PostCreateScreenContainer from "@/screens/community/PostCreateScreen.container";

const mockNav = { goBack: jest.fn(), navigate: jest.fn() };
let mockParams: Record<string, unknown> = {};
jest.mock("@react-navigation/native", () => ({
  useNavigation: () => mockNav,
  useRoute: () => ({ params: mockParams }),
}));

let mockUser: { id: string } | null = { id: "7" };
jest.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: mockUser }) }));
const mockShowToast = jest.fn();
jest.mock("@/contexts/ToastContext", () => ({ useToast: () => ({ showToast: mockShowToast }) }));
const mockMarkAllStale = jest.fn();
jest.mock("@/contexts/CommunityContext", () => ({ useCommunity: () => ({ markAllStale: mockMarkAllStale }) }));

const mockSubmitPost = jest.fn();
const mockUsePostCreate = jest.fn();
let mockImages: string[] = [];
jest.mock("@/screens/community/hooks/usePostCreate", () => ({
  usePostCreate: (initial: string[]) => {
    mockUsePostCreate(initial);
    return { loading: false, images: mockImages, pickImages: jest.fn(), removeImage: jest.fn(), submitPost: mockSubmitPost };
  },
}));

let mockProps: any = null;
jest.mock("@/screens/community/PostCreateScreen.view", () => ({
  __esModule: true,
  default: (p: any) => {
    mockProps = p;
    return null;
  },
}));
let mockReviewComposeRendered = 0;
jest.mock("@/screens/community/TripReviewComposeScreen", () => ({
  __esModule: true,
  default: () => {
    mockReviewComposeRendered += 1;
    return null;
  },
}));

const editPost = { id: 42, title: "원래 제목", content: "원래 본문", image_urls: ["https://x/a.jpg"] };

beforeEach(() => {
  jest.clearAllMocks();
  mockProps = null;
  mockImages = [];
  mockUser = { id: "7" };
  mockReviewComposeRendered = 0;
  mockParams = { boardType: "free" };
});

test("새 글: 빈 제목·본문, editing false, 사진 초기값은 빈 배열", () => {
  render(<PostCreateScreenContainer />);
  expect(mockProps.title).toBe("");
  expect(mockProps.body).toBe("");
  expect(mockProps.editing).toBe(false);
  expect(mockProps.boardType).toBe("free");
  expect(mockUsePostCreate).toHaveBeenCalledWith([]);
});

test("수정: 원래 글의 제목·본문·사진을 초기값으로", () => {
  mockParams = { boardType: "free", editPost };
  render(<PostCreateScreenContainer />);
  expect(mockProps.title).toBe("원래 제목");
  expect(mockProps.body).toBe("원래 본문");
  expect(mockProps.editing).toBe(true);
  expect(mockUsePostCreate).toHaveBeenCalledWith(["https://x/a.jpg"]);
});

test("제출: userId는 숫자로, 게시판·제목·본문·editPostId를 넘김", () => {
  mockParams = { boardType: "qna", editPost };
  render(<PostCreateScreenContainer />);
  act(() => mockProps.onSubmit());
  expect(mockSubmitPost).toHaveBeenCalledWith(
    expect.objectContaining({ userId: 7, boardType: "qna", title: "원래 제목", body: "원래 본문", editPostId: 42 })
  );
});

test("비로그인이면 userId undefined", () => {
  mockUser = null;
  render(<PostCreateScreenContainer />);
  act(() => mockProps.onSubmit());
  expect(mockSubmitPost.mock.calls[0][0].userId).toBeUndefined();
});

test("현재 동작 고정: 숫자가 아닌 user.id는 NaN으로 넘어감", () => {
  mockUser = { id: "abc" };
  render(<PostCreateScreenContainer />);
  act(() => mockProps.onSubmit());
  expect(mockSubmitPost.mock.calls[0][0].userId).toBeNaN();
});

test("새 글 등록 성공: markAllStale, 등록 토스트, CommunityScreen으로 newPost와 함께", () => {
  render(<PostCreateScreenContainer />);
  act(() => mockProps.onSubmit());
  const newPost = { id: 99 };
  act(() => mockSubmitPost.mock.calls[0][0].onSuccess(newPost));
  expect(mockMarkAllStale).toHaveBeenCalledTimes(1);
  expect(mockShowToast).toHaveBeenCalledWith("게시글이 등록됐어요.", "success");
  expect(mockNav.navigate).toHaveBeenCalledWith("CommunityScreen", { newPost, fromCreate: true });
  expect(mockNav.goBack).not.toHaveBeenCalled();
});

test("수정 성공: markAllStale, 수정 토스트, goBack(navigate 안 함)", () => {
  mockParams = { boardType: "free", editPost };
  render(<PostCreateScreenContainer />);
  act(() => mockProps.onSubmit());
  act(() => mockSubmitPost.mock.calls[0][0].onSuccess({ id: 42 }));
  expect(mockMarkAllStale).toHaveBeenCalledTimes(1);
  expect(mockShowToast).toHaveBeenCalledWith("게시글이 수정됐어요.", "success");
  expect(mockNav.goBack).toHaveBeenCalledTimes(1);
  expect(mockNav.navigate).not.toHaveBeenCalled();
});

test("쓴 게 없으면 '여행후기' 칩은 묻지 않고 바로 여행후기 전용 화면", () => {
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  render(<PostCreateScreenContainer />);
  act(() => mockProps.onChangeBoardType("review"));
  expect(alert).not.toHaveBeenCalled();
  expect(mockReviewComposeRendered).toBeGreaterThan(0);
});

test("제목을 썼으면 '여행후기' 칩에서 확인창 — '그대로 쓰기'면 게시판 그대로", () => {
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  render(<PostCreateScreenContainer />);
  act(() => mockProps.onChangeTitle("도쿄 맛집"));
  act(() => mockProps.onChangeBoardType("review"));
  expect(alert).toHaveBeenCalledTimes(1);
  expect(alert.mock.calls[0][0]).toBe("여행후기로 바꿀까요?");
  expect(mockProps.boardType).toBe("free");
  expect(mockReviewComposeRendered).toBe(0);
});

test("확인창의 '여행후기로'를 누르면 전용 화면으로 바뀜", () => {
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  render(<PostCreateScreenContainer />);
  act(() => mockProps.onChangeBody("본문"));
  act(() => mockProps.onChangeBoardType("review"));
  const buttons = alert.mock.calls[0][2] as { text: string; onPress?: () => void }[];
  act(() => buttons.find((b) => b.text === "여행후기로")!.onPress!());
  expect(mockReviewComposeRendered).toBeGreaterThan(0);
});

test("사진만 골라 둔 경우에도 확인창", () => {
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  mockImages = ["file:///a.jpg"];
  render(<PostCreateScreenContainer />);
  act(() => mockProps.onChangeBoardType("review"));
  expect(alert).toHaveBeenCalledTimes(1);
});

test("공백만 쓴 제목은 쓴 것으로 보지 않음", () => {
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  render(<PostCreateScreenContainer />);
  act(() => mockProps.onChangeTitle("   "));
  act(() => mockProps.onChangeBoardType("review"));
  expect(alert).not.toHaveBeenCalled();
});

test("수정 중엔 '여행후기'를 골라도 묻지 않고 글쓰기 화면 그대로(boardType만 review)", () => {
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  mockParams = { boardType: "free", editPost };
  render(<PostCreateScreenContainer />);
  act(() => mockProps.onChangeBoardType("review"));
  expect(alert).not.toHaveBeenCalled();
  expect(mockReviewComposeRendered).toBe(0);
  expect(mockProps.boardType).toBe("review");
});

test("처음부터 boardType review로 열면(새 글) 여행후기 전용 화면", () => {
  mockParams = { boardType: "review" };
  render(<PostCreateScreenContainer />);
  expect(mockReviewComposeRendered).toBeGreaterThan(0);
  expect(mockProps).toBeNull();
});

test("취소는 goBack", () => {
  render(<PostCreateScreenContainer />);
  act(() => mockProps.onCancel());
  expect(mockNav.goBack).toHaveBeenCalledTimes(1);
});
