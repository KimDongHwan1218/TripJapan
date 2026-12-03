import React from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import Text from "@/components/ui/Text";
import { Asset, BottomCTA, Button, kit } from "@/components/kit";
import { TabiLogo } from "@/components/Header/TabHeader";
import { iconSize, text, ui } from "@/styles/foundation";

// 앱 접근 권한 안내(처음 설치 때 한 번). 국내 앱은 필수·선택 접근 권한을 먼저 알려야 함(정보통신망법 22조의2).
// 모양은 마디아 컨펌 영상(2026-11-26)의 "고친 뒤": 카드로 묶지 않고 한 화면에 다, 제목 왼쪽 정렬 + 구분선, 아이콘은 한 톤(잉크).
// 실제 허용은 각 기능을 처음 쓸 때 시스템 창으로 물음 — 여기서는 알리기만 한다.
export type PermissionItem = { icon: keyof typeof Ionicons.glyphMap; name: string; use: string };

export default function PermissionNoticeView({ items, onConfirm }: { items: PermissionItem[]; onConfirm: () => void }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: ui.page }}>
      <StatusBar style="dark" />
      <ScrollView contentContainerStyle={[s.body, { paddingTop: insets.top + 40 }]} showsVerticalScrollIndicator={false}>
        {/* 로고는 글자 폭만큼만 — 줄 전체로 늘어나면 빨간 점이 오른쪽 끝으로 감 */}
        <View style={{ alignSelf: "flex-start" }}>
          <TabiLogo />
        </View>
        <Text style={[text.t3, { marginTop: 16 }]}>{"여행을 편하게 준비하도록\n이런 권한을 쓸 수 있어요"}</Text>
        <View style={s.line} />

        <Text style={text.t5}>필수 접근 권한</Text>
        <Text style={[text.t6, { color: ui.sub, marginTop: 4 }]}>없어요</Text>

        <Text style={[text.t5, { marginTop: 28 }]}>선택 접근 권한</Text>
        <View style={{ gap: 20, marginTop: 16 }}>
          {items.map((it) => (
            <View key={it.name} style={s.row}>
              <Asset icon={it.icon} color={ui.ink} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[text.t6, { color: ui.ink, fontWeight: "600" }]}>{it.name}</Text>
                <Text style={text.t7}>{it.use}</Text>
              </View>
            </View>
          ))}
        </View>

        <View style={s.line} />
        <View style={s.note}>
          <Ionicons name="information-circle-outline" size={iconSize.s} color={ui.sub} style={{ marginTop: 2 }} />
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
  body: { paddingHorizontal: kit.gutter, paddingBottom: 120 },
  line: { height: 1, backgroundColor: ui.line, marginVertical: 24 },
  row: { flexDirection: "row", alignItems: "center", gap: 14 },
  note: { flexDirection: "row", gap: 6 },
});
