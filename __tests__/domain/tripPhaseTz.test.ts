import { getTripPhase } from "@/domain/tripPhase";
import type { Trip } from "@/contexts/TripContext";

// 기기 시간대가 UTC보다 서쪽(미국 등)이면 "2026-12-10"을 UTC 자정으로 읽어 현지 전날(12/9 16시)이 되고,
// 자정으로 맞추면 시작·끝이 하루씩 당겨져 마지막 날이 '다녀옴'으로 나왔음(56회차).
// jest 안에서는 시간대를 바꿀 수 없어서 `TZ=America/Los_Angeles npx jest __tests__/domain`으로 돌려 확인한다
const trip = (start: string, end: string) => ({ id: 1, city: "Tokyo", start_date: start, end_date: end }) as Trip;

describe("getTripPhase — 기기 시간대가 UTC 서쪽", () => {
  it("시작 전날 저녁은 아직 PRE", () => {
    expect(getTripPhase(trip("2026-12-10", "2026-12-12"), new Date(2026, 11, 9, 20, 0)).status).toBe("PRE");
  });

  it("마지막 날 저녁에도 여행 중(3일차)", () => {
    expect(getTripPhase(trip("2026-12-10", "2026-12-12"), new Date(2026, 11, 12, 20, 0))).toEqual({
      status: "ONGOING",
      dayNumber: 3,
      totalDays: 3,
    });
  });

  it("해를 넘기는 여행(12.29~1.2) 1월 1일은 4일차", () => {
    expect(getTripPhase(trip("2026-12-29", "2027-01-02"), new Date(2027, 0, 1, 23, 0))).toEqual({
      status: "ONGOING",
      dayNumber: 4,
      totalDays: 5,
    });
  });
});
