import type { TripCity } from "@/constants/cities";

// 달별 추천 도시. 실시간 인기 순위가 아니라 계절에 맞춰 편집한 목록이다. 홈 첫 화면에 쓰며,
// 누르면 그 도시로 여행 만들기가 열린다. 사진 아래 한 줄로 보여주므로 이름을 문구 안에 넣음.
type Pick = { city: TripCity; title: string };

const WINTER: Pick[] = [
  { city: "Sapporo", title: "눈 덮인 삿포로" },
  { city: "Otaru", title: "눈 내린 오타루 운하" },
  { city: "Beppu", title: "온천하기 좋은 벳푸" },
  { city: "Hakone", title: "후지산과 하코네 온천" },
];
const SPRING: Pick[] = [
  { city: "Kyoto", title: "벚꽃이 가득한 교토" },
  { city: "Tokyo", title: "벚꽃 산책하기 좋은 도쿄" },
  { city: "Osaka", title: "오사카성 벚꽃" },
  { city: "Nara", title: "봄 나들이 가기 좋은 나라" },
];
const EARLY_SUMMER: Pick[] = [
  { city: "Fukuoka", title: "가볍게 다녀오는 후쿠오카" },
  { city: "Takayama", title: "초록이 짙은 다카야마" },
  { city: "Hakone", title: "수국이 피는 하코네" },
  { city: "Kobe", title: "바다 전망의 고베" },
];
const SUMMER: Pick[] = [
  { city: "Sapporo", title: "시원한 여름의 삿포로" },
  { city: "Okinawa", title: "에메랄드빛 오키나와" },
  { city: "Otaru", title: "바닷바람 부는 오타루" },
  { city: "Takayama", title: "더위를 피하는 다카야마" },
];
const AUTUMN: Pick[] = [
  { city: "Okinawa", title: "한결 선선해진 오키나와" },
  { city: "Yufuin", title: "안개 낀 유후인" },
  { city: "Takayama", title: "산이 물드는 다카야마" },
  { city: "Fukuoka", title: "걷기 좋은 후쿠오카" },
];
const FOLIAGE: Pick[] = [
  { city: "Kyoto", title: "단풍이 절정인 교토" },
  { city: "Nara", title: "고즈넉한 가을의 나라" },
  { city: "Tokyo", title: "은행나무가 물든 도쿄" },
  { city: "Hakone", title: "단풍과 온천의 하코네" },
];

const BY_MONTH: Record<number, Pick[]> = {
  1: WINTER, 2: WINTER, 3: SPRING, 4: SPRING, 5: EARLY_SUMMER, 6: EARLY_SUMMER,
  7: SUMMER, 8: SUMMER, 9: AUTUMN, 10: AUTUMN, 11: FOLIAGE, 12: WINTER,
};

export const seasonalCities = (month: number): Pick[] => BY_MONTH[month] ?? WINTER;
