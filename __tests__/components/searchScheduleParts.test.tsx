// 둘러보기·일정 작은 부품 — 리뷰 카드(ReviewCard)·최근 본 곳(RecentPlaces)·시간 고르기 시트(TimeSheet).
// ReviewCard: 120자 넘는 글 접기/펼치기, 내 리뷰는 7일 안에만 수정·삭제, 남의 리뷰는 신고, 기본 프로필 사진은 회색 원.
// RecentPlaces: 본 곳이 없으면 구역 자체를 안 그림(빈 구역 금지), 누르면 그 장소, 지우기.
// TimeSheet: 값이 없으면 10:00, '시간 없음'은 null, 열 때마다 바깥 값으로 되돌림. 2026-12-24 오토파일럿(tests-screens-20)
import React from "react";
import { render, screen, fireEvent } from "@testing-library/react-native";
import type { Review } from "@/screens/search/hooks/usePlaceDetail";

const mockRecent: { recent: unknown[]; clear: jest.Mock } = { recent: [], clear: jest.fn() };
jest.mock("@/hooks/useRecentPlaces", () => ({ useRecentPlaces: () => mockRecent }));

import { ReviewCard, CATEGORY_LABEL } from "@/screens/search/components/ReviewCard";
import RecentPlaces from "@/screens/search/components/RecentPlaces";
import TimeSheet from "@/screens/schedules/components/TimeSheet";

const DAY = 24 * 60 * 60 * 1000;
const review = (over: Partial<Review> = {}): Review => ({
  id: 11,
  user_id: "u1",
  rating: 4,
  title: null,
  content: "좋았어요",
  image_urls: [],
  created_at: new Date(Date.now() - DAY).toISOString(),
  nickname: "여행자",
  profile_image: null,
  ...over,
});

describe("ReviewCard", () => {
  it("별점 개수만큼 채운 별, 닉네임이 없으면 '익명'", () => {
    render(<ReviewCard review={review({ rating: 3, nickname: null })} isMine={false} />);
    expect(screen.getAllByText("icon:star")).toHaveLength(3);
    expect(screen.getAllByText("icon:star-outline")).toHaveLength(2);
    expect(screen.getByText("익명")).toBeTruthy();
  });

  it("제목이 있으면 보이고, 없으면 그리지 않음", () => {
    const { rerender } = render(<ReviewCard review={review({ title: "최고" })} isMine={false} />);
    expect(screen.getByText("최고")).toBeTruthy();
    rerender(<ReviewCard review={review({ title: null })} isMine={false} />);
    expect(screen.queryByText("최고")).toBeNull();
  });

  it("120자 이하 글은 '더보기' 없이 그대로", () => {
    const content = "가".repeat(120);
    render(<ReviewCard review={review({ content })} isMine={false} />);
    expect(screen.getByText(content)).toBeTruthy();
    expect(screen.queryByText("더보기")).toBeNull();
  });

  it("긴 글은 120자 + …로 줄이고 더보기/접기로 오감", () => {
    const content = "가".repeat(130);
    render(<ReviewCard review={review({ content })} isMine={false} />);
    expect(screen.getByText(`${"가".repeat(120)}…`)).toBeTruthy();
    fireEvent.press(screen.getByText("더보기"));
    expect(screen.getByText(content)).toBeTruthy();
    fireEvent.press(screen.getByText("접기"));
    expect(screen.getByText(`${"가".repeat(120)}…`)).toBeTruthy();
  });

  it("남의 리뷰는 신고만 보이고 누르면 리뷰 id", () => {
    const onReport = jest.fn();
    render(<ReviewCard review={review()} isMine={false} onReport={onReport} />);
    expect(screen.queryByText("수정")).toBeNull();
    fireEvent.press(screen.getByText("신고"));
    expect(onReport).toHaveBeenCalledWith(11);
  });

  it("7일 안의 내 리뷰는 수정(리뷰 전체)·삭제(id)", () => {
    const onEdit = jest.fn();
    const onDelete = jest.fn();
    const r = review();
    render(<ReviewCard review={r} isMine onEdit={onEdit} onDelete={onDelete} />);
    expect(screen.queryByText("신고")).toBeNull();
    fireEvent.press(screen.getByText("수정"));
    fireEvent.press(screen.getByText("삭제"));
    expect(onEdit).toHaveBeenCalledWith(r);
    expect(onDelete).toHaveBeenCalledWith(11);
  });

  it("7일 지난 내 리뷰는 수정·삭제·신고 모두 없음", () => {
    render(<ReviewCard review={review({ created_at: new Date(Date.now() - 8 * DAY).toISOString() })} isMine />);
    expect(screen.queryByText("수정")).toBeNull();
    expect(screen.queryByText("삭제")).toBeNull();
    expect(screen.queryByText("신고")).toBeNull();
  });

  it("기본 프로필 사진·경로(서명 전)는 회색 사람 그림, 진짜 주소는 사진", () => {
    const { rerender, UNSAFE_queryAllByType } = render(<ReviewCard review={review({ profile_image: "u1/profile/a.jpg" })} isMine={false} />);
    const { Image } = jest.requireActual("react-native");
    expect(screen.getByText("icon:person")).toBeTruthy();
    expect(UNSAFE_queryAllByType(Image)).toHaveLength(0);
    rerender(<ReviewCard review={review({ profile_image: "https://cdn.test/me.jpg" })} isMine={false} />);
    expect(screen.queryByText("icon:person")).toBeNull();
    expect(UNSAFE_queryAllByType(Image)[0].props.source).toEqual({ uri: "https://cdn.test/me.jpg" });
  });

  it("편의시설 종류 이름표에 코인락커·충전이 있음", () => {
    expect(CATEGORY_LABEL.locker).toBe("코인락커");
    expect(CATEGORY_LABEL.charging).toBe("충전");
  });
});

describe("RecentPlaces", () => {
  beforeEach(() => {
    mockRecent.recent = [];
    mockRecent.clear = jest.fn();
  });

  it("본 곳이 없으면 아무것도 그리지 않음", () => {
    render(<RecentPlaces onOpen={jest.fn()} />);
    expect(screen.queryByText("최근 본 곳")).toBeNull();
  });

  it("본 곳을 그리고, 누르면 그 장소로", () => {
    const a = { placeId: 1, name: "센소지", category: "sightseeing" };
    const b = { placeId: 1, source: "youtuber" as const, name: "이치란" };
    mockRecent.recent = [a, b];
    const onOpen = jest.fn();
    render(<RecentPlaces onOpen={onOpen} />);
    expect(screen.getByText("최근 본 곳")).toBeTruthy();
    fireEvent.press(screen.getByLabelText("이치란 다시 보기"));
    expect(onOpen).toHaveBeenCalledWith(b);
    fireEvent.press(screen.getByLabelText("센소지 다시 보기"));
    expect(onOpen).toHaveBeenLastCalledWith(a);
  });

  it("지우기를 누르면 clear", () => {
    mockRecent.recent = [{ placeId: 1, name: "센소지" }];
    render(<RecentPlaces onOpen={jest.fn()} />);
    fireEvent.press(screen.getByText("지우기"));
    expect(mockRecent.clear).toHaveBeenCalledTimes(1);
  });
});

describe("TimeSheet", () => {
  it("값이 없으면 10:00으로 시작해 저장하면 그 값", () => {
    const onSave = jest.fn();
    render(<TimeSheet visible title="시간" value={null} onClose={jest.fn()} onSave={onSave} />);
    fireEvent.press(screen.getByText("10:00 저장"));
    expect(onSave).toHaveBeenCalledWith("10:00");
  });

  it("'시간 없음'은 null로 저장", () => {
    const onSave = jest.fn();
    render(<TimeSheet visible title="시간" value="13:30" onClose={jest.fn()} onSave={onSave} />);
    expect(screen.getByText("13:30 저장")).toBeTruthy();
    fireEvent.press(screen.getByText("시간 없음"));
    expect(onSave).toHaveBeenCalledWith(null);
  });

  it("다시 열면 바깥 값으로 맞춤", () => {
    const props = { title: "시간", onClose: jest.fn(), onSave: jest.fn() };
    const { rerender } = render(<TimeSheet visible value="09:00" {...props} />);
    expect(screen.getByText("09:00 저장")).toBeTruthy();
    rerender(<TimeSheet visible={false} value="18:20" {...props} />);
    rerender(<TimeSheet visible value="18:20" {...props} />);
    expect(screen.getByText("18:20 저장")).toBeTruthy();
  });

  it("휠의 시를 돌리면 저장 단추의 값이 바뀜(분은 그대로)", () => {
    const onSave = jest.fn();
    const { UNSAFE_getAllByType } = render(<TimeSheet visible title="시간" value="10:20" onClose={jest.fn()} onSave={onSave} />);
    const { FlatList } = jest.requireActual("react-native");
    const [hourList] = UNSAFE_getAllByType(FlatList);
    // 한 칸 44px — 15칸 내려 멈추면 15시
    fireEvent(hourList, "momentumScrollEnd", { nativeEvent: { contentOffset: { y: 44 * 15 } } });
    fireEvent.press(screen.getByText("15:20 저장"));
    expect(onSave).toHaveBeenCalledWith("15:20");
  });
});
