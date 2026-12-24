import React from "react";
import { View, StyleSheet } from "react-native";
import { Press, kit } from "@/components/kit";
import { Ionicons } from "@expo/vector-icons";
import Text from "@/components/ui/Text";
import { colors, radius, spacing } from "@/styles";

const NAME = { ja: "일본어", ko: "한국어" } as const;

// [디자인 2] 번역 방향 표시 — "日→한 ⇄" 약어 버튼 대신 언어 이름을 그대로 보여주고 가운데 버튼으로 바꿈.
export default function LanguageBar({ source, onSwap }: { source: "ja" | "ko"; onSwap: () => void }) {
  const target = source === "ja" ? "ko" : "ja";
  return (
    <View style={styles.bar}>
      <Text style={styles.lang}>{NAME[source]}</Text>
      <Press
        onPress={onSwap}
        style={styles.swap}
        scaleTo={1}
        pressedBg={kit.press}
        // 예전 "일본어에서 한국어로 번역 방향 바꾸기"는 누른 뒤 방향이라 지금 방향인지 헷갈렸음(화면 테스트 32차) → 지금 방향을 밝힘
        accessibilityLabel={`번역 방향 바꾸기, 지금 ${NAME[source]}에서 ${NAME[target]}로`}
      >
        <Ionicons name="swap-horizontal" size={20} color={colors.textPrimary} />
      </Press>
      <Text style={styles.lang}>{NAME[target]}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    alignItems: "center",
    height: 48,
    borderRadius: radius.md,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    marginBottom: spacing.lg,
    marginHorizontal: spacing.gutter, // 아래 입력칸과 같은 좌우 여백(부모 콘텐츠에 좌우 패딩이 없음)
    marginTop: spacing.xl,
  },
  lang: { flex: 1, textAlign: "center", fontSize: 16, lineHeight: 24, fontWeight: "600", color: colors.textPrimary },
  swap: {
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: colors.divider,
  },
});
