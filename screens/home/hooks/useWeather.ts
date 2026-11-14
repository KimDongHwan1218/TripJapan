import { useEffect, useState } from "react";
import { CITY_META, type TripCity } from "@/constants/cities";
import { fetchWeather } from "@/utils/weatherApi";

// 좌표를 따로 하드코딩하지 않고 constants/cities.ts(CITY_META)를 그대로 씀 —
// 예전엔 이 파일에 도시 좌표를 따로 들고 있어서 Beppu/Takayama/Otaru/Yufuin처럼
// TripCity엔 있는데 여기엔 빠진 도시가 생기고, 그런 도시로 여행 중이면 조용히
// 도쿄 날씨로 fallback 되는 버그가 있었음.
function resolveCoords(city: string) {
  const meta = CITY_META[city as TripCity];
  const center = meta?.center ?? CITY_META.Tokyo.center;
  return { lat: center.lat, lon: center.lng };
}

export function useWeather(city: string) {
  const [temperature, setTemperature] = useState<number | null>(null);
  const [weatherCode, setWeatherCode] = useState<number | null>(null);
  const [failed, setFailed] = useState(false); // 실패하면 "불러오는 중" 대신 실패를 보여줌

  useEffect(() => {
    let alive = true;
    const coords = resolveCoords(city);
    setFailed(false);
    fetchWeather({ lat: coords.lat, lon: coords.lon, current: "temperature_2m,weather_code" })
      .then((data) => {
        if (!alive) return;
        setTemperature(data.current.temperature_2m);
        setWeatherCode(data.current.weather_code);
      })
      .catch((err) => {
        console.warn("Weather fetch error:", err?.message ?? err);
        if (alive) setFailed(true);
      });
    return () => {
      alive = false;
    };
  }, [city]);

  return { temperature, weatherCode, failed };
}
