// 니루톡 글 상세 container — view·usePostDetail을 목으로 바꿔 container가 view에 넘기는 동작만 봄:
// 글 삭제(성공·401·500·연결 실패·두 번 누르기), 댓글 삭제, 신고(비로그인·409·500·성공), 댓글 등록 성공 토스트,
// 수정 화면으로 넘기는 값, 다시 돌아오면 다시 불러오기, 내 글 판별. 2026-12-25 오토파일럿 화면 테스트 37차
import React from "react";
import { render, act } from "@testing-library/react-native";
import PostDetailContainer from "@/screens/community/redesign/TaviTalkPostDetailContainer";

let mockViewProps: any = null;
jest.mock("@/screens/community/redesign/TaviTalkPostDetailView", () => ({
  __esModule: true,
  default: (props: any) => {
    mockViewProps = props;
    return null;
  },
}));

let mockFocus: (() => void) | null = null;
const mockNav = {
  goBack: jest.fn(),
  navigate: jest.fn(),
  addListener: jest.fn((_e: string, cb: () => void) => {
    mockFocus = cb;
    return () => {};
  }),
};
let mockParams: any = { postId: 42 };
jest.mock("@react-navigation/native", () => ({
  useNavigation: () => mockNav,
  useRoute: () => ({ params: mockParams }),
}));

let mockUser: any = { id: 1 };
jest.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: mockUser }) }));
const mockToast = jest.fn();
jest.mock("@/contexts/ToastContext", () => ({ useToast: () => ({ showToast: mockToast }) }));
const mockRemovePost = jest.fn();
jest.mock("@/contexts/CommunityContext", () => ({ useCommunity: () => ({ removePost: mockRemovePost }) }));

const mockSend = jest.fn();
const mockSubmit = jest.fn();
const mockRemoveComment = jest.fn();
const mockReload = jest.fn();
const mockToggleLike = jest.fn();
let mockHookArgs: any[] = [];
let mockDetail: any = {};
jest.mock("@/screens/community/hooks/usePostDetail", () => ({
  usePostDetail: (...args: any[]) => {
    mockHookArgs = args;
    return mockDetail;
  },
}));

const res = (status: number) => Promise.resolve({ ok: status >= 200 && status < 300, status } as Response);
const post = { id: 42, user_id: 1, title: "제목", content: "본문", category: "food" };

beforeEach(() => {
  jest.clearAllMocks();
  mockViewProps = null;
  mockFocus = null;
  mockParams = { postId: 42 };
  mockUser = { id: 1 };
  mockDetail = {
    send: mockSend,
    post,
    images: ["a.jpg"],
    comments: [],
    commentsLoaded: true,
    likesCount: 3,
    liked: false,
    loading: false,
    submittingComment: false,
    submitComment: mockSubmit,
    toggleLike: mockToggleLike,
    removeComment: mockRemoveComment,
    reload: mockReload,
  };
});

describe("view에 넘기는 값", () => {
  test("훅 값을 그대로 넘기고 '다시 시도'는 reload, 좋아요는 toggleLike", () => {
    render(<PostDetailContainer />);
    expect(mockViewProps.post).toBe(post);
    expect(mockViewProps.images).toEqual(["a.jpg"]);
    expect(mockViewProps.likesCount).toBe(3);
    expect(mockViewProps.onRetry).toBe(mockReload);
    expect(mockViewProps.onToggleLike).toBe(mockToggleLike);
    expect(mockViewProps.currentUserId).toBe(1);
  });

  test("postId가 문자열이어도 숫자로 바꿔 훅에 넘기고 user id도 숫자로", () => {
    mockParams = { postId: "42" };
    mockUser = { id: "1" };
    render(<PostDetailContainer />);
    expect(mockHookArgs[0]).toBe(42);
    expect(mockHookArgs[2]).toBe(1);
  });

  test("잘못된 id면 훅이 부르는 onInvalidId가 뒤로 가기", () => {
    mockParams = {};
    render(<PostDetailContainer />);
    expect(Number.isNaN(mockHookArgs[0])).toBe(true);
    mockHookArgs[1]();
    expect(mockNav.goBack).toHaveBeenCalledTimes(1);
  });

  test("내 글이면 isMyPost, 남의 글·비로그인이면 아님", () => {
    const { rerender } = render(<PostDetailContainer />);
    expect(mockViewProps.isMyPost).toBe(true);
    mockDetail = { ...mockDetail, post: { ...post, user_id: 2 } };
    rerender(<PostDetailContainer />);
    expect(mockViewProps.isMyPost).toBe(false);
    mockUser = null;
    mockDetail = { ...mockDetail, post };
    rerender(<PostDetailContainer />);
    expect(mockViewProps.isMyPost).toBe(false);
    expect(mockViewProps.currentUserId).toBeUndefined();
  });

  test("글을 받기 전(post=null)엔 작성자 열기 없음, 받으면 그 사람 프로필로", () => {
    mockDetail = { ...mockDetail, post: null, loading: true };
    const { rerender } = render(<PostDetailContainer />);
    expect(mockViewProps.onOpenAuthor).toBeUndefined();
    expect(mockViewProps.isMyPost).toBe(false);
    mockDetail = { ...mockDetail, post: { ...post, user_id: 7 }, loading: false };
    rerender(<PostDetailContainer />);
    mockViewProps.onOpenAuthor();
    expect(mockNav.navigate).toHaveBeenCalledWith("ProfileScreen", { userId: 7 });
  });

  test("뒤로 가기", () => {
    render(<PostDetailContainer />);
    mockViewProps.onGoBack();
    expect(mockNav.goBack).toHaveBeenCalledTimes(1);
  });
});

describe("다시 돌아오면 다시 불러오기", () => {
  test("첫 focus는 넘기고(훅이 이미 받음) 두 번째부터 reload", () => {
    render(<PostDetailContainer />);
    expect(mockNav.addListener).toHaveBeenCalledWith("focus", expect.any(Function));
    act(() => mockFocus!());
    expect(mockReload).not.toHaveBeenCalled();
    act(() => mockFocus!());
    act(() => mockFocus!());
    expect(mockReload).toHaveBeenCalledTimes(2);
  });
});

describe("수정", () => {
  test("수정 화면으로 종류·제목·본문·사진을 넘김", () => {
    render(<PostDetailContainer />);
    mockViewProps.onEdit();
    expect(mockNav.navigate).toHaveBeenCalledWith("PostCreateScreen", {
      boardType: "food",
      editPost: { id: 42, title: "제목", content: "본문", image_urls: ["a.jpg"] },
    });
  });

  test("종류·제목·본문이 비면 free와 빈 글자로", () => {
    mockDetail = { ...mockDetail, post: { id: 42, user_id: 1 }, images: [] };
    render(<PostDetailContainer />);
    mockViewProps.onEdit();
    expect(mockNav.navigate).toHaveBeenCalledWith("PostCreateScreen", {
      boardType: "free",
      editPost: { id: 42, title: "", content: "", image_urls: [] },
    });
  });

  test("글이 없으면 아무 데도 안 감", () => {
    mockDetail = { ...mockDetail, post: null };
    render(<PostDetailContainer />);
    mockViewProps.onEdit();
    expect(mockNav.navigate).not.toHaveBeenCalled();
  });
});

describe("댓글 등록", () => {
  test("성공 콜백이면 입력칸을 비우고 '등록됐어요' 토스트", () => {
    mockSubmit.mockImplementation((_t: string, ok: () => void) => ok());
    render(<PostDetailContainer />);
    act(() => mockViewProps.onInputChange("좋은 글이네요"));
    expect(mockViewProps.input).toBe("좋은 글이네요");
    act(() => mockViewProps.onSubmitComment());
    expect(mockSubmit).toHaveBeenCalledWith("좋은 글이네요", expect.any(Function));
    expect(mockViewProps.input).toBe("");
    expect(mockToast).toHaveBeenCalledWith("댓글이 등록됐어요.", "success");
  });

  test("실패면(콜백 안 부름) 입력칸을 그대로 두고 토스트 없음", () => {
    mockSubmit.mockImplementation(() => {});
    render(<PostDetailContainer />);
    act(() => mockViewProps.onInputChange("남길 말"));
    act(() => mockViewProps.onSubmitComment());
    expect(mockViewProps.input).toBe("남길 말");
    expect(mockToast).not.toHaveBeenCalled();
  });
});

describe("글 삭제", () => {
  test("성공이면 DELETE → 토스트 → 목록에서 빼고 뒤로", async () => {
    mockSend.mockImplementation(() => res(200));
    render(<PostDetailContainer />);
    await act(async () => mockViewProps.onDelete());
    expect(mockSend).toHaveBeenCalledWith("https://api.test/community/posts/42", { method: "DELETE" });
    expect(mockToast).toHaveBeenCalledWith("게시글이 삭제됐어요.", "info");
    expect(mockRemovePost).toHaveBeenCalledWith(42);
    expect(mockNav.goBack).toHaveBeenCalledTimes(1);
  });

  test.each([401, 403, 500])("%i이면 실패 토스트, 목록·화면 그대로", async (status) => {
    mockSend.mockImplementation(() => res(status));
    render(<PostDetailContainer />);
    await act(async () => mockViewProps.onDelete());
    expect(mockToast).toHaveBeenCalledWith("게시글 삭제에 실패했어요.", "error");
    expect(mockRemovePost).not.toHaveBeenCalled();
    expect(mockNav.goBack).not.toHaveBeenCalled();
  });

  test("연결 실패도 실패 토스트", async () => {
    mockSend.mockImplementation(() => Promise.reject(new Error("network")));
    render(<PostDetailContainer />);
    await act(async () => mockViewProps.onDelete());
    expect(mockToast).toHaveBeenCalledWith("게시글 삭제에 실패했어요.", "error");
  });

  test("지우는 중 다시 눌러도 DELETE는 한 번, 끝나면 다시 보낼 수 있음", async () => {
    let finish!: (r: Response) => void;
    mockSend.mockImplementationOnce(() => new Promise<Response>((r) => (finish = r)));
    render(<PostDetailContainer />);
    let first!: Promise<void>;
    act(() => {
      first = mockViewProps.onDelete();
    });
    await act(async () => mockViewProps.onDelete());
    expect(mockSend).toHaveBeenCalledTimes(1);
    await act(async () => {
      finish({ ok: false, status: 500 } as Response);
      await first;
    });
    expect(mockToast).toHaveBeenCalledTimes(1);
    mockSend.mockImplementationOnce(() => res(200));
    await act(async () => mockViewProps.onDelete());
    expect(mockSend).toHaveBeenCalledTimes(2);
  });
});

describe("댓글 삭제", () => {
  test("성공이면 목록에서 빼고 '삭제됐어요'", async () => {
    mockSend.mockImplementation(() => res(200));
    render(<PostDetailContainer />);
    await act(async () => mockViewProps.onDeleteComment(9));
    expect(mockSend).toHaveBeenCalledWith("https://api.test/community/comments/9", { method: "DELETE" });
    expect(mockRemoveComment).toHaveBeenCalledWith(9);
    expect(mockToast).toHaveBeenCalledWith("댓글이 삭제됐어요.", "info");
  });

  test.each([401, 500])("%i이면 댓글을 그대로 두고 실패 토스트", async (status) => {
    mockSend.mockImplementation(() => res(status));
    render(<PostDetailContainer />);
    await act(async () => mockViewProps.onDeleteComment(9));
    expect(mockRemoveComment).not.toHaveBeenCalled();
    expect(mockToast).toHaveBeenCalledWith("댓글 삭제에 실패했어요.", "error");
  });

  test("같은 댓글은 지우는 중 한 번만, 다른 댓글은 따로 보냄", async () => {
    const pending: Array<(r: Response) => void> = [];
    mockSend.mockImplementation(() => new Promise<Response>((r) => pending.push(r)));
    render(<PostDetailContainer />);
    act(() => {
      mockViewProps.onDeleteComment(9);
      mockViewProps.onDeleteComment(9);
      mockViewProps.onDeleteComment(10);
    });
    expect(mockSend).toHaveBeenCalledTimes(2);
    await act(async () => {
      pending.forEach((r) => r({ ok: true, status: 200 } as Response));
    });
    expect(mockRemoveComment).toHaveBeenCalledWith(9);
    expect(mockRemoveComment).toHaveBeenCalledWith(10);
  });
});

describe("신고", () => {
  test("비로그인이면 요청 없이 '로그인이 필요해요'", async () => {
    mockUser = null;
    render(<PostDetailContainer />);
    await act(async () => mockViewProps.onReport("스팸"));
    expect(mockSend).not.toHaveBeenCalled();
    expect(mockToast).toHaveBeenCalledWith("로그인이 필요해요.", "error");
  });

  test("성공이면 이유·신고자 id를 담아 POST, '접수됐어요'", async () => {
    mockSend.mockImplementation(() => res(201));
    render(<PostDetailContainer />);
    await act(async () => mockViewProps.onReport("욕설/혐오"));
    const [url, init] = mockSend.mock.calls[0];
    expect(url).toBe("https://api.test/community/posts/42/report");
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body)).toEqual({ reporter_id: 1, reason: "욕설/혐오" });
    expect(mockToast).toHaveBeenCalledWith("신고가 접수됐어요.", "success");
  });

  test("409면 '이미 신고한 글'(실패 아님)", async () => {
    mockSend.mockImplementation(() => res(409));
    render(<PostDetailContainer />);
    await act(async () => mockViewProps.onReport("스팸"));
    expect(mockToast).toHaveBeenCalledWith("이미 신고한 글이에요.", "info");
  });

  test.each([401, 500])("%i이면 '신고에 실패했어요'", async (status) => {
    mockSend.mockImplementation(() => res(status));
    render(<PostDetailContainer />);
    await act(async () => mockViewProps.onReport("기타"));
    expect(mockToast).toHaveBeenCalledWith("신고에 실패했어요.", "error");
  });

  test("연결 실패도 '신고에 실패했어요'", async () => {
    mockSend.mockImplementation(() => Promise.reject(new Error("network")));
    render(<PostDetailContainer />);
    await act(async () => mockViewProps.onReport("기타"));
    expect(mockToast).toHaveBeenCalledWith("신고에 실패했어요.", "error");
  });
});
