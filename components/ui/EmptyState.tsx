import { View, StyleSheet } from "react-native";
import Text from "@/components/ui/Text";
import { Ionicons } from "@expo/vector-icons";
import { spacing } from "@/styles";
import { rhythm, text, ui } from "@/styles/foundation";
import { Asset, Button } from "@/components/kit";

type Props = {
  icon?: React.ComponentProps<typeof Ionicons>["name"];
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  /** 지도 시트처럼 좁은 곳: 위아래 여백을 줄이고 세로로 늘리지 않음 */
  compact?: boolean;
};

// 아이콘 칸 크기 — 줄 목록 Asset(40)보다 한 단계 크게, 화면 가운데 하나뿐이라 눈이 먼저 가는 자리
const ASSET = 56;

// 데이터가 없거나(empty) 요청이 실패했을 때(error) 공통으로 쓰는 안내 화면.
// 디자인 시스템 v2(design-system-v2.md 10절): 빈 화면·오류는 전부 이 부품 하나 — 아이콘 하나 + 제목 t5 + 한 줄 t7 + 버튼 하나.
// 문구 틀: 빈 것 "아직 ~이 없어요" + 할 일, 오류 "불러오지 못했어요" + "다시 시도". 화면마다 글자 한 줄로 따로 만들던 것(11곳)을 이걸로 모음.
// 2026-12-25 깎기(토스 강하게): 연회색 맨 글리프(neutral300, 흰 바탕에서 거의 안 보임) → 다른 화면처럼 회색 칸(kit Asset) + 글리프.
// 버튼은 연빨강 면 + 빨강 글자(ui Button secondary)였는데, 빈 화면은 "정말 강조할 버튼"이 아니라 색을 빼고 kit Button weak(회색 면) s로.
// 간격은 아이콘↔제목 16, 제목↔설명 xs, 설명↔버튼 block(24)으로 덩어리(아이콘·글자 / 버튼)를 나눔.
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
      <Asset icon={icon} size={ASSET} color={ui.sub} />
      <Text style={styles.title}>{title}</Text>
      {description ? <Text style={styles.description}>{description}</Text> : null}
      {actionLabel && onAction ? (
        <Button label={actionLabel} onPress={onAction} variant="weak" size="s" outerStyle={styles.action} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: ui.gutter,
    paddingVertical: spacing.xxxl,
  },
  compact: { flex: 0, paddingVertical: spacing.xl },
  title: { ...text.t5, marginTop: spacing.lg, textAlign: "center" },
  description: { ...text.t7, marginTop: spacing.xs, textAlign: "center" },
  action: { marginTop: rhythm.block },
});
