import React, { useEffect, useState } from "react";
import { Modal, Pressable, StyleSheet, View } from "react-native";
import { Press } from "@/components/kit";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Text from "@/components/ui/Text";
import { colors, radius, spacing } from "@/styles";
import { text, tabular } from "@/styles/foundation";
import TimeWheelPicker from "./TimeWheelPicker";

// 일정 시간 고르기 — 일정 추가 카드와 일정 줄에서 같이 씀(2026-11-14 사용자 "일정 추가할 때 시간도").
// 시간은 선택 사항이라 "시간 없음"도 둔다. 서버는 일정을 시간순으로 돌려줌.
type Props = {
  visible: boolean;
  title: string;
  value: string | null; // "HH:MM" 또는 없음
  onClose: () => void;
  onSave: (time: string | null) => void;
};

export default function TimeSheet({ visible, title, value, onClose, onSave }: Props) {
  const insets = useSafeAreaInsets();
  const [v, setV] = useState(value ?? "10:00");
  useEffect(() => {
    if (visible) setV(value ?? "10:00");
  }, [visible, value]);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={s.back} onPress={onClose} accessibilityRole="button" accessibilityLabel="닫기" />
      <View style={[s.sheet, { paddingBottom: insets.bottom + spacing.lg }]}>
        <Text style={text.t4} accessibilityRole="header">{title}</Text>
        <View style={s.wheel}>
          <TimeWheelPicker value={v} onChange={setV} />
        </View>
        <View style={s.btns}>
          <Press outerStyle={s.btnOuter} style={[s.btn, s.weak]} onPress={() => onSave(null)}>
            <Text style={[text.t5, { color: colors.textSecondary }]}>시간 없음</Text>
          </Press>
          <Press outerStyle={s.btnOuter} style={[s.btn, s.fill]} onPress={() => onSave(v)} accessibilityLabel={`${Number(v.slice(0, 2))}시 ${Number(v.slice(3, 5))}분으로 저장`}>
            <Text style={[text.t5, tabular, { color: colors.textWhite }]}>{v} 저장</Text>
          </Press>
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  back: { flex: 1, backgroundColor: "rgba(0,0,0,0.4)" },
  sheet: { backgroundColor: colors.surface, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, paddingTop: spacing.xl, paddingHorizontal: spacing.gutter, gap: spacing.lg },
  wheel: { alignItems: "center" },
  btns: { flexDirection: "row", gap: spacing.sm },
  btnOuter: { flex: 1 }, // Press의 style은 안쪽 박스라 flex는 바깥에
  btn: { height: 52, borderRadius: radius.md, borderCurve: "continuous", alignItems: "center", justifyContent: "center" },
  weak: { backgroundColor: colors.neutral100 },
  fill: { backgroundColor: colors.primary },
});
