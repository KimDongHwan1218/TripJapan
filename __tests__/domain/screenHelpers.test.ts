// 화면 폴더에 있는 순수 계산(타비톡 게시판 이름·인기글, 홈 여행 날짜 표시)
import { getCategoryLabel, registerEventBoards, selectHotPosts, selectLatestPosts, selectBoardPosts } from "@/screens/community/utils/postSelectors";
import { fmtTripRange, daysUntil, scheduleTime } from "@/screens/home/homeShared";
import type { Post } from "@/contexts/CommunityContext";
import type { Trip, Schedule } from "@/contexts/TripContext";

const post = (id: number, p: Partial<Post>) => ({ id, likesCount: 0, commentsCount: 0, views: 0, created_at: "2026-12-01T00:00:00Z", ...p }) as Post;

describe("타비톡 게시판 이름", () => {
  it("영문 key가 그대로 보이지 않음", () => {
    expect(getCategoryLabel("free")).toBe("자유게시판");
    expect(getCategoryLabel("shopping")).toBe("쇼핑 성지");
    expect(getCategoryLabel(null)).toBe("");
  });
  it("이벤트 게시판: 받아 온 이름, 모르면 '이벤트'", () => {
    expect(getCategoryLabel("event_photo")).toBe("이벤트");
    registerEventBoards([{ key: "event_photo", title: "사진 자랑" }]);
    expect(getCategoryLabel("event_photo")).toBe("사진 자랑");
  });
});

describe("인기글·최신글", () => {
  const list = [
    post(1, { likesCount: 1, views: 5 }),
    post(2, { likesCount: 5 }),
    post(3, { commentsCount: 3, created_at: "2026-12-02T00:00:00Z" }),
  ];
  it("좋아요×2 + 댓글 + 조회×0.1 순", () => {
    expect(selectHotPosts(list).map((p) => p.id)).toEqual([2, 3, 1]);
  });
  it("원본 배열을 바꾸지 않음", () => {
    selectHotPosts(list);
    expect(list.map((p) => p.id)).toEqual([1, 2, 3]);
  });
  it("최신순·개수 제한·게시판 거르기", () => {
    expect(selectLatestPosts(list, 1).map((p) => p.id)).toEqual([3]);
    expect(selectBoardPosts([post(1, { category: "free" }), post(2, { category: "food" })], "food").map((p) => p.id)).toEqual([2]);
  });
});

describe("홈 여행 날짜", () => {
  it("요일 포함 범위", () => {
    expect(fmtTripRange({ start_date: "2026-12-10", end_date: "2026-12-12" } as Trip)).toBe("12.10(목) – 12.12(토)");
  });
  it("D-day: 오늘 0, 내일 1, 어제 -1", () => {
    const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const day = (n: number) => {
      const d = new Date();
      d.setDate(d.getDate() + n);
      return ymd(d);
    };
    expect(daysUntil(day(0))).toBe(0);
    expect(daysUntil(day(1))).toBe(1);
    expect(daysUntil(day(-1))).toBe(-1);
  });
  it("시간 없는 일정(00:00)은 시간 칸을 그리지 않음", () => {
    expect(scheduleTime({ time: "00:00:00" } as Schedule)).toBeNull();
    expect(scheduleTime({ time: "09:30:00" } as Schedule)).toBe("09:30");
  });
});
