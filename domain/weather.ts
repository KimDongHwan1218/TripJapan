import { colors } from "@/styles";

// Open-Meteo weather_code → 표시용 정보(아이콘 이름·짧은 이름·문장·이모지). 홈 위젯과 날씨 상세가 이것 하나만 씀.
// 예전엔 상세 화면이 자기 표를 따로 들고 있었고, 이 표엔 소나기(80~82)·눈 소나기(85~86) 구간이 없어
// 흔한 소나기가 홈에선 '뇌우', 상세에선 '소나기'로 달랐음(2026-12-02 코드 리뷰). 뇌우는 95~99만
export type WeatherInfo = {
  icon: "sunny" | "partly-sunny" | "cloudy" | "rainy" | "snow" | "thunderstorm";
  label: string; // 홈 위젯 짧은 이름
  sentence: string; // 상세 화면 문장
  emoji: string;
};

const NONE: WeatherInfo = { icon: "partly-sunny", label: "", sentence: "", emoji: "⛅" };

export function getWeatherInfo(code: number | null): WeatherInfo {
  if (code === null || code === undefined) return NONE;
  if (code === 0) return { icon: "sunny", label: "맑음", sentence: "맑아요!", emoji: "☀️" };
  if (code <= 3) return { icon: "partly-sunny", label: "구름 조금", sentence: "대체로 화창해요!", emoji: "⛅" };
  if (code <= 48) return { icon: "cloudy", label: "안개", sentence: "안개가 꼈어요.", emoji: "🌫️" };
  if (code <= 67) return { icon: "rainy", label: "비", sentence: "비가 오고 있어요.", emoji: "🌧️" };
  if (code <= 77) return { icon: "snow", label: "눈", sentence: "눈이 내리고 있어요.", emoji: "❄️" };
  if (code <= 82) return { icon: "rainy", label: "소나기", sentence: "소나기가 내려요.", emoji: "🌦️" };
  if (code <= 86) return { icon: "snow", label: "눈", sentence: "눈이 내리고 있어요.", emoji: "❄️" };
  return { icon: "thunderstorm", label: "뇌우", sentence: "천둥번개가 치고 있어요.", emoji: "⛈️" };
}

// 날씨 아이콘 색 — 해는 노랑, 비·눈은 파랑, 구름은 회색(토큰).
// 해를 빨강(primary)으로 칠했더니 날짜 줄마다 빨강이 깔려 "빨강은 주 행동·현재 위치만" 규칙(ux-diagnosis G절)을 깼음(43회차).
export function weatherIconColor(icon: WeatherInfo["icon"]) {
  if (icon === "sunny" || icon === "partly-sunny") return colors.warning;
  if (icon === "rainy" || icon === "snow") return colors.info;
  return colors.textTertiary;
}

// 이슬비(51)부터 비·눈·소나기·뇌우 — 우산이나 실내 일정이 필요한 날
export function isWetCode(code: number) {
  return code >= 51;
}

// 기온 null = 예보 모델이 그날 값을 안 줌(14일 끝쪽에 가끔). 예전엔 Math.round(null)=0이라 "0° / 0°"로 보였음 → null로 두고 화면은 '—'
export type DayWeather = { date: string; maxTemp: number | null; minTemp: number | null; code: number; rainProb: number | null };

// 'Math.round(null) = 0' 같은 지어낸 0을 막는 반올림. 숫자가 아니면 null
export const roundTemp = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? Math.round(v) : null);
// 화면 표기 — null이면 '—'
export const tempText = (v: number | null) => (v === null ? "—" : `${v}°`);

// 비 확률이 이 값 이상이면 '비 소식' — 요약 집계와 날짜 줄 강조가 같은 기준(예전 60/50 두 벌, 17회차)
export const WET_PROB = 60;
export const isWetDay = (d: { code: number; rainProb?: number | null }) => isWetCode(d.code) || (d.rainProb ?? 0) >= WET_PROB;

// 날씨 상세 1순위 "내 여행 기간 요약"(2026-12-03 정보 구조 ia-audit 날씨 상세).
// 예보(최대 14일) 안에 들어온 여행 날만 센다. 여행 일부가 예보 밖이면 missing으로 알려 줌.
// 여행 중이면 지난 날은 예보가 없으니 오늘(예보 첫날)부터 셈 — 안 그러면 지난 날을 "아직 예보가 없어요"로 셌음
// 기온이 빠진 날은 빼고 최저·최고(Math.min에 null을 넣으면 0으로 셈). 하나도 없으면 null
function minMax(days: DayWeather[]) {
  const mins = days.map((d) => d.minTemp).filter((v): v is number => v !== null);
  const maxs = days.map((d) => d.maxTemp).filter((v): v is number => v !== null);
  return { min: mins.length ? Math.min(...mins) : null, max: maxs.length ? Math.max(...maxs) : null };
}

export function summarizeTripWeather(days: DayWeather[], start: string, end: string) {
  const first = days[0]?.date ?? "";
  const s = start.slice(0, 10) > first ? start.slice(0, 10) : first;
  const e = end.slice(0, 10);
  const inTrip = days.filter((d) => d.date >= s && d.date <= e);
  const totalDays = Math.max(0, Math.round((Date.parse(e) - Date.parse(s)) / 86400000) + 1);
  if (inTrip.length === 0) return { inTrip, totalDays, wetDays: 0, min: null as number | null, max: null as number | null, missing: totalDays };
  return {
    inTrip,
    totalDays,
    wetDays: inTrip.filter(isWetDay).length,
    ...minMax(inTrip),
    missing: totalDays - inTrip.length,
  };
}
