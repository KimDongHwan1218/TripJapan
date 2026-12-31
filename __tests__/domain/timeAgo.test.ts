import { timeAgo } from "@/domain/timeAgo";

// 니루톡 목록·글 상세 공용 'n분 전'(12-25 코드 리뷰 7번에서 두 벌을 하나로)
describe("timeAgo", () => {
  const now = Date.UTC(2026, 11, 24, 12, 0); // 2026-12-24 12:00 UTC
  const ago = (min: number) => new Date(now - min * 60000).toISOString().replace("Z", ""); // 서버처럼 시간대 없는 UTC

  test("방금·분·시간", () => {
    expect(timeAgo(ago(0), { now })).toBe("방금");
    expect(timeAgo(ago(5), { now })).toBe("5분 전");
    expect(timeAgo(ago(59), { now })).toBe("59분 전");
    expect(timeAgo(ago(60), { now })).toBe("1시간 전");
    expect(timeAgo(ago(60 * 23 + 59), { now })).toBe("23시간 전");
  });

  test("24~48시간: 목록은 '어제', 상세(yesterday: false)는 날짜", () => {
    expect(timeAgo(ago(60 * 30), { now })).toBe("어제");
    const d = new Date(now - 60 * 30 * 60000);
    const date = `${String(d.getFullYear()).slice(2)}.${String(d.getMonth() + 1).padStart(2, "0")}.${String(d.getDate()).padStart(2, "0")}`;
    expect(timeAgo(ago(60 * 30), { now, yesterday: false })).toBe(date);
  });

  test("48시간 넘으면 YY.MM.DD", () => {
    const d = new Date(now - 60 * 24 * 5 * 60000);
    const date = `${String(d.getFullYear()).slice(2)}.${String(d.getMonth() + 1).padStart(2, "0")}.${String(d.getDate()).padStart(2, "0")}`;
    expect(timeAgo(ago(60 * 24 * 5), { now })).toBe(date);
  });

  test("비었거나 못 읽는 날짜는 빈 글자", () => {
    expect(timeAgo(null)).toBe("");
    expect(timeAgo("")).toBe("");
    expect(timeAgo("어제")).toBe("");
  });
});
