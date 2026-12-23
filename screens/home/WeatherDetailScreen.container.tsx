import React, { useEffect, useMemo, useState } from "react";
import { CITY_META } from "@/constants/cities";
import { fetchWeather } from "@/utils/weatherApi";
import { useTrip } from "@/contexts/TripContext";
import { DayWeather, roundTemp, summarizeTripWeather } from "@/domain/weather";
import WeatherDetailView, { type NowWeather } from "./WeatherDetailScreen.view";

// 날씨 상세 — 데이터는 여기, 배치는 view(와이어프레임 ⑨ 「날씨 상세 L2 · 여행 날짜 축」, 2026-12-17).
// 이전(2026-12-03 ia-audit): 요약 문장 "여행 N일 중 비 소식 N일" → 내 여행 날짜 → 앞으로 7일 → 다른 도시.
// 여행 날짜와 앞으로 7일이 같은 날짜 줄을 두 번 보여 줬고, 지금 기온이 없었음 → 날짜 축 한 목록 + 지금 기온 + 다른 도시.
// 날씨 판정은 domain/weather 하나만 씀.

// CITY_META가 단일 출처(예전 자체 좌표표 9개 → 없는 도시로 여행 중이면 도쿄로 떨어지던 버그)
const CITY_COORDS: Record<string, { lat: number; lon: number }> = Object.fromEntries(
  Object.values(CITY_META).map((c) => [c.label.ko, { lat: c.center.lat, lon: c.center.lng }])
);
const CHIP_CITIES = Object.values(CITY_META).map((c) => c.label.ko);
const FORECAST_DAYS = 14; // 서버 /weather 상한
const NO_TRIP_DAYS = 7; // 여행 날짜가 없을 때 보여 줄 날 수(예전 "앞으로 7일"과 같은 양)

type Props = { route?: { params?: { city?: string } } };

export default function WeatherDetailContainer({ route }: Props) {
  const { activeTrip } = useTrip();
  const tripCity = activeTrip ? CITY_META[activeTrip.city]?.label.ko : undefined;
  const initialCity = route?.params?.city ?? tripCity ?? "도쿄";
  const [selectedCity, setSelectedCity] = useState(CITY_COORDS[initialCity] ? initialCity : "도쿄");
  const [days, setDays] = useState<DayWeather[]>([]);
  const [now, setNow] = useState<NowWeather | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  // 실패하면 다시 열어야만 했음 → 눌러서 다시 시도(master 881dc2e 날씨 실패 무한 로딩 고침을 옮김)
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const c = CITY_COORDS[selectedCity] ?? CITY_COORDS["도쿄"];
    let alive = true;
    setLoading(true);
    setFailed(false);
    // 비 확률(precipitation_probability_max)은 서버가 안 넘기면 빠져서 옴 → 그땐 강수 칸을 비움.
    // 지금 기온(current)은 서버 /weather 허용 목록에 있는 temperature_2m·weather_code만 요청.
    fetchWeather({
      lat: c.lat,
      lon: c.lon,
      current: "temperature_2m,weather_code",
      daily: "temperature_2m_max,temperature_2m_min,weather_code,precipitation_probability_max",
      forecastDays: FORECAST_DAYS,
    })
      .then((data) => {
        if (!alive) return;
        const d = data.daily;
        setDays(
          d.time.map((t: string, i: number) => ({
            date: t,
            maxTemp: roundTemp(d.temperature_2m_max?.[i]),
            minTemp: roundTemp(d.temperature_2m_min?.[i]),
            code: d.weather_code[i],
            rainProb: d.precipitation_probability_max?.[i] ?? null,
          }))
        );
        const cur = data.current;
        setNow(typeof cur?.temperature_2m === "number" ? { temp: Math.round(cur.temperature_2m), code: cur.weather_code ?? null } : null);
      })
      .catch(() => alive && (setDays([]), setNow(null), setFailed(true)))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [selectedCity, attempt]);

  const todayStr = days[0]?.date ?? "";
  // 여행 도시를 보고 있을 때만 여행 기간 축으로(끝난 여행은 제외)
  const trip = activeTrip && tripCity === selectedCity && activeTrip.end_date.slice(0, 10) >= todayStr ? activeTrip : null;
  const sum = useMemo(() => (trip && days.length ? summarizeTripWeather(days, trip.start_date, trip.end_date) : null), [trip, days]);
  const onTrip = !!(trip && sum && sum.inTrip.length > 0);
  const rows = onTrip && sum ? sum.inTrip : days.slice(0, NO_TRIP_DAYS);

  return (
    <WeatherDetailView
      city={selectedCity}
      loading={loading}
      failed={failed || days.length === 0}
      onRetry={() => setAttempt((n) => n + 1)}
      range={trip ? { start: trip.start_date.slice(0, 10), end: trip.end_date.slice(0, 10) } : null}
      onTrip={onTrip}
      missing={onTrip && sum ? sum.missing : 0}
      rows={rows}
      todayStr={todayStr}
      now={now}
      today={days[0] ?? null}
      cities={[...(tripCity ? [tripCity] : []), ...CHIP_CITIES.filter((c) => c !== tripCity)]}
      onSelectCity={setSelectedCity}
    />
  );
}
