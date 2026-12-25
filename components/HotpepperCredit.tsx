// 핫페퍼 그루메 사진 출처 — 약관(이용 안내 「クレジット表示について」): 사진에는 「画像提供：ホットペッパー グルメ」,
// API를 쓰는 앱에는 "Powered by ホットペッパーグルメ Webサービス"(링크 webservice.recruit.co.jp). 문구를 바꾸면 안 됨.
// (화면 일본어 금지의 예외 — 약관이 정한 표기라 보이는 글자는 그대로. 화면 읽기 이름만 한국어로.)
import React from "react";
import { Linking, Pressable, StyleSheet } from "react-native";
import Text from "@/components/ui/Text";
import { HOTPEPPER_CREDIT, HOTPEPPER_POWERED, HOTPEPPER_SITE } from "@/hooks/useHotpepperPhotos";
import { fine, ui } from "@/styles/foundation";
import { spacing } from "@/styles/spacing";

// 화면 읽기 프로그램용 — 예전엔 일본어 "Powered by …" 한 줄만 읽혀 무엇을 누르는지 알기 어려웠음
export const HOTPEPPER_A11Y_LABEL = "사진 제공 핫페퍼 그루메, 웹서비스 안내 열기";
export const HOTPEPPER_A11Y_HINT = "브라우저에서 열려요";

export function HotpepperCredit() {
  // 브라우저를 못 열어도(기기에 없음 등) 처리 안 된 거부 경고가 뜨지 않게 삼킴 — 출처 줄이라 알릴 만큼 중요하지 않음
  const open = () => {
    Linking.openURL(HOTPEPPER_SITE).catch(() => {});
  };
  return (
    <Pressable
      style={({ pressed }) => [s.box, pressed && s.pressed]}
      onPress={open}
      accessibilityRole="link"
      accessibilityLabel={HOTPEPPER_A11Y_LABEL}
      accessibilityHint={HOTPEPPER_A11Y_HINT}
      testID="hotpepper-credit"
    >
      <Text style={s.text}>{HOTPEPPER_CREDIT}</Text>
      <Text style={s.text}>{HOTPEPPER_POWERED}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  // 글자 두 줄(15×2)만으로는 44가 안 될 수 있어 최소 높이를 박아 둠(누르는 범위 44 기준).
  // 화면 너비 전체가 눌리던 것을 글자 폭 + 좌우 여백으로 줄여(alignSelf) 옆 빈 곳을 잘못 눌러 브라우저가 뜨지 않게.
  box: {
    alignSelf: "center",
    alignItems: "center",
    justifyContent: "center",
    minHeight: 44,
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.lg,
    gap: spacing.xxs,
  },
  pressed: { opacity: 0.6 },
  text: { ...fine.note, color: ui.sub },
});
