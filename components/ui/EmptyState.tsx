import { View, StyleSheet } from "react-native";
import Text from "@/components/ui/Text";
import { Ionicons } from "@expo/vector-icons";
import { colors, spacing } from "@/styles";
import { iconSize, text } from "@/styles/foundation";
import Button from "./Button";

type Props = {
  icon?: React.ComponentProps<typeof Ionicons>["name"];
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  /** 지도 시트처럼 좁은 곳: 위아래 여백을 줄이고 세로로 늘리지 않음 */
  compact?: boolean;
};

// 데이터가 없거나(empty) 요청이 실패했을 때(error) 공통으로 쓰는 안내 화면.
// 디자인 시스템 v2(design-system-v2.md 10절): 빈 화면·오류는 전부 이 부품 하나 — 아이콘 하나(32, 선) + 제목 t5 + 한 줄 t7 + 버튼 하나.
// 문구 틀: 빈 것 "아직 ~이 없어요" + 할 일, 오류 "불러오지 못했어요" + "다시 시도". 화면마다 글자 한 줄로 따로 만들던 것(11곳)을 이걸로 모음.
export default function EmptyState({
  icon = "alert-circle-outline",
  title,
  description,
  actionLabel,
  onAction,
  compact,
}: Props) {
  return (
    <View style={[styles.container, compact && styles.compact]}>
      <Ionicons name={icon} size={iconSize.xl} color={colors.neutral300} />
      <Text style={styles.title}>{title}</Text>
      {description ? <Text style={styles.description}>{description}</Text> : null}
      {actionLabel && onAction ? (
        <Button label={actionLabel} onPress={onAction} variant="secondary" size="sm" style={styles.action} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.xxxl,
    gap: spacing.xs,
  },
  compact: { flex: 0, paddingVertical: spacing.xl },
  title: { ...text.t5, marginTop: spacing.sm, textAlign: "center" },
  description: { ...text.t7, textAlign: "center" },
  action: { marginTop: spacing.md },
});
