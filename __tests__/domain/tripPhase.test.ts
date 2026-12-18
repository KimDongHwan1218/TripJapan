import { getTripPhase } from "@/domain/tripPhase";
import type { Trip } from "@/contexts/TripContext";

// 여행 단계(시작 전·여행 중·다녀옴)와 며칠차. 2026-12-02에 일수가 하루 많던 버그(3일 → 4)를 고친 뒤 다시 안 생기게.
const trip = (start: string, end: string) => ({ id: 1, city: "Tokyo", start_date: start, end_date: end }) as Trip;
const at = (s: string) => new Date(s);

describe("getTripPhase", () => {
  it("3일 여행은 totalDays 3", () => {
    expect(getTripPhase(trip("2026-12-10", "2026-12-12"), at("2026-12-01T12:00:00")).totalDays).toBe(3);
  });

  it("당일치기는 1일", () => {
    expect(getTripPhase(trip("2026-12-10", "2026-12-10"), at("2026-12-10T09:00:00"))).toEqual({
      status: "ONGOING",
      dayNumber: 1,
      totalDays: 1,
    });
  });

  it("시작 전날 밤 11시 59분은 아직 PRE", () => {
    expect(getTripPhase(trip("2026-12-10", "2026-12-12"), at("2026-12-09T23:59:00")).status).toBe("PRE");
  });

  it("시작일 새벽 0시 1분은 1일차", () => {
    const p = getTripPhase(trip("2026-12-10", "2026-12-12"), at("2026-12-10T00:01:00"));
    expect(p).toMatchObject({ status: "ONGOING", dayNumber: 1 });
  });

  it("마지막 날 밤에도 여행 중, 다음 날 0시부터 POST", () => {
    const t = trip("2026-12-10", "2026-12-12");
    expect(getTripPhase(t, at("2026-12-12T23:59:00"))).toMatchObject({ status: "ONGOING", dayNumber: 3 });
    expect(getTripPhase(t, at("2026-12-13T00:00:00"))).toMatchObject({ status: "POST", dayNumber: null });
  });

  it("월말을 넘어가는 여행도 며칠차가 맞음", () => {
    const p = getTripPhase(trip("2026-12-30", "2027-01-02"), at("2027-01-01T10:00:00"));
    expect(p).toEqual({ status: "ONGOING", dayNumber: 3, totalDays: 4 });
  });

  it("넘겨준 now를 바꾸지 않음", () => {
    const now = at("2026-12-11T15:30:00");
    const before = now.getTime();
    getTripPhase(trip("2026-12-10", "2026-12-12"), now);
    expect(now.getTime()).toBe(before);
  });

  it("날짜가 비면 NaN일차 대신 PRE, 일수 0", () => {
    expect(getTripPhase(trip("", ""), at("2026-12-11T10:00:00"))).toEqual({ status: "PRE", dayNumber: null, totalDays: 0 });
    expect(getTripPhase(trip("2026-12-10", ""), at("2026-12-11T10:00:00"))).toEqual({ status: "PRE", dayNumber: null, totalDays: 0 });
  });

  it("날짜 형식이 깨져도 NaN이 나오지 않음", () => {
    const p = getTripPhase(trip("not-a-date", "2026-12-12"), at("2026-12-11T10:00:00"));
    expect(p).toEqual({ status: "PRE", dayNumber: null, totalDays: 0 });
    expect(getTripPhase(trip(undefined as unknown as string, null as unknown as string)).dayNumber).toBeNull();
  });
});
