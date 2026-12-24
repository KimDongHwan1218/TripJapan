// 니루톡 글 상세 view 더 보기 — 기존 PostDetailScreen.test는 받는 중·실패·제목/본문 4개뿐이라
// 글쓴이 줄(이 도시 n번·상대 시간), 여행후기 본문(해 넘김 날짜·장소 리뷰), 좋아요·댓글 수(목록 값 먼저),
// 댓글(내 댓글만 삭제·확인 창), 아래 댓글 입력(등록 켜짐 조건), 더보기(내 글 수정·삭제 / 남의 글 신고 사유)를 검증.
// 2026-12-24 오토파일럿 31차, 공통 목은 jest.setup.tsx
import React from "react";
import { Alert, Image } from "react-native";
import { render, screen, fireEvent } from "@testing-library/react-native";
import PostDetailView, { type PostType, type CommentType } from "@/screens/community/redesign/TaviTalkPostDetailView";

// SubTop의 뒤로 버튼이 useNavigation을 부름 — onBack을 주므로 쓰이지는 않음
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useNavigation: () => ({ goBack: jest.fn(), navigate: jest.fn() }),
}));

type AlertButton = { text?: string; style?: string; onPress?: () => void };

const NOW = Date.UTC(2026, 11, 24, 12, 0, 0);

const post: PostType = {
  id: 42,
  user_id: 2,
  title: "오사카 3박 후기",
  content: "도톤보리 최고",
  category: "food",
  nickname: "여행자",
  created_at: "2026-12-24T11:55:00",
};

const base = {
  post: post as PostType | null,
  images: [] as string[],
  comments: [] as CommentType[],
  likesCount: 3 as number | null,
  liked: false,
  commentsLoaded: true,
  loading: false,
  onRetry: jest.fn(),
  isMyPost: false,
  input: "",
  submittingComment: false,
  onInputChange: jest.fn(),
  onSubmitComment: jest.fn(),
  onToggleLike: jest.fn(),
  onGoBack: jest.fn(),
  onEdit: jest.fn(),
  onDelete: jest.fn(),
  onDeleteComment: jest.fn(),
  onReport: jest.fn(),
};

let alertSpy: jest.SpyInstance;
// 마지막으로 뜬 Alert의 버튼 중 text가 맞는 것을 누름
const pressAlert = (text: string, call = alertSpy.mock.calls.length - 1) => {
  const buttons = (alertSpy.mock.calls[call][2] ?? []) as AlertButton[];
  const b = buttons.find((x) => x.text === text);
  if (!b) throw new Error(`alert button ${text} 없음`);
  b.onPress?.();
};
const alertTexts = (call = alertSpy.mock.calls.length - 1) =>
  ((alertSpy.mock.calls[call][2] ?? []) as AlertButton[]).map((b) => b.text);

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Date, "now").mockReturnValue(NOW);
  alertSpy = jest.spyOn(Alert, "alert").mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

describe("머리(게시판·제목·글쓴이)", () => {
  test("게시판 짧은 이름(food → 맛집)과 제목", () => {
    render(<PostDetailView {...base} />);
    expect(screen.getByText("맛집")).toBeTruthy();
    expect(screen.getByText("오사카 3박 후기")).toBeTruthy();
  });

  test("category·title이 없으면 그 줄을 그리지 않음", () => {
    render(<PostDetailView {...base} post={{ id: 1, user_id: 2, content: "본문만" }} />);
    expect(screen.getByText("본문만")).toBeTruthy();
    expect(screen.queryByText("맛집")).toBeNull();
  });

  test.each([
    ["2026-12-24T11:59:30", "방금"],
    ["2026-12-24T11:55:00", "5분 전"],
    ["2026-12-24T09:00:00", "3시간 전"],
  ])("created_at %s → '%s'(시간대 없는 값은 UTC로 읽음)", (created_at, label) => {
    render(<PostDetailView {...base} post={{ ...post, created_at }} />);
    expect(screen.getByText(new RegExp(`여행자 · ${label}$`))).toBeTruthy();
  });

  test("하루가 넘으면 YY.MM.DD", () => {
    render(<PostDetailView {...base} post={{ ...post, created_at: "2026-12-20T03:00:00" }} />);
    expect(screen.getByText(/여행자 · 26\.12\.20$/)).toBeTruthy();
  });

  test("못 읽는 날짜면 NaN 대신 이름만", () => {
    render(<PostDetailView {...base} post={{ ...post, created_at: "not-a-date" }} />);
    expect(screen.getByText("여행자")).toBeTruthy();
    expect(screen.queryByText(/NaN/)).toBeNull();
  });

  test("author_badge가 있으면 '오사카 3번 다녀옴'을 시간 앞에", () => {
    render(<PostDetailView {...base} post={{ ...post, author_badge: { city: "Osaka", count: 3 } }} />);
    expect(screen.getByText("여행자 · 오사카 3번 다녀옴 · 5분 전")).toBeTruthy();
  });

  test("닉네임이 없으면 '익명', 프로필 접근성 이름도 익명", () => {
    render(<PostDetailView {...base} post={{ ...post, nickname: undefined }} />);
    expect(screen.getByLabelText("익명 프로필 보기")).toBeTruthy();
  });

  test("onOpenAuthor가 있으면 글쓴이 줄을 누르면 호출", () => {
    const onOpenAuthor = jest.fn();
    render(<PostDetailView {...base} onOpenAuthor={onOpenAuthor} />);
    fireEvent.press(screen.getByLabelText("여행자 프로필 보기"));
    expect(onOpenAuthor).toHaveBeenCalledTimes(1);
  });

  test("프로필 사진: https면 Image, http·더미 주소면 회색 원(Image 없음)", () => {
    const { rerender } = render(<PostDetailView {...base} post={{ ...post, profile_image_url: "https://cdn.test/a.jpg" }} />);
    expect(screen.UNSAFE_getAllByType(Image).some((i) => i.props.source?.uri === "https://cdn.test/a.jpg")).toBe(true);
    rerender(<PostDetailView {...base} post={{ ...post, profile_image_url: "http://cdn.test/a.jpg" }} />);
    expect(screen.UNSAFE_queryAllByType(Image)).toHaveLength(0);
    rerender(<PostDetailView {...base} post={{ ...post, profile_image_url: "https://dummy.image/u.jpg" }} />);
    expect(screen.UNSAFE_queryAllByType(Image)).toHaveLength(0);
  });

  test("프로필 사진을 못 불러오면(onError) 회색 원으로", () => {
    render(<PostDetailView {...base} post={{ ...post, profile_image_url: "https://cdn.test/a.jpg" }} />);
    const img = screen.UNSAFE_getAllByType(Image)[0];
    fireEvent(img, "error");
    expect(screen.UNSAFE_queryAllByType(Image)).toHaveLength(0);
  });

  test("뒤로 버튼 → onGoBack", () => {
    render(<PostDetailView {...base} />);
    fireEvent.press(screen.getByLabelText("뒤로"));
    expect(base.onGoBack).toHaveBeenCalledTimes(1);
  });
});

describe("본문", () => {
  test("사진이 있으면 사진 칸(크게 보기)을 그림, 없으면 없음", () => {
    const { rerender } = render(<PostDetailView {...base} />);
    expect(screen.queryByLabelText("사진 크게 보기")).toBeNull();
    rerender(<PostDetailView {...base} images={["https://cdn.test/p1.jpg"]} />);
    expect(screen.getByLabelText("사진 크게 보기")).toBeTruthy();
  });

  const trip = { id: 9, city: "Osaka", start_date: "2026-12-30", end_date: "2027-01-02" };
  const reviews = [
    { id: 1, place_id: 10, rating: 4.5, title: "또 갈래요", content: "줄이 길어요", image_urls: [], place_name: "이치란", place_thumbnail_url: null },
    { id: 2, place_id: 11, rating: 3, title: null, content: "그냥 그래요", image_urls: ["https://cdn.test/r.jpg"], place_name: "카페", place_thumbnail_url: null },
  ];

  test("여행후기 글은 본문 대신 도시 후기 제목과 날짜(해를 넘기면 끝 날짜에도 연도)", () => {
    render(<PostDetailView {...base} post={{ ...post, trip, place_reviews: [] }} />);
    expect(screen.getByText("오사카 여행 후기")).toBeTruthy();
    expect(screen.getByText("2026.12.30 ~ 2027.01.02")).toBeTruthy();
    expect(screen.queryByText("도톤보리 최고")).toBeNull();
  });

  test("같은 해 여행이면 끝 날짜는 월.일만", () => {
    render(<PostDetailView {...base} post={{ ...post, trip: { ...trip, start_date: "2026-03-01T00:00:00", end_date: "2026-03-04T00:00:00" } }} />);
    expect(screen.getByText("2026.03.01 ~ 03.04")).toBeTruthy();
  });

  test("장소 리뷰마다 장소 이름·별점·제목(있을 때)·내용·사진", () => {
    render(<PostDetailView {...base} post={{ ...post, trip, place_reviews: reviews }} />);
    expect(screen.getByText("이치란")).toBeTruthy();
    expect(screen.getByLabelText("별점 4.5점")).toBeTruthy();
    expect(screen.getByLabelText("별점 3.0점")).toBeTruthy();
    expect(screen.getByText("또 갈래요")).toBeTruthy();
    expect(screen.getByText("그냥 그래요")).toBeTruthy();
    // 사진은 두 번째 리뷰에만
    expect(screen.getAllByLabelText("사진 크게 보기")).toHaveLength(1);
  });

  test("여행후기 글은 post.images가 있어도 글 사진 칸을 그리지 않음", () => {
    render(<PostDetailView {...base} images={["https://cdn.test/p1.jpg"]} post={{ ...post, trip, place_reviews: [] }} />);
    expect(screen.queryByLabelText("사진 크게 보기")).toBeNull();
  });
});

describe("좋아요·댓글 수", () => {
  test("좋아요 안 누름: 빈 하트·'좋아요', 누르면 onToggleLike", () => {
    render(<PostDetailView {...base} />);
    expect(screen.getByText("icon:heart-outline")).toBeTruthy();
    fireEvent.press(screen.getByLabelText("좋아요"));
    expect(base.onToggleLike).toHaveBeenCalledTimes(1);
  });

  test("좋아요 누름: 찬 하트·'좋아요 취소'", () => {
    render(<PostDetailView {...base} liked likesCount={4} />);
    expect(screen.getByLabelText("좋아요 취소")).toBeTruthy();
    expect(screen.getByText("icon:heart")).toBeTruthy();
    expect(screen.getByText("4")).toBeTruthy();
  });

  test("likesCount가 null이면 0", () => {
    render(<PostDetailView {...base} likesCount={null} />);
    expect(screen.getByText("0")).toBeTruthy();
  });

  test("댓글을 아직 안 받았으면 목록에서 받은 commentsCount를 먼저 보여 줌", () => {
    const seeded = { ...post, commentsCount: 7 } as PostType;
    render(<PostDetailView {...base} post={seeded} commentsLoaded={false} />);
    expect(screen.getByText(" · 댓글 7")).toBeTruthy();
    expect(screen.getByText("댓글 7")).toBeTruthy();
  });

  test("댓글을 받은 뒤엔 실제 개수(목록 값 무시), 0개면 제목은 '댓글'만", () => {
    const seeded = { ...post, commentsCount: 7 } as PostType;
    render(<PostDetailView {...base} post={seeded} commentsLoaded />);
    expect(screen.getByText(" · 댓글 0")).toBeTruthy();
    expect(screen.getByText("댓글")).toBeTruthy();
    expect(screen.queryByText("댓글 7")).toBeNull();
  });
});

describe("댓글 목록", () => {
  const comments: CommentType[] = [
    { id: 100, post_id: 42, user_id: 1, content: "내 댓글", nickname: "나", created_at: "2026-12-24T11:58:00" },
    { id: 101, post_id: 42, user_id: 5, content: "남 댓글", nickname: null, created_at: "2026-12-24T10:00:00" },
  ];

  test("이름·상대 시간·내용, 닉네임 없으면 익명", () => {
    render(<PostDetailView {...base} comments={comments} currentUserId={1} />);
    expect(screen.getByText("내 댓글")).toBeTruthy();
    expect(screen.getByText("나 · 2분 전")).toBeTruthy();
    expect(screen.getByText("익명 · 2시간 전")).toBeTruthy();
    expect(screen.getByText("댓글 2")).toBeTruthy();
  });

  test("내 댓글에만 삭제 버튼", () => {
    render(<PostDetailView {...base} comments={comments} currentUserId={1} />);
    expect(screen.getAllByLabelText("댓글 삭제")).toHaveLength(1);
  });

  test("로그인 안 했으면(currentUserId 없음) 삭제 버튼 없음", () => {
    render(<PostDetailView {...base} comments={comments} />);
    expect(screen.queryByLabelText("댓글 삭제")).toBeNull();
  });

  test("삭제 → 확인 창 '삭제'를 눌러야 onDeleteComment(id), '취소'면 안 지움", () => {
    render(<PostDetailView {...base} comments={comments} currentUserId={1} />);
    fireEvent.press(screen.getByLabelText("댓글 삭제"));
    expect(alertSpy).toHaveBeenCalledWith("댓글 삭제", "정말 지울까요?", expect.any(Array));
    pressAlert("취소");
    expect(base.onDeleteComment).not.toHaveBeenCalled();
    pressAlert("삭제");
    expect(base.onDeleteComment).toHaveBeenCalledWith(100);
  });
});

describe("댓글 입력", () => {
  test("자리 표시 '댓글 달기', 입력하면 onInputChange", () => {
    render(<PostDetailView {...base} />);
    fireEvent.changeText(screen.getByPlaceholderText("댓글 달기"), "좋아요");
    expect(base.onInputChange).toHaveBeenCalledWith("좋아요");
  });

  test.each(["", "   "])("입력이 '%s'(빈칸)면 등록 버튼이 꺼짐", (input) => {
    render(<PostDetailView {...base} input={input} />);
    fireEvent.press(screen.getByLabelText("댓글 등록"));
    expect(base.onSubmitComment).not.toHaveBeenCalled();
  });

  test("글자가 있으면 등록 → onSubmitComment", () => {
    render(<PostDetailView {...base} input="안녕하세요" />);
    fireEvent.press(screen.getByLabelText("댓글 등록"));
    expect(base.onSubmitComment).toHaveBeenCalledTimes(1);
  });

  test("키보드 보내기(submitEditing)도 onSubmitComment", () => {
    render(<PostDetailView {...base} input="안녕" />);
    fireEvent(screen.getByPlaceholderText("댓글 달기"), "submitEditing");
    expect(base.onSubmitComment).toHaveBeenCalledTimes(1);
  });

  test("보내는 중이면 '등록' 글자 대신 도는 표시, 눌러도 안 보냄", () => {
    render(<PostDetailView {...base} input="안녕" submittingComment />);
    expect(screen.queryByText("등록")).toBeNull();
    fireEvent.press(screen.getByLabelText("댓글 등록"));
    expect(base.onSubmitComment).not.toHaveBeenCalled();
  });
});

describe("더보기(⋯)", () => {
  test("남의 글: 접근성 이름 '신고', 누르면 신고 사유 4개 + 취소", () => {
    render(<PostDetailView {...base} />);
    fireEvent.press(screen.getByLabelText("신고"));
    expect(alertSpy.mock.calls[0][0]).toBe("신고 사유를 선택해주세요");
    expect(alertTexts()).toEqual(["스팸", "욕설/혐오", "음란물", "기타", "취소"]);
  });

  test.each(["스팸", "욕설/혐오", "음란물", "기타"])("신고 사유 '%s' → onReport", (reason) => {
    render(<PostDetailView {...base} />);
    fireEvent.press(screen.getByLabelText("신고"));
    pressAlert(reason);
    expect(base.onReport).toHaveBeenCalledWith(reason);
  });

  test("내 글: 접근성 이름 '글 수정·삭제', 메뉴는 수정·삭제·취소(신고 없음)", () => {
    render(<PostDetailView {...base} isMyPost />);
    expect(screen.queryByLabelText("신고")).toBeNull();
    fireEvent.press(screen.getByLabelText("글 수정·삭제"));
    expect(alertTexts()).toEqual(["수정", "삭제", "취소"]);
    pressAlert("수정");
    expect(base.onEdit).toHaveBeenCalledTimes(1);
  });

  test("내 글 삭제는 확인 창을 한 번 더 — '삭제'를 눌러야 onDelete", () => {
    render(<PostDetailView {...base} isMyPost />);
    fireEvent.press(screen.getByLabelText("글 수정·삭제"));
    pressAlert("삭제");
    expect(base.onDelete).not.toHaveBeenCalled();
    expect(alertSpy.mock.calls[1][0]).toBe("게시글 삭제");
    pressAlert("삭제", 1);
    expect(base.onDelete).toHaveBeenCalledTimes(1);
  });

  test("내 여행후기 글은 고치는 화면이 없어 '수정'을 빼고 삭제·취소만", () => {
    const trip = { id: 9, city: "Osaka", start_date: "2026-12-01", end_date: "2026-12-03" };
    render(<PostDetailView {...base} isMyPost post={{ ...post, trip, place_reviews: [] }} />);
    fireEvent.press(screen.getByLabelText("글 수정·삭제"));
    expect(alertTexts()).toEqual(["삭제", "취소"]);
  });

  test("실패 화면(onRetry 없음)이면 '다시 시도' 버튼도 없음", () => {
    render(<PostDetailView {...base} post={null} onRetry={undefined} />);
    expect(screen.getByText("글을 불러오지 못했어요")).toBeTruthy();
    expect(screen.queryByText("다시 시도")).toBeNull();
    expect(screen.queryByLabelText("댓글 등록")).toBeNull();
  });
});
