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

// 날씨 아이콘 색 — 해는 빨강, 비·눈은 파랑, 구름은 회색(토큰)
export function weatherIconColor(icon: WeatherInfo["icon"]) {
  if (icon === "sunny" || icon === "partly-sunny") return colors.primary;
  if (icon === "rainy" || icon === "snow") return colors.info;
  return colors.textTertiary;
}
