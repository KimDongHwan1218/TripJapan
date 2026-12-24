import React from "react";
import { StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Text from "@/components/ui/Text";
import { Press } from "@/components/kit";
import { corner, fine, iconSize, tabular, text, ui } from "@/styles/foundation";
import { spacing } from "@/styles/spacing";
import { radius } from "@/styles/radius";
import { colors } from "@/styles/colors";
import { formatCount } from "@/utils/format";

// 알찬 목록 카드 — niru 웹사이트(성지 지도·코인락커 검색기)의 카드를 앱 글자 규칙(t5·t7·t8)으로 옮긴 것(2026-12-24 사용자).
// 회색 바탕 위 흰 카드 + 얇은 테두리, 무색 선 아이콘이 붙은 정보 줄. 빨강은 '고른 카드'의 테두리와 개수 숫자에만.
export type InfoLine = { icon: keyof typeof Ionicons.glyphMap; text: string };

export function InfoLines({ lines, numberOfLines = 1 }: { lines: InfoLine[]; numberOfLines?: number }) {
  return (
    <>
      {lines.map((l) => (
        <View key={`${l.icon}${l.text}`} style={s.line}>
          <Ionicons name={l.icon} size={iconSize.s} color={ui.sub} style={s.lineIcon} />
          <Text style={[text.t7, tabular, s.grow]} numberOfLines={numberOfLines}>{l.text}</Text>
        </View>
      ))}
    </>
  );
}

// 무색 딱지("개찰구 밖"·"카드 결제") — 빨간 딱지(인기)와 달리 사실 정보라 회색
export function Tags({ labels }: { labels: string[] }) {
  if (!labels.length) return null;
  return (
    <View style={s.tags}>
      {labels.map((l) => (
        <View key={l} style={s.tag}>
          <Text style={s.tagText}>{l}</Text>
        </View>
      ))}
    </View>
  );
}

export function InfoCard({
  left,
  right,
  selected,
  compact,
  onPress,
  accessibilityLabel,
  testID,
  children,
  footer,
}: {
  left?: React.ReactNode;
  right?: React.ReactNode;
  selected?: boolean;
  /** 이름 + 한 줄뿐인 카드(작품 목록) — 여백을 줄이고 가운데로 맞춰 한 화면에 더 많이 */
  compact?: boolean;
  onPress?: () => void;
  accessibilityLabel?: string;
  testID?: string;
  children: React.ReactNode;
  /** 고른 카드 아래에 펼쳐지는 것(행동 버튼 등) — 카드 누름과 겹치지 않게 누르는 칸 밖에 둠 */
  footer?: React.ReactNode;
}) {
  return (
    <View style={[s.card, selected && s.cardOn]}>
      <Press onPress={onPress} scaleTo={0.985} style={[s.row, compact && s.rowCompact]} selected={selected} accessibilityLabel={accessibilityLabel} testID={testID}>
        {left}
        <View style={s.body}>{children}</View>
        {right}
      </Press>
      {footer ? <View style={s.footer}>{footer}</View> : null}
    </View>
  );
}

// "도쿄 코인락커 7" — 개수만 빨강(웹사이트 목록 제목)
export function CountTitle({ title, count, right }: { title: string; count?: string | number | null; right?: React.ReactNode }) {
  return (
    <View style={s.countRow}>
      <Text style={[text.t5, s.grow]} numberOfLines={1}>
        {title}
        {count != null && count !== "" ? <Text style={[text.t5, tabular, { color: ui.red }]}>{` ${count}`}</Text> : null}
      </Text>
      {right}
    </View>
  );
}

// 숫자로 안내하는 배너("7 도시 · 1,170 락커"). 그림 없이 진한 바탕 + 숫자 알약.
// title이 없으면 지도 위에 얹는 얇은 한 줄. 숫자는 서버가 센 실제 값만 넣는다.
export type Stat = { value: number; label: string };
export function StatBanner({ title, sub, stats }: { title?: string; sub?: string; stats: Stat[] }) {
  const shown = stats.filter((x) => x.value > 0);
  if (!title && !shown.length) return null;
  return (
    <View style={title ? s.banner : s.strip}>
      {title ? <Text style={[text.t4, { color: colors.textInverse }]}>{title}</Text> : null}
      {sub ? <Text style={[title ? text.t7 : text.t8, s.bannerSub, !title && s.grow]} numberOfLines={title ? 2 : 1}>{sub}</Text> : null}
      {shown.length ? (
        <View style={[s.stats, title ? s.statsGap : null]}>
          {shown.map((x) => (
            <View key={x.label} style={s.stat}>
              <Text style={[text.t8, tabular, s.statText]}>
                <Text style={[text.t8, tabular, s.statNum]}>{formatCount(x.value)}</Text> {x.label}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  card: { borderRadius: corner.control, borderWidth: 1.5, borderColor: ui.line, backgroundColor: ui.page },
  cardOn: { borderColor: ui.red },
  row: { flexDirection: "row", alignItems: "flex-start", gap: spacing.md, padding: spacing.md },
  rowCompact: { alignItems: "center", padding: spacing.sm },
  body: { flex: 1, minWidth: 0, gap: spacing.xxs },
  footer: { paddingHorizontal: spacing.md, paddingBottom: spacing.md, gap: spacing.sm },
  grow: { flex: 1, minWidth: 0 },
  line: { flexDirection: "row", alignItems: "flex-start", gap: spacing.xs },
  lineIcon: { marginTop: spacing.xxs },
  tags: { flexDirection: "row", flexWrap: "wrap", gap: spacing.xs, marginTop: spacing.xxs },
  tag: { paddingHorizontal: spacing.xs + spacing.xxs, paddingVertical: 1, borderRadius: radius.xs, backgroundColor: ui.tint },
  tagText: { ...fine.note, fontWeight: text.t5.fontWeight, color: ui.body },
  countRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  banner: { borderRadius: corner.control, backgroundColor: ui.ink, padding: spacing.lg },
  strip: { flexDirection: "row", alignItems: "center", gap: spacing.sm, backgroundColor: ui.ink, paddingHorizontal: ui.gutter, paddingVertical: spacing.sm },
  bannerSub: { color: colors.textInverse, opacity: 0.8 },
  stats: { flexDirection: "row", flexWrap: "wrap", gap: spacing.xs },
  statsGap: { marginTop: spacing.md },
  stat: { paddingHorizontal: spacing.sm, paddingVertical: spacing.xxs, borderRadius: radius.sm, backgroundColor: colors.glass },
  statText: { color: colors.textInverse, fontWeight: text.t6.fontWeight },
  statNum: { color: colors.textInverse, fontWeight: text.t1.fontWeight },
});
