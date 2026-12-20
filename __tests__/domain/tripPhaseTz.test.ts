import { getTripPhase, isInTripReviewWindow, pickClosestUpcomingTrip } from "@/domain/tripPhase";
import type { Trip } from "@/contexts/TripContext";

// 기기 시간대가 UTC보다 서쪽(미국 등)이면 "2026-12-10"을 UTC 자정으로 읽어 현지 전날(12/9 16시)이 되고,
// 자정으로 맞추면 시작·끝이 하루씩 당겨져 마지막 날이 '다녀옴'으로 나왔음(56회차).
// jest 안에서는 시간대를 바꿀 수 없어서 `npm run test:tz`(TZ=America/Los_Angeles, CI unit 워크플로에서도 돎)로 돌려 확인한다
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

// 활성 여행 고르기 — TripContext 안에 있던 것을 도메인으로 뺌. 같은 UTC 읽기 때문에 UTC 서쪽에선
// 마지막 날의 여행을 '끝난 여행'으로 보고 다음 여행(또는 없음)을 골랐음
describe("pickClosestUpcomingTrip", () => {
  const t = (id: number, start: string, end: string) => ({ ...trip(start, end), id }) as Trip;

  it("마지막 날인 여행은 아직 활성", () => {
    const trips = [t(1, "2026-12-10", "2026-12-12"), t(2, "2027-01-05", "2027-01-07")];
    expect(pickClosestUpcomingTrip(trips, new Date(2026, 11, 12, 20, 0))?.id).toBe(1);
  });

  it("끝난 여행은 빼고 가장 먼저 시작하는 여행", () => {
    const trips = [t(3, "2027-02-01", "2027-02-03"), t(1, "2026-12-01", "2026-12-03"), t(2, "2027-01-05", "2027-01-07")];
    expect(pickClosestUpcomingTrip(trips, new Date(2026, 11, 12, 9, 0))?.id).toBe(2);
  });

  it("여행이 없거나 다 끝났으면 null", () => {
    expect(pickClosestUpcomingTrip([], new Date(2026, 11, 12))).toBeNull();
    expect(pickClosestUpcomingTrip([t(1, "2026-12-01", "2026-12-03")], new Date(2026, 11, 12))).toBeNull();
  });
});

// 리뷰 기간은 마지막 날 기기 자정부터 7일 — 일정 화면·여행후기 쓰기가 같은 기준(21차: 후기 쓰기만 UTC 자정으로 재서 어긋났음)
describe("isInTripReviewWindow", () => {
  const t = trip("2026-12-10", "2026-12-12");
  it("여행 중(마지막 날 저녁)엔 아직 아님", () => {
    expect(isInTripReviewWindow(t, new Date(2026, 11, 12, 23, 0))).toBe(false);
  });
  it("끝난 다음 날 아침부터 열림", () => {
    expect(isInTripReviewWindow(t, new Date(2026, 11, 13, 0, 30))).toBe(true);
  });
  it("마지막 날 자정 + 7일 직전까지 열려 있고 그 뒤 닫힘(시간대와 무관)", () => {
    expect(isInTripReviewWindow(t, new Date(2026, 11, 18, 23, 59))).toBe(true);
    expect(isInTripReviewWindow(t, new Date(2026, 11, 19, 0, 0))).toBe(false);
  });
});
