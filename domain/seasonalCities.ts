import type { TripCity } from "@/constants/cities";

// 달별 추천 도시. 실시간 인기 순위가 아니라 계절에 맞춰 편집한 목록이다. 홈 첫 화면에 쓰며,
// 누르면 그 도시로 여행 만들기가 열린다.
type Pick = { city: TripCity; note: string };

const WINTER: Pick[] = [
  { city: "Sapporo", note: "눈 덮인 겨울 풍경" },
  { city: "Otaru", note: "눈 내린 운하 산책" },
  { city: "Beppu", note: "온천하기 좋은 계절" },
  { city: "Hakone", note: "후지산과 온천" },
];
const SPRING: Pick[] = [
  { city: "Kyoto", note: "벚꽃 명소가 가득" },
  { city: "Tokyo", note: "도심 속 벚꽃 산책" },
  { city: "Osaka", note: "오사카성 벚꽃" },
  { city: "Nara", note: "사슴과 봄 나들이" },
];
const EARLY_SUMMER: Pick[] = [
  { city: "Fukuoka", note: "가볍게 다녀오는 미식 여행" },
  { city: "Takayama", note: "초록이 짙은 산골 마을" },
  { city: "Hakone", note: "수국이 피는 계절" },
  { city: "Kobe", note: "바다 전망과 야경" },
];
const SUMMER: Pick[] = [
  { city: "Sapporo", note: "시원한 여름 여행" },
  { city: "Okinawa", note: "에메랄드빛 바다" },
  { city: "Otaru", note: "선선한 바닷바람" },
  { city: "Takayama", note: "더위를 피하는 고원" },
];
const AUTUMN: Pick[] = [
  { city: "Okinawa", note: "한결 선선해진 바다" },
  { city: "Yufuin", note: "안개 낀 온천 마을" },
  { city: "Takayama", note: "산이 물드는 시작" },
  { city: "Fukuoka", note: "걷기 좋은 날씨" },
];
const FOLIAGE: Pick[] = [
  { city: "Kyoto", note: "단풍이 절정인 달" },
  { city: "Nara", note: "고즈넉한 가을 사찰" },
  { city: "Tokyo", note: "노란 은행나무길" },
  { city: "Hakone", note: "단풍과 온천" },
];

const BY_MONTH: Record<number, Pick[]> = {
  1: WINTER, 2: WINTER, 3: SPRING, 4: SPRING, 5: EARLY_SUMMER, 6: EARLY_SUMMER,
  7: SUMMER, 8: SUMMER, 9: AUTUMN, 10: AUTUMN, 11: FOLIAGE, 12: WINTER,
};

export const seasonalCities = (month: number): Pick[] => BY_MONTH[month] ?? WINTER;
