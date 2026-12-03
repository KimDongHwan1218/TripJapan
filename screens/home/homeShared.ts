import type { Trip, Schedule } from "@/contexts/TripContext";
import type { TripPhase } from "@/domain/tripPhase";

import type { TripCity } from "@/constants/cities";

export type HomeProps = {
  nickname: string;
  city: string; // TripCity 키(여행 없으면 Tokyo)
  activeTrip: Trip | null;
  tripPhase: TripPhase | null;
  todaySchedules: Schedule[];
  // 저장해 둔 여행을 아직 못 읽었음 — 이때 "여행 없음" 화면을 그리면 앱을 켤 때 도시 카드가 잠깐 떴다 바뀜(2026-11-26)
  tripLoading: boolean;
  temperature: number | null;
  weatherCode: number | null;
  weatherFailed?: boolean;
  exchangeRateFailed?: boolean;
  exchangeRate: number | null;
  exchangeRateDiff: number | null;
  onPressMyTrip: () => void;
  onPressCity: (city: TripCity) => void;
  onPressWeather: () => void;
  onPressExchange: () => void;
  onPressTranslation: () => void;
  onPressTravelAlert: () => void;
  onPressTaviTalk: () => void;
  // 정보 구조 C(도구 중심): 홈에서 바로 여는 여행 중 도구 둘
  onPressFacility: () => void;
  onPressEmergency: () => void;
  onPressTaviTalkPost: (postId: number) => void;
};

export function fmtTripRange(trip: Trip) {
  const f = (s: string) => {
    const d = new Date(s);
    const w = ["일", "월", "화", "수", "목", "금", "토"][d.getDay()];
    return `${d.getMonth() + 1}.${d.getDate()}(${w})`;
  };
  return `${f(trip.start_date)} – ${f(trip.end_date)}`;
}

export function daysUntil(dateStr: string) {
  return Math.ceil((new Date(dateStr).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 86400000);
}

// 시간이 없는 일정(00:00 기본값 포함)은 시간 칸을 그리지 않음
export function scheduleTime(s: Schedule) {
  return s.time && !s.time.startsWith("00:00") ? s.time.slice(0, 5) : null;
}
