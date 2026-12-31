import type { Trip, Schedule } from "@/contexts/TripContext";
import { localDay, type TripPhase } from "@/domain/tripPhase";

import type { TripCity } from "@/constants/cities";
import type { Place } from "@/screens/search/hooks/usePlaces";
import type { Post } from "@/contexts/CommunityContext";

export type HomeProps = {
  nickname: string;
  city: string; // TripCity 키(여행 없으면 Tokyo)
  activeTrip: Trip | null;
  tripPhase: TripPhase | null;
  todaySchedules: Schedule[];
  // 정보 구조 A(여행 중심): 여행 전체에 일정이 몇 곳·며칠 중 며칠 채웠는지(준비 진행도)
  plannedCount: number;
  filledDays: number;
  dayDate: string | null; // todaySchedules가 어느 날 것인지(지난 곳·다음 곳 구분)
  // 저장해 둔 여행을 아직 못 읽었음 — 이때 "여행 없음" 화면을 그리면 앱을 켤 때 도시 카드가 잠깐 떴다 바뀜(2026-11-26)
  tripLoading: boolean;
  // 여행 목록·상세를 못 받았음(저장본도 없을 때) — 이때 "아직 만든 여행이 없어요"를 그리면 여행이 사라진 것처럼 보임
  tripLoadFailed: boolean;
  onRetryTrip: () => void;
  temperature: number | null;
  weatherCode: number | null;
  weatherFailed?: boolean;
  exchangeRateFailed?: boolean;
  exchangeRate: number | null;
  exchangeRateDiff: number | null;
  onPressMyTrip: () => void;
  onPressSearch: () => void; // 상단 오른쪽 아이콘 → 둘러보기
  onPressReview: () => void; // 여행이 끝났을 때 강조 카드 → 지난 여행(장소별 후기 쓰기)
  onPressCity: (city: TripCity) => void;
  onPressWeather: () => void;
  onPressExchange: () => void;
  onPressTranslation: () => void;
  onPressTravelAlert: () => void;
  onPressEmergency: () => void; // 여행 중 작은 칸 → 긴급 연락처(오늘 스택 안)
  onPressTaviTalk: () => void;
  onPressTaviTalkPost: (postId: number) => void;
  // 유튜버 PICK 가로 줄(youtuber_places) — 읽는 중·0개면 줄을 숨김
  youtuberPicks: Place[];
  youtuberPicksLoading: boolean;
  onPressPlace: (place: Place) => void; // 장소 상세(둘러보기 스택의 DetailScreen) — 가볼 곳·유튜버 PICK 같이 씀
  // 가볼 곳(useTaviPick) — 예전엔 view가 훅을 직접 불러 container/view 규칙을 어기고 memo도 못 했음(code-review '오늘·내 정보' 1번).
  // 이제 container가 displayablePlaces로 걸러(일본어·유튜버 빼고 사진 먼저 16곳) 넘김
  placeTiles: Place[];
  onPressMorePlaces: () => void; // 가볼 곳 제목 → 둘러보기
  // 여행자들의 사진 — 니루톡 최신 글 중 사진 있는 것(container가 useLatestTalk로 받아 거름)
  talkPhotos: Post[];
};

export function fmtTripRange(trip: Trip) {
  // new Date("2026-12-10")은 UTC 자정이라 UTC 서쪽 시간대에선 전날 날짜·요일로 보였음 → 기기 시간대 날짜로(56회차)
  const f = (s: string) => {
    const d = localDay(s);
    const w = ["일", "월", "화", "수", "목", "금", "토"][d.getDay()];
    return `${d.getMonth() + 1}.${d.getDate()}(${w})`;
  };
  // 당일치기는 "12.17(목) – 12.17(목)"처럼 두 번 나왔음(38회차 CI ci_t3c_home_trip) → 한 번만
  const a = f(trip.start_date);
  const b = trip.end_date ? f(trip.end_date) : a;
  return a === b ? a : `${a} – ${b}`;
}

export function daysUntil(dateStr: string) {
  // 서머타임 있는 시간대의 23·25시간 하루도 하루로 — ceil 대신 round
  return Math.round((localDay(dateStr).getTime() - new Date().setHours(0, 0, 0, 0)) / 86400000);
}

// 시간이 없는 일정(00:00 기본값 포함)은 시간 칸을 그리지 않음
export function scheduleTime(s: Schedule) {
  return s.time && !s.time.startsWith("00:00") ? s.time.slice(0, 5) : null;
}
