// 니루톡 글 상세 container — 화면(view)은 props만 받아 두는 가짜로 바꾸고, container가 넘기는 손잡이를 fetch 목으로 확인.
// 글 삭제·댓글 삭제·신고(200·401→토큰 갱신·500·409·네트워크 끊김·비로그인), 두 번 누르기 막기, 수정·작성자 이동,
// 내 글 판정, 댓글 등록, 다시 돌아오면 다시 받기. 2026-12-26 오토파일럿 화면 테스트 86차
import React from "react";
import { Alert } from "react-native";
import { render, screen, waitFor, act } from "@testing-library/react-native";
import PostDetailContainer from "@/screens/community/redesign/TaviTalkPostDetailContainer";

type Props = Record<string, any>;
const mockLast: { props: Props | null } = { props: null };
jest.mock("@/screens/community/redesign/TaviTalkPostDetailView", () => {
  const R = jest.requireActual("react");
  const { Text } = jest.requireActual("react-native");
  return {
    __esModule: true,
    default: (p: Record<string, any>) => {
      mockLast.props = p;
      return R.createElement(Text, null, p.post?.title ?? (p.loading ? "loading" : "none"));
    },
  };
});

let mockFocus: (() => void) | null = null;
const mockNav = {
  goBack: jest.fn(),
  navigate: jest.fn(),
  addListener: jest.fn((_e: string, cb: () => void) => {
    mockFocus = cb;
    return () => {};
  }),
};
let mockParams: { postId: number | string } = { postId: 42 };
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useNavigation: () => mockNav,
  useRoute: () => ({ params: mockParams }),
}));
let mockUser: { id: number; nickname?: string } | null = { id: 1, nickname: "나" };
const mockRefresh = jest.fn<Promise<string | null>, []>(() => Promise.resolve(null));
jest.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ user: mockUser, accessToken: "tok", refreshAccessToken: mockRefresh }),
}));
const mockShowToast = jest.fn();
jest.mock("@/contexts/ToastContext", () => ({ useToast: () => ({ showToast: mockShowToast }) }));
const mockRemovePost = jest.fn();
jest.mock("@/contexts/CommunityContext", () => ({
  useCommunity: () => ({ findPost: () => undefined, patchPostCounts: () => {}, removePost: mockRemovePost }),
}));

const P = () => mockLast.props as Props;
const basePost = { id: 42, user_id: 2, title: "교토 단풍 후기", content: "기요미즈데라", category: "review", image_urls: ["a.jpg", "b.jpg"] };
let post: Record<string, unknown> = basePost;
const comments = [
  { id: 7, post_id: 42, user_id: 1, content: "좋아요" },
  { id: 8, post_id: 42, user_id: 3, content: "저도 가요" },
];

const res = (status: number, body: unknown = {}) =>
  Promise.resolve({ ok: status >= 200 && status < 300, status, json: () => Promise.resolve(body) } as Response);

// 쓰기 요청(DELETE·POST)은 차례대로 꺼내 쓰는 상태 코드 목록 — 비면 200
let writeStatuses: number[] = [];
let fetchMock: jest.Mock;
const writeCalls = () => fetchMock.mock.calls.filter(([u, init]) => init?.method && !String(u).endsWith("/view"));
const postGets = () => fetchMock.mock.calls.filter(([u]) => String(u) === "https://api.test/community/posts/42");

beforeEach(() => {
  jest.clearAllMocks();
  mockLast.props = null;
  mockFocus = null;
  mockParams = { postId: 42 };
  mockUser = { id: 1, nickname: "나" };
  mockRefresh.mockImplementation(() => Promise.resolve(null));
  post = basePost;
  writeStatuses = [];
  fetchMock = jest.fn((url: string, init?: RequestInit) => {
    if (url.endsWith("/view")) return res(200);
    if (init?.method) {
      const s = writeStatuses.length ? writeStatuses.shift()! : 200;
      if (s === 0) return Promise.reject(new Error("network"));
      return res(s, { id: 99, post_id: 42, user_id: 1, content: "새 댓글" });
    }
    if (url.endsWith("/comments")) return res(200, comments);
    if (url.includes("/likes-count")) return res(200, { count: 5, liked: false });
    return res(200, post);
  });
  global.fetch = fetchMock as unknown as typeof fetch;
  jest.spyOn(console, "error").mockImplementation(() => {});
  jest.spyOn(Alert, "alert").mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

async function mount() {
  render(<PostDetailContainer />);
  expect(await screen.findByText("교토 단풍 후기")).toBeTruthy();
  await waitFor(() => expect(P().commentsLoaded).toBe(true));
}

describe("처음 받기와 view에 넘기는 값", () => {
  test("받는 중엔 loading=true, 받으면 글·사진·댓글·좋아요 수를 넘김", async () => {
    render(<PostDetailContainer />);
    expect(P().loading).toBe(true);
    await mount();
    expect(P().loading).toBe(false);
    expect(P().images).toEqual(["a.jpg", "b.jpg"]);
    expect(P().comments).toHaveLength(2);
    expect(P().likesCount).toBe(5);
    expect(P().liked).toBe(false);
  });

  test("route의 postId가 문자열이어도 숫자로 바꿔 같은 주소를 부름", async () => {
    mockParams = { postId: "42" };
    await mount();
    expect(postGets().length).toBeGreaterThan(0);
  });

  test("남의 글이면 isMyPost=false, currentUserId는 내 id", async () => {
    await mount();
    expect(P().isMyPost).toBe(false);
    expect(P().currentUserId).toBe(1);
  });

  test("내 글이면 isMyPost=true", async () => {
    mockUser = { id: 2 };
    await mount();
    expect(P().isMyPost).toBe(true);
  });

  test("로그아웃이면 isMyPost=false, currentUserId 없음", async () => {
    mockUser = null;
    await mount();
    expect(P().isMyPost).toBe(false);
    expect(P().currentUserId).toBeUndefined();
  });

  test("onRetry를 부르면 글을 다시 받음", async () => {
    await mount();
    const before = postGets().length;
    await act(async () => P().onRetry());
    expect(postGets().length).toBe(before + 1);
  });

  test("첫 focus에선 다시 받지 않고, 두 번째 focus(수정 화면에서 돌아옴)부터 다시 받음", async () => {
    await mount();
    const before = postGets().length;
    await act(async () => mockFocus?.());
    expect(postGets().length).toBe(before);
    await act(async () => mockFocus?.());
    expect(postGets().length).toBe(before + 1);
  });
});

describe("이동 손잡이", () => {
  test("onGoBack은 뒤로", async () => {
    await mount();
    P().onGoBack();
    expect(mockNav.goBack).toHaveBeenCalledTimes(1);
  });

  test("onEdit은 글 종류·제목·본문·사진을 들고 글쓰기 화면으로", async () => {
    await mount();
    P().onEdit();
    expect(mockNav.navigate).toHaveBeenCalledWith("PostCreateScreen", {
      boardType: "review",
      editPost: { id: 42, title: "교토 단풍 후기", content: "기요미즈데라", image_urls: ["a.jpg", "b.jpg"] },
    });
  });

  test("글 종류가 없으면 onEdit은 자유게시판(free)으로", async () => {
    post = { id: 42, user_id: 2, title: "교토 단풍 후기" };
    await mount();
    P().onEdit();
    expect(mockNav.navigate).toHaveBeenCalledWith("PostCreateScreen", {
      boardType: "free",
      editPost: { id: 42, title: "교토 단풍 후기", content: "", image_urls: [] },
    });
  });

  test("onOpenAuthor는 작성자 프로필로", async () => {
    await mount();
    P().onOpenAuthor();
    expect(mockNav.navigate).toHaveBeenCalledWith("ProfileScreen", { userId: 2 });
  });

  test("작성자 id가 없으면 onOpenAuthor를 넘기지 않음", async () => {
    post = { id: 42, title: "교토 단풍 후기" };
    await mount();
    expect(P().onOpenAuthor).toBeUndefined();
  });
});

describe("글 삭제(onDelete)", () => {
  test("200이면 토큰을 붙여 DELETE, 안내 후 목록에서 빼고 뒤로", async () => {
    await mount();
    await act(async () => P().onDelete());
    const [url, init] = writeCalls()[0];
    expect(url).toBe("https://api.test/community/posts/42");
    expect(init.method).toBe("DELETE");
    expect(init.headers.Authorization).toBe("Bearer tok");
    expect(mockShowToast).toHaveBeenCalledWith("게시글이 삭제됐어요.", "info");
    expect(mockRemovePost).toHaveBeenCalledWith(42);
    expect(mockNav.goBack).toHaveBeenCalledTimes(1);
  });

  test("500이면 실패 안내만, 목록·화면은 그대로", async () => {
    writeStatuses = [500];
    await mount();
    await act(async () => P().onDelete());
    expect(mockShowToast).toHaveBeenCalledWith("게시글 삭제에 실패했어요.", "error");
    expect(mockRemovePost).not.toHaveBeenCalled();
    expect(mockNav.goBack).not.toHaveBeenCalled();
  });

  test("401이면 토큰을 갱신해 새 토큰으로 한 번 더 보내고 성공 처리", async () => {
    writeStatuses = [401, 200];
    mockRefresh.mockImplementation(() => Promise.resolve("tok2"));
    await mount();
    await act(async () => P().onDelete());
    expect(writeCalls()).toHaveLength(2);
    expect(writeCalls()[1][1].headers.Authorization).toBe("Bearer tok2");
    expect(mockShowToast).toHaveBeenCalledWith("게시글이 삭제됐어요.", "info");
  });

  test("401인데 토큰 갱신도 못 하면 다시 보내지 않고 실패 안내", async () => {
    writeStatuses = [401];
    await mount();
    await act(async () => P().onDelete());
    expect(writeCalls()).toHaveLength(1);
    expect(mockShowToast).toHaveBeenCalledWith("게시글 삭제에 실패했어요.", "error");
  });

  test("네트워크가 끊기면 실패 안내", async () => {
    writeStatuses = [0];
    await mount();
    await act(async () => P().onDelete());
    expect(mockShowToast).toHaveBeenCalledWith("게시글 삭제에 실패했어요.", "error");
  });

  test("지우는 중 다시 눌러도 DELETE는 한 번만", async () => {
    await mount();
    await act(async () => {
      P().onDelete();
      P().onDelete();
    });
    expect(writeCalls()).toHaveLength(1);
  });

  test("실패한 뒤에는 다시 지울 수 있음", async () => {
    writeStatuses = [500, 200];
    await mount();
    await act(async () => P().onDelete());
    await act(async () => P().onDelete());
    expect(writeCalls()).toHaveLength(2);
    expect(mockRemovePost).toHaveBeenCalledWith(42);
  });
});

describe("댓글 삭제(onDeleteComment)", () => {
  test("200이면 해당 댓글만 목록에서 빼고 안내", async () => {
    await mount();
    await act(async () => P().onDeleteComment(7));
    expect(writeCalls()[0][0]).toBe("https://api.test/community/comments/7");
    expect(writeCalls()[0][1].method).toBe("DELETE");
    expect(P().comments.map((c: { id: number }) => c.id)).toEqual([8]);
    expect(mockShowToast).toHaveBeenCalledWith("댓글이 삭제됐어요.", "info");
  });

  test("500이면 댓글은 남기고 실패 안내", async () => {
    writeStatuses = [500];
    await mount();
    await act(async () => P().onDeleteComment(7));
    expect(P().comments).toHaveLength(2);
    expect(mockShowToast).toHaveBeenCalledWith("댓글 삭제에 실패했어요.", "error");
  });

  test("같은 댓글을 지우는 중 다시 누르면 한 번만 보내지만, 다른 댓글은 따로 보냄", async () => {
    await mount();
    await act(async () => {
      P().onDeleteComment(7);
      P().onDeleteComment(7);
      P().onDeleteComment(8);
    });
    expect(writeCalls().map(([u]) => u)).toEqual([
      "https://api.test/community/comments/7",
      "https://api.test/community/comments/8",
    ]);
  });
});

describe("신고(onReport)", () => {
  test("200이면 사유를 담아 POST하고 접수 안내", async () => {
    await mount();
    await act(async () => P().onReport("스팸"));
    const [url, init] = writeCalls()[0];
    expect(url).toBe("https://api.test/community/posts/42/report");
    expect(init.method).toBe("POST");
    expect(init.headers["Content-Type"]).toBe("application/json");
    expect(JSON.parse(init.body)).toEqual({ reporter_id: 1, reason: "스팸" });
    expect(mockShowToast).toHaveBeenCalledWith("신고가 접수됐어요.", "success");
  });

  test("409면 이미 신고한 글 안내", async () => {
    writeStatuses = [409];
    await mount();
    await act(async () => P().onReport("욕설"));
    expect(mockShowToast).toHaveBeenCalledWith("이미 신고한 글이에요.", "info");
  });

  test.each([500, 401])("%i이면 실패 안내", async (status) => {
    writeStatuses = [status];
    await mount();
    await act(async () => P().onReport("욕설"));
    expect(mockShowToast).toHaveBeenCalledWith("신고에 실패했어요.", "error");
  });

  test("네트워크가 끊기면 실패 안내", async () => {
    writeStatuses = [0];
    await mount();
    await act(async () => P().onReport("욕설"));
    expect(mockShowToast).toHaveBeenCalledWith("신고에 실패했어요.", "error");
  });

  test("로그아웃이면 보내지 않고 로그인 안내", async () => {
    mockUser = null;
    await mount();
    await act(async () => P().onReport("욕설"));
    expect(writeCalls()).toHaveLength(0);
    expect(mockShowToast).toHaveBeenCalledWith("로그인이 필요해요.", "error");
  });
});

describe("댓글 등록(onSubmitComment)", () => {
  test("입력 후 등록하면 POST, 성공 안내·입력칸 비움·내 닉네임으로 목록 끝에 붙임", async () => {
    await mount();
    act(() => P().onInputChange("  새 댓글  "));
    expect(P().input).toBe("  새 댓글  ");
    await act(async () => P().onSubmitComment());
    const [url, init] = writeCalls()[0];
    expect(url).toBe("https://api.test/community/comments");
    expect(JSON.parse(init.body)).toEqual({ post_id: 42, user_id: 1, content: "새 댓글" });
    expect(mockShowToast).toHaveBeenCalledWith("댓글이 등록됐어요.", "success");
    expect(P().input).toBe("");
    const last = P().comments[P().comments.length - 1];
    expect(last).toMatchObject({ id: 99, nickname: "나" });
  });

  test("500이면 오류 창, 입력한 글은 남김", async () => {
    writeStatuses = [500];
    await mount();
    act(() => P().onInputChange("남길 글"));
    await act(async () => P().onSubmitComment());
    expect(Alert.alert).toHaveBeenCalledWith("오류", "댓글 작성에 실패했어요.");
    expect(P().input).toBe("남길 글");
    expect(P().submittingComment).toBe(false);
  });

  test("공백뿐이면 보내지 않음", async () => {
    await mount();
    act(() => P().onInputChange("   "));
    await act(async () => P().onSubmitComment());
    expect(writeCalls()).toHaveLength(0);
  });
});
