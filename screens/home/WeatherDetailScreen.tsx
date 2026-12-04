import React, { useEffect, useMemo, useState } from "react";
import { View, ScrollView, StyleSheet, TouchableOpacity } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Text from "@/components/ui/Text";
import Spinner from "@/components/ui/Spinner";
import { Chip, kit, Section, type, SubTop } from "@/components/kit";
import { layout, colors } from "@/styles";
import { CITY_META } from "@/constants/cities";
import { fetchWeather } from "@/utils/weatherApi";
import { useTrip } from "@/contexts/TripContext";
import { DayWeather, getWeatherInfo, summarizeTripWeather, weatherIconColor, WET_PROB } from "@/domain/weather";

// 날씨 상세 — 정보 구조(2026-12-03, docs/research/ia-audit.md 날씨 상세).
// 예전 위계: "지금 도시 날씨는 최저/최고"(오늘 하루) → 7일 이모지 줄 → 도시 칩 15개가 화면 절반. 내 여행 날짜와 연결이 없었음.
// 지금 위계: ① 내 여행 기간 요약(비 오는 날 수·기온 폭) ② 여행 날짜 하루씩(비 확률) ③ 앞으로 날씨 ④ 다른 도시(한 줄로 접음).
// 날씨 판정은 domain/weather 하나만 씀 — 이 파일에 있던 이모지·설명 표(두 벌째 판정 로직)는 뺌.

// CITY_META가 단일 출처(예전 자체 좌표표 9개 → 없는 도시로 여행 중이면 도쿄로 떨어지던 버그)
const CITY_COORDS: Record<string, { lat: number; lon: number }> = Object.fromEntries(
  Object.values(CITY_META).map((c) => [c.label.ko, { lat: c.center.lat, lon: c.center.lng }])
);
const CHIP_CITIES = Object.values(CITY_META).map((c) => c.label.ko);
const FORECAST_DAYS = 14; // 서버 /weather 상한

const WEEK = ["일", "월", "화", "수", "목", "금", "토"];
function dayLabel(date: string, todayStr: string) {
  const d = new Date(`${date}T00:00:00`);
  const md = `${d.getMonth() + 1}/${d.getDate()}`;
  return date === todayStr ? `오늘 ${md}` : `${md} (${WEEK[d.getDay()]})`;
}

// 은/는 — 마지막 글자 받침으로(도쿄는 / 삿포로는 / 벳푸는 / 나가사키는…)
function eunNeun(word: string) {
  const c = word.charCodeAt(word.length - 1) - 0xac00;
  return c >= 0 && c <= 11171 && c % 28 !== 0 ? "은" : "는";
}

type Props = { route?: { params?: { city?: string } } };

export default function WeatherDetailScreen({ route }: Props) {
  const { activeTrip } = useTrip();
  const tripCity = activeTrip ? CITY_META[activeTrip.city]?.label.ko : undefined;
  const initialCity = route?.params?.city ?? tripCity ?? "도쿄";
  const [selectedCity, setSelectedCity] = useState(CITY_COORDS[initialCity] ? initialCity : "도쿄");
  const [days, setDays] = useState<DayWeather[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  // 실패하면 다시 열어야만 했음 → 눌러서 다시 시도(master 881dc2e 날씨 실패 무한 로딩 고침을 옮김)
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const c = CITY_COORDS[selectedCity] ?? CITY_COORDS["도쿄"];
    let alive = true;
    setLoading(true);
    setFailed(false);
    // 비 확률(precipitation_probability_max)은 서버가 아직 안 넘기면 빠져서 옴 → 그땐 날씨 코드만으로 판정
    fetchWeather({ lat: c.lat, lon: c.lon, daily: "temperature_2m_max,temperature_2m_min,weather_code,precipitation_probability_max", forecastDays: FORECAST_DAYS })
      .then((data) => {
        if (!alive) return;
        const d = data.daily;
        setDays(
          d.time.map((t: string, i: number) => ({
            date: t,
            maxTemp: Math.round(d.temperature_2m_max[i]),
            minTemp: Math.round(d.temperature_2m_min[i]),
            code: d.weather_code[i],
            rainProb: d.precipitation_probability_max?.[i] ?? null,
          }))
        );
      })
      .catch(() => alive && (setDays([]), setFailed(true)))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [selectedCity, attempt]);

  const todayStr = days[0]?.date ?? "";
  // 여행 도시를 보고 있을 때만 여행 기간 축으로
  const trip = activeTrip && tripCity === selectedCity && activeTrip.end_date.slice(0, 10) >= todayStr ? activeTrip : null;
  const sum = useMemo(() => (trip && days.length ? summarizeTripWeather(days, trip.start_date, trip.end_date) : null), [trip, days]);
  const upcoming = days.slice(0, 7);

  const headline = () => {
    if (sum && sum.inTrip.length > 0) {
      const left = trip && trip.start_date.slice(0, 10) < todayStr ? "남은 " : ""; // 여행 중이면 오늘부터
      const counted = sum.inTrip.length < sum.totalDays ? `예보가 나온 ${left}여행 ${sum.inTrip.length}일` : `${left}여행 ${sum.totalDays}일`;
      return { title: sum.wetDays > 0 ? `${counted} 중 비 소식 ${sum.wetDays}일` : `${counted} 동안 비 소식 없어요`, sub: `${selectedCity} · ${sum.min}° ~ ${sum.max}°` };
    }
    const t = days[0];
    if (!t) return null;
    const info = getWeatherInfo(t.code);
    const sub = trip ? "여행 날짜 예보는 2주 전부터 나와요" : `최저 ${t.minTemp}° · 최고 ${t.maxTemp}°`;
    return { title: `오늘 ${selectedCity}${eunNeun(selectedCity)} ${info.label}`, sub };
  };
  const head = headline();

  return (
    <View style={layout.screen}>
      <SubTop title="날씨" background={colors.background} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {loading ? (
          <View style={styles.center}>
            <Spinner size="small" />
          </View>
        ) : failed || !head ? (
          <TouchableOpacity style={styles.center} onPress={() => setAttempt((n) => n + 1)} activeOpacity={0.7} accessibilityRole="button">
            <Text style={type.t6}>날씨를 불러오지 못했어요.</Text>
            <Text style={[type.t6, { fontWeight: "700", marginTop: 4 }]}>눌러서 다시 시도</Text>
          </TouchableOpacity>
        ) : (
          <>
            {/* ① 요약 — 한 화면 메시지 하나 */}
            <View style={styles.head}>
              <Text style={type.t3}>{head.title}</Text>
              <Text style={[type.t6, { marginTop: 4 }]}>{head.sub}</Text>
            </View>

            {/* ② 여행 날짜 하루씩 */}
            {sum && sum.inTrip.length > 0 ? (
              <Section title="내 여행 날짜" space="block">
                {sum.inTrip.map((d) => (
                  <DayRow key={d.date} d={d} label={dayLabel(d.date, todayStr)} />
                ))}
                {sum.missing > 0 ? <Text style={[type.t7, styles.note]}>남은 {sum.missing}일은 아직 예보가 없어요.</Text> : null}
              </Section>
            ) : null}

            {/* ③ 앞으로 7일 */}
            <Section title="앞으로 7일" space="block">
              {upcoming.map((d) => (
                <DayRow key={d.date} d={d} label={dayLabel(d.date, todayStr)} />
              ))}
            </Section>
          </>
        )}

        {/* ④ 다른 도시 — 칩 15개를 펼치지 않고 한 줄 가로로(여행 도시가 맨 앞) */}
        <Section title="다른 도시" space="chapter">
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
            {[...(tripCity ? [tripCity] : []), ...CHIP_CITIES.filter((c) => c !== tripCity)].map((city) => (
              <Chip key={city} label={city} on={selectedCity === city} onPress={() => setSelectedCity(city)} />
            ))}
          </ScrollView>
        </Section>
      </ScrollView>
    </View>
  );
}

function DayRow({ d, label }: { d: DayWeather; label: string }) {
  const info = getWeatherInfo(d.code);
  const wet = d.rainProb !== null && d.rainProb >= WET_PROB;
  return (
    <View style={styles.row}>
      <Text style={[type.t6, styles.rowDate]}>{label}</Text>
      <Ionicons name={info.icon} size={20} color={weatherIconColor(info.icon)} />
      <Text style={[type.t6, styles.rowLabel]} numberOfLines={1}>
        {info.label}
        {d.rainProb !== null ? <Text style={[type.t7, wet ? { color: kit.blue, fontWeight: "700" } : null]}>{`  ${d.rainProb}%`}</Text> : null}
      </Text>
      <Text style={[type.t6, styles.rowTemp]}>
        <Text style={{ color: kit.text3 }}>{d.minTemp}°</Text>
        {"  "}
        <Text style={{ color: kit.text1, fontWeight: "600" }}>{d.maxTemp}°</Text>
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: 48 },
  center: { paddingVertical: 48, alignItems: "center", paddingHorizontal: kit.gutter },
  head: { paddingHorizontal: kit.gutter, paddingTop: 20 },
  note: { paddingHorizontal: kit.gutter, paddingTop: 8 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: kit.gutter, height: 48, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.divider },
  rowDate: { width: 84, color: kit.text1 },
  rowLabel: { flex: 1, color: kit.text2 },
  rowTemp: { textAlign: "right" },
  chips: { gap: 8, paddingHorizontal: kit.gutter },
});
