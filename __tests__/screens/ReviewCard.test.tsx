// 장소 리뷰 카드(screens/search/components/ReviewCard) — props만으로: 별점·닉네임(없으면 익명)·긴 글 더보기/접기,
// 내 리뷰는 7일 안만 수정·삭제, 남의 리뷰는 신고, 사진 칸. 2026-12-25 오토파일럿(tests-screens-58)
import React from "react";
import { render, screen, fireEvent } from "@testing-library/react-native";
import { ReviewCard, CATEGORY_LABEL } from "@/screens/search/components/ReviewCard";
import type { Review } from "@/screens/search/hooks/usePlaceDetail";

const review = (over: Partial<Review> = {}): Review => ({
  id: 9, user_id: "u1", rating: 4, title: null, content: "맛있어요",
  image_urls: [], created_at: new Date().toISOString(), nickname: "라멘러버", profile_image: null, ...over,
});

test("닉네임·별 4개 채움·내용", () => {
  render(<ReviewCard review={review({ title: "최고" })} isMine={false} />);
  expect(screen.getByText("라멘러버")).toBeTruthy();
  expect(screen.getByText("최고")).toBeTruthy();
  expect(screen.getByText("맛있어요")).toBeTruthy();
  expect(screen.getAllByText("icon:star")).toHaveLength(4);
  expect(screen.getAllByText("icon:star-outline")).toHaveLength(1);
});

test("닉네임이 없으면 익명, 기본 프로필 그림", () => {
  render(<ReviewCard review={review({ nickname: null })} isMine={false} />);
  expect(screen.getByText("익명")).toBeTruthy();
  expect(screen.getByText("icon:person")).toBeTruthy();
});

test("120자 넘는 글은 잘라서 더보기 → 접기", () => {
  const long = "가".repeat(130);
  render(<ReviewCard review={review({ content: long })} isMine={false} />);
  expect(screen.getByText(`${"가".repeat(120)}…`)).toBeTruthy();
  fireEvent.press(screen.getByText("더보기"));
  expect(screen.getByText(long)).toBeTruthy();
  expect(screen.getByText("접기")).toBeTruthy();
});

test("짧은 글엔 더보기 없음", () => {
  render(<ReviewCard review={review()} isMine={false} />);
  expect(screen.queryByText("더보기")).toBeNull();
});

test("남의 리뷰는 신고만 — 누르면 id", () => {
  const onReport = jest.fn();
  render(<ReviewCard review={review()} isMine={false} onReport={onReport} />);
  expect(screen.queryByText("수정")).toBeNull();
  fireEvent.press(screen.getByText("신고"));
  expect(onReport).toHaveBeenCalledWith(9);
});

test("내 리뷰(7일 안)는 수정·삭제", () => {
  const onEdit = jest.fn();
  const onDelete = jest.fn();
  const r = review();
  render(<ReviewCard review={r} isMine onEdit={onEdit} onDelete={onDelete} />);
  expect(screen.queryByText("신고")).toBeNull();
  fireEvent.press(screen.getByText("수정"));
  fireEvent.press(screen.getByText("삭제"));
  expect(onEdit).toHaveBeenCalledWith(r);
  expect(onDelete).toHaveBeenCalledWith(9);
});

test("내 리뷰라도 7일 지나면 수정·삭제·신고 모두 없음", () => {
  const old = new Date(Date.now() - 8 * 24 * 60 * 60 * 1000).toISOString();
  render(<ReviewCard review={review({ created_at: old })} isMine />);
  expect(screen.queryByText("수정")).toBeNull();
  expect(screen.queryByText("삭제")).toBeNull();
  expect(screen.queryByText("신고")).toBeNull();
});

test("편의시설 라벨도 들어 있음", () => {
  expect(CATEGORY_LABEL.locker).toBe("코인락커");
  expect(CATEGORY_LABEL.charging).toBe("충전");
});
