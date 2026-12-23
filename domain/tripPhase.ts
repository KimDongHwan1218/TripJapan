import type { Trip } from "@/contexts/TripContext";

export type TripPhaseStatus = "PRE" | "ONGOING" | "POST";

export type TripPhase = {
  status: TripPhaseStatus;
  // 여행 진행 중(ONGOING)일 때만 값이 있음 — 시작 전/종료 후에는 "며칠차"라는 개념이 없으므로 null
  dayNumber: number | null;
  totalDays: number;
};

// "YYYY-MM-DD"(뒤에 시간이 붙어 와도)를 기기 시간대의 그날 자정으로. new Date("2026-12-10")은 UTC 자정이라
// UTC보다 서쪽 시간대(미국 등)에선 현지 전날이 되어 여행이 하루 당겨졌음(56회차)
export function localDay(s: string): Date {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (!m) {
    const d = new Date(s);
    d.setHours(0, 0, 0, 0);
    return d;
  }
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

export function getTripPhase(trip: Trip, now = new Date()): TripPhase {
  // 날짜만 비교 — 셋 다 그날 자정으로. 예전엔 끝을 23:59:59.999로 잡고 round(차이)+1을 해서
  // 일수가 늘 하루 많았고(3일 여행 → 4), 인자로 받은 today를 직접 바꿔 호출한 쪽 Date가 변했음(2026-12-02 코드 리뷰)
  const start = localDay(trip.start_date);
  const end = localDay(trip.end_date);
  // 날짜가 비었거나 형식이 깨지면 Invalid Date — NaN과의 비교는 모두 false라 ONGOING으로 빠져
  // 홈에 "NaN일차"가 떴음. 날짜 없는 여행은 '시작 전'으로 보고 일수도 0으로(홈은 totalDays 0을 그대로 씀)
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return { status: "PRE", dayNumber: null, totalDays: 0 };
  }
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);

  const DAY = 1000 * 60 * 60 * 24;
  const totalDays = Math.round((end.getTime() - start.getTime()) / DAY) + 1;

  if (today < start) return { status: "PRE", dayNumber: null, totalDays };
  if (today > end) return { status: "POST", dayNumber: null, totalDays };

  const dayNumber = Math.round((today.getTime() - start.getTime()) / DAY) + 1;
  return { status: "ONGOING", dayNumber, totalDays };
}

// 홈·일정에 띄울 여행 — 아직 끝나지 않은 여행 중 가장 먼저 시작하는 것(마지막 날까지 포함).
// TripContext 안에서 new Date(end_date)(UTC 자정)로 비교해 UTC 서쪽 시간대에선 마지막 날의 여행이 빠졌음(56회차)
export function pickClosestUpcomingTrip(trips: Trip[], now = new Date()): Trip | null {
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const candidates = trips.filter((trip) => localDay(trip.end_date) >= today);
  if (candidates.length === 0) return null;
  return [...candidates].sort((a, b) => localDay(a.start_date).getTime() - localDay(b.start_date).getTime())[0];
}

// 끝난 여행의 방문 장소 리뷰를 받는 기간 — 마지막 날(기기 자정)부터 7일. 일정 화면은 localDay로, 여행후기 쓰기는
// new Date(end_date)(UTC 자정)로 따로 재서 한국에선 후기 쓰기만 9시간 더 열려 있고, UTC 서쪽(미국 등)에선 8시간 먼저 닫혀
// 일정 화면엔 리뷰 목록이 있는데 여행후기 쓰기엔 그 여행이 없었음(2026-12-20 버그 찾기 21차) → 두 화면이 이 함수 하나를 씀
export const TRIP_REVIEW_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;
export function isInTripReviewWindow(trip: Trip, now = new Date()): boolean {
  if (getTripPhase(trip, now).status !== "POST") return false;
  return now.getTime() - localDay(trip.end_date).getTime() < TRIP_REVIEW_WINDOW_MS;
}
