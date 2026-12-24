import React from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Text, { TextInput } from "@/components/ui/Text";
import Spinner from "@/components/ui/Spinner";
import { Chip, kit, Press, Section, SubTop, type } from "@/components/kit";
import { corner, iconSize, rhythm, tabular, ui } from "@/styles/foundation";
import { spacing } from "@/styles/spacing";
import { colors } from "@/styles";
import type { RatePoint } from "./hooks/useExchangeRate";

type Props = {
  rate: number | null; // 100엔 기준 원화, null = 불러오는 중·실패
  diff: number | null; // 전날 대비(100엔 기준)
  history: RatePoint[]; // 최근 영업일(오래된 순)
  failed: boolean;
  onRetry: () => void;
  fromUnit: "엔" | "원";
  toUnit: "엔" | "원";
  amount: number;
  result: number | null;
  presets: number[];
  onChangeAmount: (v: string) => void;
  onPreset: (v: number) => void;
  onSwap: () => void;
};

const comma = (n: number) => Math.round(n).toLocaleString("ko-KR");
// 결과가 1 미만(원 → 엔에서 9원 이하 등)이면 반올림해 "0"으로 보였음 → 소수 둘째 자리까지, 그보다 작으면 "0.01 미만"
const resultText = (n: number) => (n > 0 && n < 1 ? (n < 0.01 ? "0.01 미만" : n.toFixed(2)) : comma(n));
const BAR_AREA = 72; // 와이어프레임 ⑩ 7일 막대 높이

// 와이어프레임 ⑩ 「환율 L2 · 계산기 먼저」(2026-12-17):
// 1 계산기 카드(입력 t2 → 바꾸기 원 → 결과 t1) + 금액 칩 → 32 → 2 오늘 100엔 기준 한 줄 + 전날 대비 → 32 → 3 최근 7일 막대.
// 여백은 라벨↔숫자 4 / 카드 안 칸·카드↔칩 12 / 구역 사이 32 세 층만.
// 뺀 것: "엔 → 원 / 원 → 엔" 탭(바꾸기 원이 대신), 등락 빨강·파랑 글자와 "올랐어요" 문장(화살표가 대신 — 빨강은 현재 위치에만),
// 최저·최고 문구와 날짜마다 붙던 라벨(처음·끝 날짜만).
export default function ExchangeRateDetailView(p: Props) {
  if (p.rate === null) {
    return (
      <View style={s.screen}>
        <SubTop title="환율" background={ui.page} />
        <View style={s.center}>
          {p.failed ? (
            // 날씨 상세와 같은 모양 — 눌러서 다시 시도
            <Press onPress={p.onRetry} style={s.retryBox} scaleTo={0.98} accessibilityLabel="환율 다시 불러오기">
              <Text style={type.t6}>환율을 불러오지 못했어요.</Text>
              <Text style={[type.t6, s.retry]}>눌러서 다시 시도</Text>
            </Press>
          ) : (
            <Spinner size="small" />
          )}
        </View>
      </View>
    );
  }

  const { diff, history } = p;
  const lo = history.length ? Math.min(...history.map((h) => h.rate)) : 0;
  const hi = history.length ? Math.max(...history.map((h) => h.rate)) : 0;
  const md = (d: string) => `${Number(d.slice(5, 7))}.${Number(d.slice(8, 10))}`;

  return (
    <View style={s.screen}>
      <SubTop title="환율" background={ui.page} />
      <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        {/* 1순위: 계산기 — 위 입력, 가운데 바꾸기 원, 아래 결과(가장 큰 숫자) */}
        <View style={s.card}>
          <Text style={type.t8}>{p.fromUnit}</Text>
          <TextInput
            style={s.input}
            value={p.amount ? comma(p.amount) : ""}
            onChangeText={p.onChangeAmount}
            keyboardType="number-pad"
            placeholder="0"
            placeholderTextColor={colors.neutral300}
            accessibilityLabel={`${p.fromUnit} 금액`}
          />
          <View style={s.swapRow}>
            <View style={s.rule} />
            <Press onPress={p.onSwap} scaleTo={0.92} style={s.swap} accessibilityLabel="엔·원 바꾸기">
              <Ionicons name="swap-vertical" size={iconSize.m} color={kit.text1} />
            </Press>
            <View style={s.rule} />
          </View>
          <Text style={type.t8}>{p.toUnit}</Text>
          {/* 결과 숫자 옆에 단위를 붙여 "27,162원"처럼 읽히게(국내 앱 금액 표기, 사용자 #284).
              예전엔 단위가 위 작은 라벨에만 있어 큰 숫자만 덩그러니 보였음. 숫자·단위를 따로 두는 건 단위를 한 단계 작게 하려고 */}
          <View style={s.resultRow}>
            <Text style={[s.result, s.flexShrink]} numberOfLines={1} adjustsFontSizeToFit>
              {p.result === null ? "—" : resultText(p.result)}
            </Text>
            {p.result === null ? null : <Text style={s.resultUnit}>{p.toUnit}</Text>}
          </View>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips} keyboardShouldPersistTaps="handled">
          {p.presets.map((v) => (
            <Chip key={v} label={`${comma(v)}${p.fromUnit}`} on={p.amount === v} onPress={() => p.onPreset(v)} />
          ))}
        </ScrollView>

        {/* 2순위: 오늘 환율 — 홈과 같은 100엔 기준.
            계산기(쓰는 곳)와 참고 정보(읽는 곳)는 성격이 달라 회색 띠로 끊음(chapter) — 예전엔 같은 24 여백이라 칩 줄에 붙어 보였음 */}
        <Section title="오늘 환율" space="chapter">
          <View style={s.gutter}>
            <View style={s.todayRow}>
              <Text style={[type.t6, s.flex]}>100엔 기준</Text>
              {/* 홈 칸과 같은 정수 원(834.16원 vs 834원로 두 화면 숫자가 달라 보였음, 48회차).
                  이 구역의 주인공이라 한 단계 크게(t4) — 예전엔 왼쪽 "오늘"과 같은 크기라 어디를 볼지 흐렸음 */}
              <Text style={[type.t4, tabular]}>100엔 = {comma(p.rate)}원</Text>
            </View>
            {diff !== null ? (
              <Text style={[type.t7, tabular, s.right]}>
                {Math.abs(diff) < 0.05 ? "전날과 같아요" : `전날보다 ${Math.abs(diff).toFixed(1)}원 ${diff > 0 ? "↑" : "↓"}`}
              </Text>
            ) : null}
          </View>
        </Section>

        {/* 3순위: 최근 7일 — 막대 높이는 기간 안 최저~최고 사이 위치, 오늘만 진하게. 데이터가 두 날 미만이면 숨김 */}
        {history.length >= 2 ? (
          <Section space="block">
            <View style={s.gutter}>
              <Text style={type.t8}>최근 7일</Text>
              <View style={s.chart}>
                {history.map((h, i) => {
                  const t = hi === lo ? 0.5 : (h.rate - lo) / (hi - lo);
                  const last = i === history.length - 1;
                  return <View key={h.date} style={[s.bar, { height: `${20 + t * 80}%`, backgroundColor: last ? kit.text1 : ui.tint }]} />;
                })}
              </View>
              <View style={s.dates}>
                <Text style={[type.t8, tabular]}>{md(history[0].date)}</Text>
                <Text style={[type.t8, tabular]}>{md(history[history.length - 1].date)}</Text>
              </View>
            </View>
          </Section>
        ) : null}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: ui.page },
  content: { paddingTop: spacing.md, paddingBottom: spacing.xxxl },
  center: { paddingVertical: spacing.xxxl, alignItems: "center", paddingHorizontal: kit.gutter },
  retryBox: { alignItems: "center" },
  retry: { fontWeight: type.t1.fontWeight, marginTop: spacing.xs },
  gutter: { paddingHorizontal: kit.gutter },
  // 대시보드 위젯 규칙(DESIGN.md): 테두리 없이 연한 면
  card: { marginHorizontal: kit.gutter, padding: kit.gutter, borderRadius: corner.card, backgroundColor: ui.tint },
  input: { ...type.t2, ...tabular, color: kit.text1, padding: 0, marginTop: spacing.xs },
  swapRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginVertical: spacing.md },
  rule: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: ui.lineStrong },
  swap: { width: 36, height: 36, borderRadius: corner.full, backgroundColor: ui.page, alignItems: "center", justifyContent: "center" },
  resultRow: { flexDirection: "row", alignItems: "baseline", gap: spacing.xs, marginTop: spacing.xs },
  result: { ...type.t1, ...tabular },
  resultUnit: { ...type.t3, color: kit.text1 },
  flexShrink: { flexShrink: 1 },
  chips: { gap: spacing.sm, paddingHorizontal: kit.gutter, paddingTop: spacing.md },
  todayRow: { flexDirection: "row", alignItems: "center" },
  flex: { flex: 1 },
  right: { textAlign: "right", marginTop: spacing.xs },
  chart: { flexDirection: "row", alignItems: "flex-end", gap: spacing.sm, height: BAR_AREA, marginTop: rhythm.inner },
  bar: { flex: 1, borderRadius: corner.small },
  dates: { flexDirection: "row", justifyContent: "space-between", marginTop: spacing.xs },
});
