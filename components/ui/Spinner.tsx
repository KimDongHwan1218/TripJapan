import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Pressable, StyleProp, StyleSheet, View, ViewStyle } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Text from "@/components/ui/Text";
import { colors, radius, spacing } from "@/styles";
import { iconSize, text } from "@/styles/foundation";

// 로딩 표시: 옅은 점 세 개가 차례로 통통 튐(타비 로고의 빨간 점). 튀어 오를 때만 진해져서 화면을 누르지 않음.
// 예전 기본 스피너는 새로고침 아이콘처럼 보여 눌러야 할 것 같았음(2026-11-07 사용자).
// 새로고침 모양은 "오래 걸리니 눌러서 다시 시도"로만 씀 — onRetry를 주면 RETRY_MS 뒤에 나타남.
const RETRY_MS = 8000;
const BOUNCE_MS = 300;
const STAGGER_MS = 130;
const HEIGHT = { small: 8, large: 12 };
const DOT = { small: 7, large: 9 };

type Props = {
  size?: "small" | "large";
  color?: string;
  fullscreen?: boolean;
  style?: StyleProp<ViewStyle>;
  onRetry?: () => void;
};

function Dot({ index, size, color }: { index: number; size: "small" | "large"; color: string }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(index * STAGGER_MS),
        Animated.timing(v, { toValue: 1, duration: BOUNCE_MS, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(v, { toValue: 0, duration: BOUNCE_MS, easing: Easing.bounce, useNativeDriver: true }),
        Animated.delay((2 - index) * STAGGER_MS + 160),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [v, index]);
  return (
    <Animated.View
      style={{
        width: DOT[size],
        height: DOT[size],
        borderRadius: DOT[size] / 2,
        backgroundColor: color,
        opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.25, 0.75] }),
        transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, -HEIGHT[size]] }) }],
      }}
    />
  );
}

export default function Spinner({ size = "large", color = colors.primary, fullscreen, style, onRetry }: Props) {
  const [late, setLate] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!onRetry) return;
    setLate(false);
    const t = setTimeout(() => setLate(true), RETRY_MS);
    return () => clearTimeout(t);
    // onRetry는 렌더마다 새 함수일 수 있어 다시 누를 때(attempt)만 타이머를 새로 시작
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt, !!onRetry]);

  const body = (
    <View style={styles.wrap}>
      <View style={[styles.dots, { paddingTop: HEIGHT[size] }]} accessibilityRole="progressbar" accessibilityLabel="불러오는 중">
        {[0, 1, 2].map((i) => (
          <Dot key={i} index={i} size={size} color={color} />
        ))}
      </View>
      {late && onRetry ? (
        <Pressable
          style={styles.retry}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="다시 불러오기"
          onPress={() => {
            setAttempt((n) => n + 1);
            onRetry();
          }}
        >
          <Ionicons name="refresh" size={iconSize.s} color={colors.textPrimary} />
          <Text style={styles.retryText} numberOfLines={1}>
            다시 불러오기
          </Text>
        </Pressable>
      ) : null}
    </View>
  );

  if (fullscreen) return <View style={[styles.fullscreen, style]}>{body}</View>;
  return <View style={style}>{body}</View>;
}

const styles = StyleSheet.create({
  fullscreen: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.background,
  },
  // 간격·모서리·글자는 토큰으로(예전엔 16·6·14·100·13px를 직접 적어 다른 버튼과 어긋날 수 있었음)
  wrap: { alignItems: "center", gap: spacing.lg },
  dots: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  retry: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    height: 40, // 보이는 높이 40 + hitSlop 8 = 누르는 범위 56(44 이상)
    paddingHorizontal: spacing.lg,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  retryText: { ...text.t7, fontWeight: "600", color: colors.textPrimary },
});
