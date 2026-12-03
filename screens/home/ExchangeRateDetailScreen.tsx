import React, { useState } from "react";
import { View, StyleSheet, TouchableOpacity } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Text, { TextInput } from "@/components/ui/Text";
import Spinner from "@/components/ui/Spinner";
import { SubTop } from "@/components/kit";
import { layout, colors, spacing, radius } from "@/styles";
import { useExchangeRate } from "./hooks/useExchangeRate";

// Frankfurter API: ¥100 = X원 → 1¥ = rate/100원

export default function ExchangeRateDetailScreen() {
  const { exchangeRate, exchangeRateDiff: diff, failed } = useExchangeRate(); // 100¥ 기준 원화
  const [yenInput, setYenInput] = useState("1");
  // 계산 방향: 엔 → 원(가게 가격 볼 때) / 원 → 엔(예산 짤 때). 예전엔 엔 → 원만 있었음
  const [toYen, setToYen] = useState(false);

  // 1¥당 원화: exchangeRate = 100¥ 기준
  const ratePerYen = exchangeRate !== null ? exchangeRate / 100 : null;
  const isUp = diff !== null && diff > 0;

  // 환율 계산: 입력한 엔 × ratePerYen
  // 예전엔 "93512.34"처럼 소수 둘째 자리·쉼표 없이 보여서 큰 금액이 읽기 어려웠음 → 원은 반올림해 쉼표(1엔 미만 금액만 소수)
  // 입력에 쉼표를 넣으면(1,000) parseFloat가 1로 읽던 것도 같이
  const inputNum = parseFloat(yenInput.replace(/,/g, "")) || 0;
  const out = ratePerYen === null ? null : toYen ? inputNum / ratePerYen : inputNum * ratePerYen;
  const krwResult = out === null ? "—" : out < 100 ? out.toFixed(2) : Math.round(out).toLocaleString("ko-KR");
  const swap = () => {
    // 바꾼 뒤에도 같은 금액을 보도록 지금 결과를 입력으로 넘김(쉼표·소수 정리)
    if (out !== null && inputNum > 0) setYenInput(String(out < 100 ? Number(out.toFixed(2)) : Math.round(out)));
    setToYen((v) => !v);
  };

  const rateStr = ratePerYen !== null
    ? ratePerYen.toFixed(2)
    : "—";

  return (
    <View style={layout.screen}>
      <SubTop title="환율" background={colors.background} />

      <View style={styles.content}>
        {/* Figma: 메인 텍스트 x=20, y=122, 두줄 */}
        {exchangeRate === null && failed ? (
          // 실패하면 점이 끝없이 돌지 않게
          <Text style={styles.mainText}>환율을 불러오지 못했어요.{"\n"}잠시 뒤 다시 열어 주세요.</Text>
        ) : exchangeRate === null ? (
          <Spinner size="small" style={{ marginTop: 20 }} />
        ) : (
          <View style={styles.mainBlock}>
            <Text style={styles.mainText}>
              {"지금 환율은\n"}
              <Text style={styles.mainTextBold}>1엔에 {rateStr}원</Text>
              {"이에요"}
            </Text>

            {/* Figma: "전날 기준 30▲ 입니다." x=20, y=182 */}
            {/* diff는 100엔 기준(useExchangeRate) — 위 1엔 기준 숫자와 헷갈리지 않게 단위를 명시 */}
            {diff !== null && (
              <Text style={styles.subText}>
                {"어제보다 100엔에 "}
                {diff === 0 ? (
                  "그대로예요"
                ) : (
                  <Text style={[styles.diffText, { color: isUp ? colors.danger : colors.fall }]}>
                    {Math.abs(diff)}원{isUp ? " ▲" : " ▼"}
                  </Text>
                )}
              </Text>
            )}
          </View>
        )}

        {/* Figma: 입력 필드 1 — x=20, y=241, 320×50 */}
        <View style={styles.fieldWrap}>
          <TextInput
            style={styles.field}
            value={yenInput}
            onChangeText={setYenInput}
            keyboardType="numeric"
            placeholder="1"
            placeholderTextColor={colors.neutral300}
          />
          <Text style={styles.fieldUnit}>{toYen ? "원" : "일본 엔"}</Text>
        </View>

        <TouchableOpacity
          style={styles.swapBtn}
          onPress={swap}
          activeOpacity={0.7}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={toYen ? "엔을 원으로 계산하기" : "원을 엔으로 계산하기"}
        >
          <Ionicons name="swap-vertical" size={18} color={colors.textSecondary} />
        </TouchableOpacity>

        {/* Figma: 입력 필드 2 — x=20, y=306, 320×50 */}
        <View style={[styles.fieldWrap, styles.fieldWrapResult]}>
          <Text style={[styles.field, styles.fieldResult]}>
            {krwResult}
          </Text>
          <Text style={styles.fieldUnit}>{toYen ? "일본 엔" : "원"}</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 20,
    paddingBottom: 48,
  },

  // Figma: 메인 텍스트 y=122 (y - status44 - nav58 = 20)
  mainBlock: {
    paddingTop: 20,
    paddingBottom: 40,
    gap: 8,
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

  // Figma: "전날 기준 30▲ 입니다." y=182
  subText: {
    fontSize: 14,
    color: colors.textSecondary,
    fontWeight: "400",
  },
  diffText: {
    fontWeight: "700",
  },

  // Figma: 입력 필드 320×50, 회색 배경
  fieldWrap: {
    // 폭 고정(320) 대신 부모 여백 안에서 늘어남 — 넓은 폰에서 왼쪽으로 쏠리던 것
    alignSelf: "stretch",
    height: 50,
    backgroundColor: colors.neutral100,
    borderRadius: radius.md,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    marginBottom: 16, // Figma: y=306-y=241-50=15px gap
  },
  swapBtn: {
    alignSelf: "center",
    width: 32,
    height: 32,
    marginTop: -8,
    marginBottom: 8,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.neutral100,
  },
  fieldWrapResult: {
    backgroundColor: colors.neutral100,
  },
  field: {
    flex: 1,
    fontSize: 18,
    fontWeight: "600",
    color: colors.textPrimary,
    textAlign: "center",
    padding: 0,
  },
  fieldResult: {
    color: colors.textPrimary,
    textAlign: "center",
  },
  fieldUnit: {
    fontSize: 14,
    fontWeight: "500",
    color: colors.textTertiary,
    minWidth: 40,
    textAlign: "right",
  },
});
