import React from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Text from "@/components/ui/Text";
import Spinner from "@/components/ui/Spinner";
import { Chip, kit, Press, Section, SubTop, type } from "@/components/kit";
import { iconSize, medium, rhythm, tabular, ui } from "@/styles/foundation";
import { spacing } from "@/styles/spacing";
import { DayWeather, getWeatherInfo, tempText, weatherIconColor, WET_PROB } from "@/domain/weather";

export type NowWeather = { temp: number; code: number | null };

type Props = {
  city: string;
  loading: boolean;
  failed: boolean;
  onRetry: () => void;
  range: { start: string; end: string } | null; // 지금 보는 도시의 내 여행 기간(YYYY-MM-DD), 없으면 null
  onTrip: boolean; // 여행 날짜 예보가 하나라도 있어 목록이 여행 기간인지
  missing: number; // 여행 날 중 아직 예보가 없는 날 수
  rows: DayWeather[];
  todayStr: string;
  now: NowWeather | null; // 서버가 current를 안 주면 null → 큰 숫자 대신 오늘 최저·최고만
  today: DayWeather | null;
  cities: string[];
  onSelectCity: (city: string) => void;
};

const WEEK = ["일", "월", "화", "수", "목", "금", "토"];
const md = (date: string) => `${Number(date.slice(5, 7))}.${Number(date.slice(8, 10))}`;
const weekday = (date: string) => WEEK[new Date(`${date}T00:00:00`).getDay()];
// 스크린리더용 — "12.27"은 "십이 점 이십칠", "3° / 10°"는 "3 도 슬래시"처럼 읽혀서 날짜·기온을 말로 풀어 줌
const mdWords = (date: string) => `${Number(date.slice(5, 7))}월 ${Number(date.slice(8, 10))}일`;
const tempWords = (v: number | null) => (v === null ? "정보 없음" : `${v}도`);

// 와이어프레임 ⑨ 「날씨 상세 L2 · 여행 날짜 축」(2026-12-17):
// SubTop "<도시> 날씨" → 1 기간(t2 tabular) + 라벨 → 날짜 줄(날짜·요일·아이콘·강수·최저/최고) → 32 → 2 지금 기온(t1) + 상태 한 줄 → 32 → 3 다른 도시 칩.
// 여백은 기간↔라벨·숫자↔설명 4 / 라벨↔줄 12 / 구역 사이 32 세 층만.
// 뺀 것: 요약 문장("여행 N일 중 비 소식"), "앞으로 7일" 제목(여행 없을 땐 같은 목록이 오늘부터), 줄마다 붙던 날씨 이름(아이콘이 대신).
// 빨강은 쓰지 않음(현재 위치 전용) — 비 확률이 높은 날만 파랑 굵게.
export default function WeatherDetailView(p: Props) {
  const title = `${p.city} 날씨`;
  if (p.loading || p.failed) {
    return (
      <View style={s.screen}>
        <SubTop title={title} background={ui.page} />
        <ScrollView contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
          {p.loading ? (
            <View style={s.center}>
              <Spinner size="small" />
            </View>
          ) : (
            <Press onPress={p.onRetry} style={s.center} scaleTo={0.98} accessibilityLabel="날씨 다시 불러오기">
              <Text style={type.t6}>날씨를 불러오지 못했어요.</Text>
              <Text style={[type.t6, s.retry]}>눌러서 다시 시도</Text>
            </Press>
          )}
          <Cities {...p} />
        </ScrollView>
      </View>
    );
  }

  const first = p.rows[0]?.date;
  const last = p.rows[p.rows.length - 1]?.date;
  // 기간: 여행 예보가 있으면 여행 기간 전체, 없으면 받은 날짜 범위
  // 당일치기(시작=끝)면 '12.17 – 12.17'처럼 같은 날짜가 두 번 나와서 하나만
  const span = (a: string, b: string) => (md(a) === md(b) ? md(a) : `${md(a)} – ${md(b)}`);
  const period = p.onTrip && p.range ? span(p.range.start, p.range.end) : first && last ? span(first, last) : "";
  const label = p.onTrip ? "내 여행 날짜" : "오늘부터";
  const spanWords = (a: string, b: string) => (a === b ? mdWords(a) : `${mdWords(a)}부터 ${mdWords(b)}까지`);
  const periodWords = p.onTrip && p.range ? spanWords(p.range.start, p.range.end) : first && last ? spanWords(first, last) : "";
  // 여행은 있는데 아직 예보 범위 밖이면 그 사실만 한 줄로(목록은 오늘부터)
  const note = p.onTrip
    ? p.missing > 0 ? `남은 ${p.missing}일은 아직 예보가 없어요.` : null
    : p.range ? `여행 날짜(${md(p.range.start)} – ${md(p.range.end)}) 예보는 2주 전부터 나와요.` : null;

  const nowInfo = getWeatherInfo(p.now?.code ?? p.today?.code ?? null);
  const nowLine = [nowInfo.label, p.today ? `최저 ${tempText(p.today.minTemp)} 최고 ${tempText(p.today.maxTemp)}` : null].filter(Boolean).join(" · ");
  const nowWordsLine = [nowInfo.label, p.today ? `최저 ${tempWords(p.today.minTemp)} 최고 ${tempWords(p.today.maxTemp)}` : null].filter(Boolean).join(", ");

  return (
    <View style={s.screen}>
      <SubTop title={title} background={ui.page} />
      <ScrollView contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
        {/* 1순위: 날짜 축 — 여행 기간(없으면 오늘부터 받은 날짜) */}
        <View style={s.gutter} accessible accessibilityLabel={`${label}, ${periodWords}`}>
          <Text style={[type.t2, tabular]}>{period}</Text>
          <Text style={[type.t7, s.label]}>{label}</Text>
        </View>
        <View style={s.list}>
          {p.rows.map((d, i) => (
            <DayRow key={d.date} d={d} isToday={d.date === p.todayStr} isLast={i === p.rows.length - 1} />
          ))}
        </View>
        {note ? <Text style={[type.t7, s.note]}>{note}</Text> : null}

        {/* 2순위: 지금 — 큰 기온 + 상태 한 줄 */}
        <Section space="block">
          <View style={s.gutter}>
            <Text style={type.t8} accessibilityRole="header">지금</Text>
            {p.now ? (
              <View style={s.nowRow} accessible accessibilityLabel={`지금 ${tempWords(p.now.temp)}, ${nowWordsLine}`}>
                <Text style={[type.t1, tabular]}>{p.now.temp}°</Text>
                <Text style={[type.t7, tabular, s.nowSub]}>{nowLine}</Text>
              </View>
            ) : (
              <Text style={[type.t6, tabular, s.label]}>{nowLine}</Text>
            )}
          </View>
        </Section>

        <Cities {...p} />
      </ScrollView>
    </View>
  );
}

// 3순위: 다른 도시 — 칩 15개를 펼치지 않고 한 줄 가로로(여행 도시가 맨 앞)
function Cities({ city, cities, onSelectCity }: Props) {
  return (
    <Section space="block">
      <Text style={[type.t8, s.gutter]} accessibilityRole="header">다른 도시</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips}>
        {cities.map((c) => (
          <Chip key={c} label={c} on={city === c} onPress={() => onSelectCity(c)} />
        ))}
      </ScrollView>
    </Section>
  );
}

function DayRow({ d, isToday, isLast }: { d: DayWeather; isToday: boolean; isLast: boolean }) {
  const info = getWeatherInfo(d.code);
  const wet = d.rainProb !== null && d.rainProb >= WET_PROB;
  // 줄 하나를 한 문장으로 — 예전엔 날짜·요일·아이콘·강수·기온을 다섯 번 끊어 읽었음
  const a11y = [
    `${mdWords(d.date)} ${isToday ? "오늘" : `${weekday(d.date)}요일`}`,
    info.label,
    d.rainProb !== null ? `강수 확률 ${d.rainProb}퍼센트` : null,
    `최저 ${tempWords(d.minTemp)} 최고 ${tempWords(d.maxTemp)}`,
  ].filter(Boolean).join(", ");
  return (
    // 마지막 줄 아래 선은 빼서 목록 끝을 여백(32)이 맡게 — 와이어프레임 ⑨
    <View style={[s.row, isLast && s.rowLast]} accessible accessibilityLabel={a11y}>
      <Text style={[type.t6, tabular, s.rowDate, isToday ? s.strong : medium]}>{md(d.date)}</Text>
      <Text style={[type.t7, s.rowDay]}>{isToday ? "오늘" : weekday(d.date)}</Text>
      <Ionicons name={info.icon} size={iconSize.m} color={weatherIconColor(info.icon)} />
      {/* 강수 확률이 없으면(서버가 안 넘김) 칸을 비움 — 지어내지 않음 */}
      <Text style={[type.t7, tabular, s.flex, wet ? s.wet : null]} numberOfLines={1}>
        {d.rainProb !== null ? `강수 ${d.rainProb}%` : ""}
      </Text>
      <Text style={[type.t6, tabular]}>
        <Text style={type.t7}>{tempText(d.minTemp)}</Text>
        {" / "}
        <Text style={[type.t6, s.strong]}>{tempText(d.maxTemp)}</Text>
      </Text>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: ui.page },
  content: { paddingTop: spacing.md, paddingBottom: spacing.xxxl },
  center: { paddingVertical: spacing.xxxl, alignItems: "center", paddingHorizontal: kit.gutter },
  retry: { fontWeight: type.t1.fontWeight, marginTop: spacing.xs },
  gutter: { paddingHorizontal: kit.gutter },
  label: { marginTop: spacing.xs },
  list: { marginTop: spacing.md },
  note: { paddingHorizontal: kit.gutter, paddingTop: rhythm.inner },
  // 구분선이 화면 끝까지 가면 글자 여백(20)과 어긋나 보여서 marginHorizontal로 선도 여백 안에 둠(48회차 CI 사진)
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md, marginHorizontal: kit.gutter, minHeight: 48, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: ui.line },
  rowLast: { borderBottomWidth: 0 },
  // 날짜·요일 칸 폭 고정 — "12.27"(44)·"오늘"(28)이 줄마다 같은 자리에 서야 아이콘·강수 열이 세로로 맞음
  rowDate: { width: 44, color: kit.text1 },
  rowDay: { width: 28 },
  flex: { flex: 1 },
  strong: { color: kit.text1, fontWeight: type.t5.fontWeight },
  wet: { color: kit.blue, fontWeight: type.t1.fontWeight },
  nowRow: { flexDirection: "row", alignItems: "flex-end", gap: spacing.md, marginTop: spacing.xs },
  nowSub: { paddingBottom: spacing.xs + spacing.xxs },
  chips: { gap: spacing.sm, paddingHorizontal: kit.gutter, paddingTop: spacing.sm },
});
