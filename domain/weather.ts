// Open-Meteo weather_code → 표시용 정보(아이콘 이름·한글 설명).
// 이모지 버전이 QuickActions·WeatherDetailScreen에 따로 복제돼 있음 — 새 화면은 이걸 쓰고, 기존 것은 시안 정리 때 합칠 것.
// 구간은 기존 이모지 매핑과 같게 맞춤(0 맑음 / ≤3 구름 / ≤48 안개 / ≤67 비 / ≤77 눈 / 그 외 뇌우)
export type WeatherInfo = {
  icon: "sunny" | "partly-sunny" | "cloudy" | "rainy" | "snow" | "thunderstorm";
  label: string;
};

export function getWeatherInfo(code: number | null): WeatherInfo {
  if (code === null) return { icon: "partly-sunny", label: "" };
  if (code === 0) return { icon: "sunny", label: "맑음" };
  if (code <= 3) return { icon: "partly-sunny", label: "구름 조금" };
  if (code <= 48) return { icon: "cloudy", label: "안개" };
  if (code <= 67) return { icon: "rainy", label: "비" };
  if (code <= 77) return { icon: "snow", label: "눈" };
  return { icon: "thunderstorm", label: "뇌우" };
}

// 날씨 아이콘 색 — 해는 빨강, 비·눈은 파랑, 구름은 회색
export function weatherIconColor(icon: WeatherInfo["icon"]) {
  if (icon === "sunny" || icon === "partly-sunny") return "#E30003";
  if (icon === "rainy" || icon === "snow") return "#1A73E8";
  return "#6E7277";
}

// 이슬비(51)부터 비·눈·소나기·뇌우 — 우산이나 실내 일정이 필요한 날
export function isWetCode(code: number) {
  return code >= 51;
}

export type DayWeather = { date: string; maxTemp: number; minTemp: number; code: number; rainProb: number | null };

// 날씨 상세 1순위 "내 여행 기간 요약"(2026-12-03 정보 구조 ia-audit 날씨 상세).
// 예보(최대 14일) 안에 들어온 여행 날만 센다. 여행 일부가 예보 밖이면 missing으로 알려 줌.
// 여행 중이면 지난 날은 예보가 없으니 오늘(예보 첫날)부터 셈 — 안 그러면 지난 날을 "아직 예보가 없어요"로 셌음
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
    wetDays: inTrip.filter((d) => isWetCode(d.code) || (d.rainProb ?? 0) >= 60).length,
    min: Math.min(...inTrip.map((d) => d.minTemp)),
    max: Math.max(...inTrip.map((d) => d.maxTemp)),
    missing: totalDays - inTrip.length,
  };
}
