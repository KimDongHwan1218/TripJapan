// 핫페퍼 그루메 사진 출처 — 약관(이용 안내 「クレジット表示について」): 사진에는 「画像提供：ホットペッパー グルメ」,
// API를 쓰는 앱에는 "Powered by ホットペッパーグルメ Webサービス"(링크 webservice.recruit.co.jp). 문구를 바꾸면 안 됨.
import React from "react";
import { Linking, Pressable, StyleSheet } from "react-native";
import Text from "@/components/ui/Text";
import { HOTPEPPER_CREDIT, HOTPEPPER_POWERED, HOTPEPPER_SITE } from "@/hooks/useHotpepperPhotos";
import { ui } from "@/styles/foundation";
import { spacing } from "@/styles/spacing";

export function HotpepperCredit() {
  return (
    <Pressable style={s.box} onPress={() => Linking.openURL(HOTPEPPER_SITE)} accessibilityRole="link" accessibilityLabel={HOTPEPPER_POWERED}>
      <Text style={s.text}>{HOTPEPPER_CREDIT}</Text>
      <Text style={s.text}>{HOTPEPPER_POWERED}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  box: { alignItems: "center", paddingVertical: spacing.lg, gap: 2 },
  text: { fontSize: 11, lineHeight: 15, color: ui.sub },
});
