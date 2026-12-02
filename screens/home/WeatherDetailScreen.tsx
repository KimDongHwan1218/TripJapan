import React, { useEffect, useState } from "react";
import { View, ScrollView, TouchableOpacity, StyleSheet, FlatList } from "react-native";
import Text from "@/components/ui/Text";
import Spinner from "@/components/ui/Spinner";
import Header from "@/components/Header/Header";
import { layout, colors, spacing, radius } from "@/styles";
import { CITY_META } from "@/constants/cities";
import { fetchWeather } from "@/utils/weatherApi";

// ── 도시 설정 ─────────────────────────────────────────────────

// CITY_META(constants/cities.ts)에서 도출 — 예전엔 이 파일이 자체 좌표 테이블(9개
// 도시)을 따로 들고 있어서 Beppu/Hakone/Yokohama/Takayama/Otaru/Yufuin처럼
// TripCity엔 있지만 여기 없는 도시로 여행 중이면 상단 헤드라인이 조용히 도쿄로
// fallback 되는 버그가 있었음. 이제 15개 도시 전부 자동으로 커버됨.
const CITY_COORDS: Record<string, { lat: number; lon: number; ko: string }> = Object.fromEntries(
  Object.values(CITY_META).map((c) => [c.label.ko, { lat: c.center.lat, lon: c.center.lng, ko: c.label.ko }])
);

// 칩은 TripCity 15개 전부(CITY_META 순서). 예전엔 8개 하드코딩이라 도쿄 칩이 없어서
// 다른 도시를 한 번 누르면 도쿄로 돌아갈 방법이 없었고, "그외" 칩은 onPress가 없는 빈 버튼이었음
const CHIP_CITIES = Object.values(CITY_META).map((c) => c.label.ko);

// ── 날씨 유틸 ─────────────────────────────────────────────────

function getWeatherEmoji(code: number): string {
  if (code === 0) return "☀️";
  if (code <= 3) return "⛅";
  if (code <= 48) return "🌫️";
  if (code <= 67) return "🌧️";
  if (code <= 77) return "❄️";
  if (code <= 82) return "🌦️";
  return "⛈️";
}

function getWeatherDesc(code: number): string {
  if (code === 0) return "맑아요!";
  if (code <= 3) return "대체로 화창해요!";
  if (code <= 48) return "안개가 꼈어요.";
  if (code <= 67) return "비가 오고 있어요.";
  if (code <= 77) return "눈이 내리고 있어요.";
  if (code <= 82) return "소나기가 내려요.";
  return "천둥번개가 치고 있어요.";
}

function formatMonthDay(dateStr: string): string {
  const d = new Date(dateStr);
  return `${d.getMonth() + 1}월 ${d.getDate()}일`;
}

// ── 타입 ──────────────────────────────────────────────────────

type DayForecast = {
  date: string;
  maxTemp: number;
  minTemp: number;
  code: number;
};

// ── 컴포넌트 ──────────────────────────────────────────────────

type Props = {
  route?: { params?: { city?: string } };
};

export default function WeatherDetailScreen({ route }: Props) {
  const initialCity = route?.params?.city ?? "도쿄";
  const [selectedCity, setSelectedCity] = useState(
    CITY_COORDS[initialCity] ? initialCity : "도쿄"
  );
  const [forecast, setForecast] = useState<DayForecast[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  // 예전: 실패하면 예보를 비우고 '로딩 || !today'라 스피너가 끝없이 돌았음, 칩을 빨리 바꾸면 늦게 온 이전 도시 응답이
  // 새 도시 이름 아래 보였음(2026-12-02 코드 리뷰) → 오류 문구·다시 시도, 지난 요청 응답은 버림
  useEffect(() => {
    let alive = true;
    const coords = CITY_COORDS[selectedCity] ?? CITY_COORDS["도쿄"];
    setLoading(true);
    setError(false);
    fetchWeather({ lat: coords.lat, lon: coords.lon, daily: "temperature_2m_max,temperature_2m_min,weather_code", forecastDays: 7 })
      .then((data) => {
        if (!alive) return;
        const days: DayForecast[] = data.daily.time.map((d: string, i: number) => ({
          date: d,
          maxTemp: Math.round(data.daily.temperature_2m_max[i]),
          minTemp: Math.round(data.daily.temperature_2m_min[i]),
          code: data.daily.weather_code[i],
        }));
        setForecast(days);
      })
      .catch(() => {
        if (!alive) return;
        setForecast([]);
        setError(true);
      })
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [selectedCity, attempt]);

  const today = forecast[0];

  return (
    <View style={layout.screen}>
      <Header backwardButton="simple" title="날씨" />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* Figma: 메인 텍스트 x=20 y=122(화면기준), 두줄 */}
        <View style={styles.mainBlock}>
          {error ? (
            <TouchableOpacity onPress={() => setAttempt((n) => n + 1)} activeOpacity={0.7}>
              <Text style={styles.mainText}>{"날씨를 불러오지 못했어요.\n"}<Text style={styles.mainTextBold}>눌러서 다시 시도</Text></Text>
            </TouchableOpacity>
          ) : loading || !today ? (
            <Spinner size="small" />
          ) : (
            <Text style={styles.mainText}>
              {"지금 " + selectedCity + " 날씨는\n"}
              <Text style={styles.mainTextBold}>
                {today.minTemp}°C/{today.maxTemp}°C{" "}
              </Text>
              {getWeatherDesc(today.code)}
            </Text>
          )}
        </View>

        {/* Figma: 예보 수평 스크롤, 카드 58×94, gap 22px */}
        {forecast.length > 0 && (
          <FlatList
            data={forecast}
            horizontal
            showsHorizontalScrollIndicator={false}
            keyExtractor={(_, i) => i.toString()}
            contentContainerStyle={styles.forecastList}
            renderItem={({ item }) => (
              <View style={styles.forecastCard}>
                <Text style={styles.forecastDate}>{formatMonthDay(item.date)}</Text>
                <Text style={styles.forecastEmoji}>{getWeatherEmoji(item.code)}</Text>
                <Text style={styles.forecastTemp}>
                  {item.minTemp}°C {item.maxTemp}°C
                </Text>
              </View>
            )}
          />
        )}

        {/* Figma: 구분선 height=8 */}
        <View style={styles.divider} />

        {/* Figma: "다른곳 날씨가 궁금하신가요?" y=380 */}
        <Text style={styles.sectionTitle}>다른곳 날씨가 궁금하신가요?</Text>

        {/* Figma: 도시 칩 height=36, leftPad=15 — 15개라 한 줄로 이어서 자연스럽게 줄바꿈 */}
        <View style={styles.chipsBlock}>
          <View style={styles.chipRow}>
            {CHIP_CITIES.map((city) => (
              <TouchableOpacity
                key={city}
                style={[styles.chip, selectedCity === city && styles.chipActive]}
                onPress={() => setSelectedCity(city)}
                activeOpacity={0.7}
              >
                <Text style={[styles.chipText, selectedCity === city && styles.chipTextActive]}>
                  {city}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingBottom: 48,
  },

  // Figma: 메인 텍스트 x=20, paddingTop=78 (y=122 - statusbar44 - nav58 = 20)
  mainBlock: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 24,
  },
  mainText: {
    fontSize: 18,
    fontWeight: "700",
    color: colors.textPrimary,
    lineHeight: 25,
    letterSpacing: -0.5,
  },
  mainTextBold: {
    fontSize: 18,
    fontWeight: "700",
    color: colors.textPrimary,
  },

  // Figma: 예보 리스트 x=18, gap=22
  forecastList: {
    paddingHorizontal: 20,
    gap: 24,
    paddingBottom: 24,
  },
  // Figma: 카드 58×94
  forecastCard: {
    width: 58,
    height: 94,
    alignItems: "center",
    justifyContent: "space-between",
  },
  forecastDate: {
    fontSize: 12,
    fontWeight: "500",
    color: colors.textTertiary,
    textAlign: "center",
  },
  forecastEmoji: {
    fontSize: 40,
    lineHeight: 48,
  },
  forecastTemp: {
    fontSize: 13,
    fontWeight: "500",
    color: colors.textSecondary,
    textAlign: "center",
  },

  // Figma: 구분선 height=8
  divider: {
    height: 8,
    backgroundColor: colors.neutral100,
    marginBottom: 24,
  },

  // Figma: "다른곳..." x=20 y=380
  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: colors.textPrimary,
    paddingHorizontal: 20,
    marginBottom: 16,
  },

  chipsBlock: {
    paddingHorizontal: 20,
    gap: 12,
  },
  // Figma: 칩 행 height=36
  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  // Figma: chip height=36, paddingHorizontal=15
  chip: {
    height: 36,
    paddingHorizontal: 16,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    justifyContent: "center",
    alignItems: "center",
  },
  chipActive: {
    backgroundColor: colors.surface, borderWidth: 1,
    borderColor: colors.primary,
  },
  chipText: {
    fontSize: 14,
    fontWeight: "500",
    color: colors.textSecondary,
  },
  chipTextActive: {
    color: colors.primaryHover,
    fontWeight: "700",
  },
});
