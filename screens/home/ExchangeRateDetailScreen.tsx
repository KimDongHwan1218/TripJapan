import React, { useState } from "react";
import { View, StyleSheet, ScrollView } from "react-native";
import Text, { TextInput } from "@/components/ui/Text";
import Spinner from "@/components/ui/Spinner";
import Header from "@/components/Header/Header";
import { Chip, kit, Section, Segment, type } from "@/components/kit";
import { layout, colors, radius } from "@/styles";
import { useExchangeRate } from "./hooks/useExchangeRate";

// 환율 상세 — 정보 구조(2026-12-03, docs/research/ia-audit.md 환율 상세).
// 예전 위계: "1일본 엔 당 N원 입니다"(가장 큼, 홈은 100엔 기준인데 여기만 1엔) → 전일 대비 → 계산기(기본값 1엔, 결과 소수 둘째 자리).
// 사람이 이 화면에 오는 이유는 "가격표 숫자를 원화로" → 계산기를 맨 위·크게, 자주 쓰는 금액 버튼, 원 → 엔(환전할 때)도.
// 오늘 환율은 홈과 같은 100엔 기준 한 줄, 그 아래 받아 놓고 버리던 최근 영업일 추이.

const YEN_PRESETS = [500, 1000, 3000, 5000, 10000];
const WON_PRESETS = [10000, 50000, 100000, 300000];
const comma = (n: number) => Math.round(n).toLocaleString("ko-KR");

export default function ExchangeRateDetailScreen() {
  const { exchangeRate, exchangeRateDiff: diff, history, failed } = useExchangeRate(); // 100엔 기준 원화
  const [dir, setDir] = useState(0); // 0: 엔 → 원, 1: 원 → 엔
  const [input, setInput] = useState("1000");

  const amount = Number(input.replace(/[^0-9]/g, "")) || 0;
  const perYen = exchangeRate !== null ? exchangeRate / 100 : null;
  const out = perYen === null ? null : dir === 0 ? amount * perYen : amount / perYen;
  const fromUnit = dir === 0 ? "엔" : "원";
  const toUnit = dir === 0 ? "원" : "엔";

  const switchDir = (i: number) => {
    if (i === dir) return;
    // 바꿀 때 지금 결과를 새 입력으로 — "3,000엔이면 몇 원" 다음에 바로 반대로 확인
    if (out !== null && amount > 0) setInput(String(Math.round(out)));
    setDir(i);
  };

  if (exchangeRate === null) {
    return (
      <View style={layout.screen}>
        <Header backwardButton="simple" title="환율" />
        <View style={styles.center}>
          {failed ? <Text style={type.t6}>환율을 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.</Text> : <Spinner size="small" />}
        </View>
      </View>
    );
  }

  const isUp = diff !== null && diff > 0;
  const lo = history.length ? Math.min(...history.map((h) => h.rate)) : 0;
  const hi = history.length ? Math.max(...history.map((h) => h.rate)) : 0;

  return (
    <View style={layout.screen}>
      <Header backwardButton="simple" title="환율" />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {/* ① 계산기 */}
        <View style={styles.calc}>
          <Segment items={["엔 → 원", "원 → 엔"]} index={dir} onChange={switchDir} />
          <View style={styles.inputBox}>
            <TextInput
              style={styles.input}
              value={amount ? comma(amount) : ""}
              onChangeText={setInput}
              keyboardType="number-pad"
              placeholder="0"
              placeholderTextColor={colors.neutral300}
              accessibilityLabel={`${fromUnit} 금액`}
            />
            <Text style={styles.unit}>{fromUnit}</Text>
          </View>
          <View style={styles.resultBox}>
            <Text style={styles.result} numberOfLines={1} adjustsFontSizeToFit>
              {out === null ? "—" : comma(out)}
            </Text>
            <Text style={styles.unit}>{toUnit}</Text>
          </View>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} keyboardShouldPersistTaps="handled">
          {(dir === 0 ? YEN_PRESETS : WON_PRESETS).map((v) => (
            <Chip key={v} label={`${comma(v)}${fromUnit}`} on={amount === v} onPress={() => setInput(String(v))} />
          ))}
        </ScrollView>

        {/* ② 오늘 환율 — 홈과 같은 100엔 기준 */}
        <Section title="오늘 환율" space="chapter">
          <View style={styles.todayRow}>
            <Text style={type.t5}>100엔 = {exchangeRate.toFixed(2)}원</Text>
            {diff !== null ? (
              <Text style={[type.t7, diff === 0 ? null : { color: isUp ? colors.danger : colors.fall, fontWeight: "700" }]}>
                {diff === 0 ? "전날과 같아요" : `전날보다 ${Math.abs(diff).toFixed(2)}원 ${isUp ? "올랐어요" : "내렸어요"}`}
              </Text>
            ) : null}
          </View>
        </Section>

        {/* ③ 최근 영업일 추이 — 막대 높이는 기간 안 최저~최고 사이 위치 */}
        {history.length >= 2 ? (
          <Section title={`최근 ${history.length}영업일`} space="block">
            <View style={styles.chart}>
              {history.map((h, i) => {
                const t = hi === lo ? 0.5 : (h.rate - lo) / (hi - lo);
                const last = i === history.length - 1;
                return (
                  <View key={h.date} style={styles.barCol}>
                    <View style={styles.barTrack}>
                      <View style={[styles.bar, { height: `${20 + t * 80}%`, backgroundColor: last ? kit.text1 : colors.neutral300 }]} />
                    </View>
                    <Text style={type.t8}>{`${Number(h.date.slice(5, 7))}/${Number(h.date.slice(8, 10))}`}</Text>
                  </View>
                );
              })}
            </View>
            <Text style={[type.t7, styles.range]}>{`최저 ${lo.toFixed(2)}원 · 최고 ${hi.toFixed(2)}원 (100엔 기준)`}</Text>
          </Section>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: 48 },
  center: { paddingVertical: 48, alignItems: "center", paddingHorizontal: kit.gutter },
  calc: { paddingHorizontal: kit.gutter, paddingTop: 20, gap: 12 },
  inputBox: { height: 64, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, flexDirection: "row", alignItems: "center", paddingHorizontal: 20 },
  input: { flex: 1, fontSize: 24, fontWeight: "700", color: kit.text1, padding: 0, textAlign: "right" },
  resultBox: { height: 64, borderRadius: radius.md, backgroundColor: colors.neutral100, flexDirection: "row", alignItems: "center", paddingHorizontal: 20 },
  result: { flex: 1, fontSize: 24, fontWeight: "700", color: kit.text1, textAlign: "right" },
  unit: { ...type.t5, marginLeft: 8, width: 24 },
  chips: { gap: 8, paddingHorizontal: kit.gutter, paddingTop: 12 },
  todayRow: { paddingHorizontal: kit.gutter, gap: 4 },
  chart: { flexDirection: "row", gap: 8, paddingHorizontal: kit.gutter, height: 120 },
  barCol: { flex: 1, alignItems: "center", gap: 6 },
  barTrack: { flex: 1, width: "100%", justifyContent: "flex-end" },
  bar: { width: "100%", borderRadius: 4 },
  range: { paddingHorizontal: kit.gutter, paddingTop: 8 },
});
