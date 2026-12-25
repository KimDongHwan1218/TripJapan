// 장소 리뷰 카드(ReviewCard) — 장소 상세·리뷰 쓰기에서 쓰는 한 장. master와 tests-screens-1~32 어디에도 이 부품을 직접 그린 테스트가 없었음
// (DetailView.more는 상세 view 안에서 수정·삭제·신고 버튼만 봄). 글쓴이 줄(사진·기본 아이콘·익명·날짜), 별 5개, 제목, 120자 넘는 본문
// 더보기/접기, 사진 칸, 내 리뷰 7일 수정 창(수정·삭제 → 7일 지나면 둘 다 숨김)·남 리뷰 신고, CATEGORY_LABEL.
// 테스트 33차(2026-12-25 오토파일럿). 공통 목은 __tests__/jest.setup.tsx
import React from "react";
import { render, screen, fireEvent } from "@testing-library/react-native";
import { ReviewCard, CATEGORY_LABEL } from "@/screens/search/components/ReviewCard";
import type { Review } from "@/screens/search/hooks/usePlaceDetail";

// 사진 칸은 ImageGrid 자체 테스트가 따로 있음 — 여기선 몇 장을 넘겼는지만
jest.mock("@/components/ui/ImageGrid", () => {
  const { Text } = jest.requireActual("react-native");
  return { __esModule: true, default: ({ images }: { images: string[] }) => <Text>{`grid:${images.length}`}</Text> };
});

const KANA = /[\u3040-\u30ff]/;
const NOW = new Date("2026-12-25T12:00:00+09:00").getTime();
const DAY = 86400000;
const review = (extra: Partial<Review> = {}): Review => ({
  id: 11,
  user_id: "u1",
  rating: 4,
  title: "국물이 진해요",
  content: "줄이 길었지만 기다릴 만했어요",
  image_urls: [],
  created_at: new Date(NOW - DAY).toISOString(),
  nickname: "라멘러버",
  profile_image: null,
  ...extra,
});
const stars = () => ({
  full: screen.queryAllByText("icon:star").length,
  empty: screen.queryAllByText("icon:star-outline").length,
});

beforeEach(() => {
  jest.spyOn(Date, "now").mockReturnValue(NOW);
});
afterEach(() => jest.restoreAllMocks());

describe("글쓴이 줄", () => {
  test("닉네임·날짜(한국어 날짜)를 그리고 사진이 없으면 사람 아이콘", () => {
    render(<ReviewCard review={review({ created_at: "2026-12-20T03:00:00Z" })} isMine={false} />);
    expect(screen.getByText("라멘러버")).toBeTruthy();
    expect(screen.getByText(/2026년 12월 20일/)).toBeTruthy();
    expect(screen.getByText("icon:person")).toBeTruthy();
    expect(screen.queryAllByText(KANA)).toHaveLength(0);
  });

  test("닉네임이 null이면 '익명'", () => {
    render(<ReviewCard review={review({ nickname: null })} isMine={false} />);
    expect(screen.getByText("익명")).toBeTruthy();
  });

  test("https 프로필 사진은 그림(사람 아이콘 없음)", () => {
    const { UNSAFE_getAllByType } = render(<ReviewCard review={review({ profile_image: "https://cdn.test/p.jpg" })} isMine={false} />);
    const { Image } = jest.requireActual("react-native");
    expect(UNSAFE_getAllByType(Image)[0].props.source).toEqual({ uri: "https://cdn.test/p.jpg" });
    expect(screen.queryByText("icon:person")).toBeNull();
  });

  test("서명 전 경로(u1/profile/a.jpg)·서버 기본 사진은 기본 아이콘", () => {
    const { rerender } = render(<ReviewCard review={review({ profile_image: "u1/profile/a.jpg" })} isMine={false} />);
    expect(screen.getByText("icon:person")).toBeTruthy();
    rerender(
      <ReviewCard
        review={review({ profile_image: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRbFQcO-4Xn3BmOajGASg21cqBAAQvPz7zYpw" })}
        isMine={false}
      />,
    );
    expect(screen.getByText("icon:person")).toBeTruthy();
  });

  test("못 읽는 날짜면 날짜 글자를 숨기고(영어 'Invalid Date' 없음) 내 리뷰여도 수정·삭제는 숨김", () => {
    render(<ReviewCard review={review({ created_at: "어제" })} isMine onEdit={jest.fn()} onDelete={jest.fn()} />);
    // 33차 의심점을 고침: 전엔 'Invalid Date'가 그대로 보였음. 수정 창은 날짜를 모르면 닫힌 것으로 봄(서버가 7일 규칙 최종 판단)
    expect(screen.queryByText(/Invalid/)).toBeNull();
    expect(screen.queryByText(/\d{4}년/)).toBeNull();
    expect(screen.getByText("라멘러버")).toBeTruthy();
    expect(screen.queryByText("수정")).toBeNull();
    expect(screen.queryByText("삭제")).toBeNull();
  });
});

describe("별점·제목·본문", () => {
  test("별점 4 → 채운 별 4개 + 빈 별 1개", () => {
    render(<ReviewCard review={review({ rating: 4 })} isMine={false} />);
    expect(stars()).toEqual({ full: 4, empty: 1 });
  });

  test("별점 0 → 빈 별 5개, 5 → 채운 별 5개", () => {
    const { rerender } = render(<ReviewCard review={review({ rating: 0 })} isMine={false} />);
    expect(stars()).toEqual({ full: 0, empty: 5 });
    rerender(<ReviewCard review={review({ rating: 5 })} isMine={false} />);
    expect(stars()).toEqual({ full: 5, empty: 0 });
  });

  test("소수 별점 3.5는 내림처럼 채운 별 3개(반 별 없음)", () => {
    render(<ReviewCard review={review({ rating: 3.5 })} isMine={false} />);
    expect(stars()).toEqual({ full: 3, empty: 2 });
  });

  test("제목이 있으면 그리고, null·빈 문자열이면 안 그림", () => {
    const { rerender } = render(<ReviewCard review={review()} isMine={false} />);
    expect(screen.getByText("국물이 진해요")).toBeTruthy();
    rerender(<ReviewCard review={review({ title: null })} isMine={false} />);
    expect(screen.queryByText("국물이 진해요")).toBeNull();
    rerender(<ReviewCard review={review({ title: "" })} isMine={false} />);
    expect(screen.getByText("줄이 길었지만 기다릴 만했어요")).toBeTruthy();
  });

  test("120자 이하 본문은 다 보이고 더보기 없음", () => {
    const text = "가".repeat(120);
    render(<ReviewCard review={review({ content: text })} isMine={false} />);
    expect(screen.getByText(text)).toBeTruthy();
    expect(screen.queryByText("더보기")).toBeNull();
  });

  test("121자 본문은 120자 + … 로 자르고 더보기 → 전체 + 접기 → 다시 자름", () => {
    const text = "나".repeat(120) + "다";
    render(<ReviewCard review={review({ content: text })} isMine={false} />);
    expect(screen.getByText("나".repeat(120) + "…")).toBeTruthy();
    fireEvent.press(screen.getByText("더보기"));
    expect(screen.getByText(text)).toBeTruthy();
    fireEvent.press(screen.getByText("접기"));
    expect(screen.getByText("나".repeat(120) + "…")).toBeTruthy();
    expect(screen.getByText("더보기")).toBeTruthy();
  });

  test("사진이 있을 때만 사진 칸(넘긴 장수 그대로)", () => {
    const { rerender } = render(<ReviewCard review={review()} isMine={false} />);
    expect(screen.queryByText(/^grid:/)).toBeNull();
    rerender(<ReviewCard review={review({ image_urls: ["https://a/1.jpg", "https://a/2.jpg", ""] })} isMine={false} />);
    expect(screen.getByText("grid:3")).toBeTruthy();
  });
});

describe("수정·삭제·신고", () => {
  test("남의 리뷰는 신고만 → onReport(리뷰 id)", () => {
    const onReport = jest.fn();
    render(<ReviewCard review={review()} isMine={false} onReport={onReport} onEdit={jest.fn()} onDelete={jest.fn()} />);
    expect(screen.queryByText("수정")).toBeNull();
    expect(screen.queryByText("삭제")).toBeNull();
    fireEvent.press(screen.getByText("신고"));
    expect(onReport).toHaveBeenCalledWith(11);
  });

  test("내 리뷰(1일 전)는 수정(리뷰 통째로)·삭제(id), 신고 없음", () => {
    const onEdit = jest.fn();
    const onDelete = jest.fn();
    const r = review();
    render(<ReviewCard review={r} isMine onEdit={onEdit} onDelete={onDelete} onReport={jest.fn()} />);
    expect(screen.queryByText("신고")).toBeNull();
    fireEvent.press(screen.getByText("수정"));
    expect(onEdit).toHaveBeenCalledWith(r);
    fireEvent.press(screen.getByText("삭제"));
    expect(onDelete).toHaveBeenCalledWith(11);
  });

  test("7일 경계: 7일 - 1분이면 수정 가능, 정확히 7일이면 수정·삭제 숨김(신고도 없음)", () => {
    const { rerender } = render(<ReviewCard review={review({ created_at: new Date(NOW - 7 * DAY + 60000).toISOString() })} isMine />);
    expect(screen.getByText("수정")).toBeTruthy();
    rerender(<ReviewCard review={review({ created_at: new Date(NOW - 7 * DAY).toISOString() })} isMine />);
    expect(screen.queryByText("수정")).toBeNull();
    expect(screen.queryByText("삭제")).toBeNull();
    expect(screen.queryByText("신고")).toBeNull();
  });

  test("폰 시계가 느려 작성 시각이 미래여도 내 리뷰는 수정 가능", () => {
    render(<ReviewCard review={review({ created_at: new Date(NOW + 3600000).toISOString() })} isMine />);
    expect(screen.getByText("수정")).toBeTruthy();
  });

  test("콜백을 안 줘도 눌러서 터지지 않음", () => {
    render(<ReviewCard review={review()} isMine={false} />);
    expect(() => fireEvent.press(screen.getByText("신고"))).not.toThrow();
  });
});

test("CATEGORY_LABEL: 편의시설 이름 + 장소 종류 이름(관광)", () => {
  expect(CATEGORY_LABEL.locker).toBe("코인락커");
  expect(CATEGORY_LABEL.charging).toBe("충전");
  expect(Object.values(CATEGORY_LABEL)).toContain("관광");
  expect(Object.values(CATEGORY_LABEL).join("")).not.toMatch(KANA);
});
