import React from "react";
import { View, Image, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, spacing } from "@/styles";
import { ui } from "@/styles/foundation";

// 탭 최상위 화면(검색/일정/설정 등) 공통 헤더 — 타비톡(CommunityScreen) 기준으로 통일.
// bg #FAFAFA, height 58, 좌측 niru 로고 고정, 우측은 화면마다 다른 액션이 붙음.
// 2026-12-04 앱 이름 niru — 글자로 그리던 tabi 로고 대신 아이콘에서 뽑은 로고 그림(scripts/gen-brand-assets.js)
const LOGO = require("@/assets/brand/logo.png");
// 바 높이 58·로고 높이 22는 간격이 아니라 크기 — 니루톡 헤더와 같은 값이라 상수로 한 곳에.
const BAR_HEIGHT = 58;
const LOGO_HEIGHT = 22;

export function TabiLogo() {
  return <Image source={LOGO} style={styles.logo} accessibilityLabel="niru" />;
}

type Props = {
  rightContent?: React.ReactNode;
};

export default function TabHeader({ rightContent }: Props) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.bar, { paddingTop: insets.top, height: BAR_HEIGHT + insets.top }]}>
      <TabiLogo />
      {rightContent ? <View style={styles.right}>{rightContent}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: ui.gutter,
    backgroundColor: colors.background,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
  },
  right: { flexDirection: "row", alignItems: "center", gap: spacing.lg },
  // 원본 비율 912×390 — 높이 22면 글자 높이가 예전 tabi 글자(18px)와 비슷
  logo: { height: LOGO_HEIGHT, width: LOGO_HEIGHT * (912 / 390), resizeMode: "contain" },
});
