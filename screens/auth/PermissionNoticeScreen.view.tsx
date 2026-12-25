import React from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import Text from "@/components/ui/Text";
import { Asset, BottomCTA, Button, CTA_HEIGHT, kit } from "@/components/kit";
import { TabiLogo } from "@/components/Header/TabHeader";
import { corner, iconSize, rhythm, text, ui } from "@/styles/foundation";
import { spacing } from "@/styles/spacing";

// 앱 접근 권한 안내(처음 설치 때 한 번). 국내 앱은 필수·선택 접근 권한을 먼저 알려야 함(정보통신망법 22조의2).
// 모양은 마디아 컨펌 영상(2026-11-26)의 "고친 뒤": 카드로 묶지 않고 한 화면에 다, 제목 왼쪽 정렬 + 구분선, 아이콘은 한 톤(잉크).
// 실제 허용은 각 기능을 처음 쓸 때 시스템 창으로 물음 — 여기서는 알리기만 한다.
export type PermissionItem = { icon: keyof typeof Ionicons.glyphMap; name: string; use: string };

// 2026-12-25 디자인 깎기(design-trim-permission):
// - 간격 손 숫자(40·28·24·20·14·120)를 rhythm·spacing 토큰으로. 구역 사이는 block 하나로 맞춤(28과 24가 섞여 있었음).
// - '필수 접근 권한 / 없어요'는 두 줄 → 한 줄(이름 왼쪽, 없어요 오른쪽). 내용이 한 단어라 줄을 따로 쓸 이유가 없음.
// - 권한 이름 t6(14)·쓰임 t7(13)은 1px 차이라 위계가 안 보였음 → 이름 t5(16). 마디아 기준 제목–본문 최소 2px(DESIGN.md).
// - 맨 아래 안내는 구분선 + 회색 글자 → 연한 회색 면(ui.tint) 안으로. 목록과 '알아 두면 좋은 말'이 갈려 보이게(토스 안내 상자).
export default function PermissionNoticeView({ items, onConfirm }: { items: PermissionItem[]; onConfirm: () => void }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: ui.page }}>
      <StatusBar style="dark" />
      <ScrollView contentContainerStyle={[s.body, { paddingTop: insets.top + rhythm.chapter }]} showsVerticalScrollIndicator={false}>
        {/* 로고는 글자 폭만큼만 — 줄 전체로 늘어나면 빨간 점이 오른쪽 끝으로 감 */}
        <View style={{ alignSelf: "flex-start" }}>
          <TabiLogo />
        </View>
        <Text style={[text.t3, { marginTop: spacing.lg }]} accessibilityRole="header">
          {"여행을 편하게 준비하도록\n이런 권한을 쓸 수 있어요"}
        </Text>
        <View style={s.line} />

        <View style={s.headRow}>
          <Text style={text.t5} accessibilityRole="header">필수 접근 권한</Text>
          <Text style={[text.t6, { color: ui.sub }]}>없어요</Text>
        </View>

        <Text style={[text.t5, { marginTop: rhythm.block }]} accessibilityRole="header">선택 접근 권한</Text>
        <View style={s.list}>
          {items.map((it) => (
            <View key={it.name} style={s.row} accessible accessibilityLabel={`${it.name}, ${it.use}`}>
              <Asset icon={it.icon} color={ui.ink} />
              <View style={s.rowText}>
                <Text style={text.t5}>{it.name}</Text>
                <Text style={text.t7}>{it.use}</Text>
              </View>
            </View>
          ))}
        </View>

        <View style={s.note}>
          <Ionicons name="information-circle-outline" size={iconSize.s} color={ui.sub} style={s.noteIcon} />
          <Text style={[text.t7, { flex: 1 }]}>
            선택 권한은 그 기능을 처음 쓸 때 다시 물어봐요. 허용하지 않아도 다른 기능은 쓸 수 있고, 휴대폰 설정에서 언제든 바꿀 수 있어요.
          </Text>
        </View>
      </ScrollView>
      <BottomCTA safe background={ui.page}>
        <View style={{ flex: 1 }}>
          <Button label="확인" onPress={onConfirm} />
        </View>
      </BottomCTA>
    </View>
  );
}

const s = StyleSheet.create({
  // 아래 여백 = 고정 확인 버튼 높이 + 한 구역 — 마지막 안내 상자가 버튼에 가리지 않게(손 숫자 120 대신)
  body: { paddingHorizontal: kit.gutter, paddingBottom: CTA_HEIGHT + rhythm.block },
  line: { height: 1, backgroundColor: ui.line, marginVertical: rhythm.block },
  headRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  list: { gap: spacing.lg, marginTop: spacing.md },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  rowText: { flex: 1, gap: spacing.xxs },
  note: {
    flexDirection: "row",
    gap: spacing.sm,
    marginTop: rhythm.block,
    padding: spacing.lg,
    borderRadius: corner.control,
    backgroundColor: ui.tint,
  },
  // 글자 줄 높이(19)와 아이콘(16)의 가운데를 맞춤
  noteIcon: { marginTop: spacing.xxs },
});
