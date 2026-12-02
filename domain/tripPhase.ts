import type { Trip } from "@/contexts/TripContext";

export type TripPhaseStatus = "PRE" | "ONGOING" | "POST";

export type TripPhase = {
  status: TripPhaseStatus;
  // 여행 진행 중(ONGOING)일 때만 값이 있음 — 시작 전/종료 후에는 "며칠차"라는 개념이 없으므로 null
  dayNumber: number | null;
  totalDays: number;
};

export function getTripPhase(trip: Trip, now = new Date()): TripPhase {
  // 날짜만 비교 — 셋 다 그날 자정으로. 예전엔 끝을 23:59:59.999로 잡고 round(차이)+1을 해서
  // 일수가 늘 하루 많았고(3일 여행 → 4), 인자로 받은 today를 직접 바꿔 호출한 쪽 Date가 변했음(2026-12-02 코드 리뷰)
  const start = new Date(trip.start_date);
  const end = new Date(trip.end_date);
  const today = new Date(now);
  [start, end, today].forEach((d) => d.setHours(0, 0, 0, 0));

  const DAY = 1000 * 60 * 60 * 24;
  const totalDays = Math.round((end.getTime() - start.getTime()) / DAY) + 1;

  if (today < start) return { status: "PRE", dayNumber: null, totalDays };
  if (today > end) return { status: "POST", dayNumber: null, totalDays };

  const dayNumber = Math.round((today.getTime() - start.getTime()) / DAY) + 1;
  return { status: "ONGOING", dayNumber, totalDays };
}
