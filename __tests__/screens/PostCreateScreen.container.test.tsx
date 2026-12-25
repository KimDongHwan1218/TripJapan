// 글쓰기 container 직접 테스트(35차) — view·usePostCreate·여행후기 화면은 가짜로. 새 글/수정 글 초기값,
// 등록 성공 뒤 이동·토스트·markAllStale, '여행후기' 칩으로 바꿀 때 쓴 게 있으면 묻는 알림, 수정 중엔 후기 흐름으로 안 바뀜을 본다.
import React from "react";
import { Alert, Text } from "react-native";
import { render, act, screen } from "@testing-library/react-native";

const mockNavigate = jest.fn();
const mockGoBack = jest.fn();
let mockParams: Record<string, unknown> = { boardType: "free" };
jest.mock("@react-navigation/native", () => ({
  useNavigation: () => ({ navigate: mockNavigate, goBack: mockGoBack }),
  useRoute: () => ({ params: mockParams }),
}));

let mockLast: any = null;
jest.mock("@/screens/community/PostCreateScreen.view", () => ({
  __esModule: true,
  default: (props: any) => {
    mockLast = props;
    return null;
  },
}));
jest.mock("@/screens/community/TripReviewComposeScreen", () => {
  const { Text: T } = jest.requireActual("react-native");
  return { __esModule: true, default: () => <T>여행후기 작성 화면</T> };
});

const mockSubmit = jest.fn();
const mockHookArgs = jest.fn();
let mockImages: string[] = [];
jest.mock("@/screens/community/hooks/usePostCreate", () => ({
  usePostCreate: (initial: string[]) => {
    mockHookArgs(initial);
    return { loading: false, images: mockImages, pickImages: jest.fn(), removeImage: jest.fn(), submitPost: mockSubmit };
  },
}));
let mockUser: any = { id: "7" };
jest.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: mockUser }) }));
const mockToast = jest.fn();
jest.mock("@/contexts/ToastContext", () => ({ useToast: () => ({ showToast: mockToast }) }));
const mockStale = jest.fn();
jest.mock("@/contexts/CommunityContext", () => ({ useCommunity: () => ({ markAllStale: mockStale }) }));

import PostCreateScreenContainer from "@/screens/community/PostCreateScreen.container";

const EDIT = { id: 31, title: "옛 제목", content: "옛 본문", image_urls: ["https://img.example.org/a.jpg"] };

beforeEach(() => {
  jest.clearAllMocks();
  mockLast = null;
  mockParams = { boardType: "free" };
  mockImages = [];
  mockUser = { id: "7" };
});

describe("PostCreateScreen.container", () => {
  test("새 글 — 빈 제목·본문, 수정 아님, 사진 초기값 []", () => {
    render(<PostCreateScreenContainer />);
    expect(mockLast).toMatchObject({ boardType: "free", title: "", body: "", editing: false, loading: false });
    expect(mockHookArgs).toHaveBeenCalledWith([]);
  });

  test("수정 — 옛 제목·본문·사진으로 시작, editing true", () => {
    mockParams = { boardType: "free", editPost: EDIT };
    render(<PostCreateScreenContainer />);
    expect(mockLast).toMatchObject({ title: "옛 제목", body: "옛 본문", editing: true });
    expect(mockHookArgs).toHaveBeenCalledWith(EDIT.image_urls);
  });

  test("등록 — submitPost에 숫자 userId·게시판·제목·본문", () => {
    render(<PostCreateScreenContainer />);
    act(() => mockLast.onChangeTitle("제목"));
    act(() => mockLast.onChangeBody("본문"));
    act(() => mockLast.onSubmit());
    expect(mockSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ userId: 7, boardType: "free", title: "제목", body: "본문", editPostId: undefined })
    );
  });

  test("비로그인이면 userId undefined", () => {
    mockUser = null;
    render(<PostCreateScreenContainer />);
    act(() => mockLast.onSubmit());
    expect(mockSubmit.mock.calls[0][0].userId).toBeUndefined();
  });

  test("새 글 성공 — 다른 목록 stale, 등록 토스트, 니루톡으로 newPost 넘김", () => {
    render(<PostCreateScreenContainer />);
    act(() => mockLast.onSubmit());
    const newPost = { id: 99 };
    act(() => mockSubmit.mock.calls[0][0].onSuccess(newPost));
    expect(mockStale).toHaveBeenCalledTimes(1);
    expect(mockToast).toHaveBeenCalledWith("게시글이 등록됐어요.", "success");
    expect(mockNavigate).toHaveBeenCalledWith("CommunityScreen", { newPost, fromCreate: true });
    expect(mockGoBack).not.toHaveBeenCalled();
  });

  test("수정 성공 — editPostId 넘기고, 수정 토스트 뒤 goBack(목록으로 이동 안 함)", () => {
    mockParams = { boardType: "free", editPost: EDIT };
    render(<PostCreateScreenContainer />);
    act(() => mockLast.onSubmit());
    expect(mockSubmit.mock.calls[0][0].editPostId).toBe(31);
    act(() => mockSubmit.mock.calls[0][0].onSuccess({ id: 31 }));
    expect(mockStale).toHaveBeenCalled();
    expect(mockToast).toHaveBeenCalledWith("게시글이 수정됐어요.", "success");
    expect(mockGoBack).toHaveBeenCalledTimes(1);
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  test("쓴 게 없으면 '여행후기' 칩 → 바로 여행후기 작성 화면", () => {
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    render(<PostCreateScreenContainer />);
    act(() => mockLast.onChangeBoardType("review"));
    expect(alert).not.toHaveBeenCalled();
    expect(screen.getByText("여행후기 작성 화면")).toBeTruthy();
    alert.mockRestore();
  });

  test("제목을 썼으면 묻고, '그대로 쓰기'면 그대로", () => {
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    render(<PostCreateScreenContainer />);
    act(() => mockLast.onChangeTitle("쓰던 글"));
    act(() => mockLast.onChangeBoardType("review"));
    expect(alert).toHaveBeenCalledWith("여행후기로 바꿀까요?", expect.any(String), expect.any(Array));
    expect(screen.queryByText("여행후기 작성 화면")).toBeNull();
    expect(mockLast.boardType).toBe("free");
    const buttons = alert.mock.calls[0][2] as { text: string; onPress?: () => void }[];
    expect(buttons[0]).toMatchObject({ text: "그대로 쓰기", style: "cancel" });
    act(() => buttons[1].onPress?.());
    expect(screen.getByText("여행후기 작성 화면")).toBeTruthy();
    alert.mockRestore();
  });

  test("사진만 골라 둔 경우에도 묻고, 공백뿐인 본문은 쓴 것으로 안 침", () => {
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    render(<PostCreateScreenContainer />);
    act(() => mockLast.onChangeBody("   "));
    act(() => mockLast.onChangeBoardType("review"));
    expect(alert).not.toHaveBeenCalled();

    mockImages = ["file:///a.jpg"];
    mockLast = null;
    render(<PostCreateScreenContainer />);
    act(() => mockLast.onChangeBoardType("review"));
    expect(alert).toHaveBeenCalledTimes(1);
    alert.mockRestore();
  });

  test("다른 게시판 칩은 묻지 않고 바로 바뀜", () => {
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    render(<PostCreateScreenContainer />);
    act(() => mockLast.onChangeTitle("쓰던 글"));
    act(() => mockLast.onChangeBoardType("qna"));
    expect(alert).not.toHaveBeenCalled();
    expect(mockLast.boardType).toBe("qna");
    alert.mockRestore();
  });

  test("수정 중엔 review여도 후기 흐름으로 안 바뀌고 글 그대로", () => {
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    mockParams = { boardType: "review", editPost: EDIT };
    render(<PostCreateScreenContainer />);
    expect(screen.queryByText("여행후기 작성 화면")).toBeNull();
    expect(mockLast.boardType).toBe("review");
    act(() => mockLast.onChangeBoardType("review"));
    expect(alert).not.toHaveBeenCalled();
    alert.mockRestore();
  });

  test("route가 review로 열리면 처음부터 여행후기 작성 화면", () => {
    mockParams = { boardType: "review" };
    render(<PostCreateScreenContainer />);
    expect(screen.getByText("여행후기 작성 화면")).toBeTruthy();
    expect(mockLast).toBeNull();
  });

  test("취소는 goBack", () => {
    render(<PostCreateScreenContainer />);
    mockLast.onCancel();
    expect(mockGoBack).toHaveBeenCalledTimes(1);
    expect(Text).toBeTruthy();
  });
});
