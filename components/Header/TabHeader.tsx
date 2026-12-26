import React from "react";
import { Image, StyleSheet } from "react-native";

// niru 로고 그림. 2026-12-04 앱 이름 niru — 글자로 그리던 tabi 로고 대신 아이콘에서 뽑은 로고 그림(scripts/gen-brand-assets.js).
// 쓰는 곳: kit Top(탭 최상위 화면 머리), 권한 안내 화면.
// 예전엔 이 파일에 탭 공통 헤더(TabHeader, 높이 58·좌우 20)도 있었지만 kit Top으로 바뀐 뒤 아무도 안 불러서 지움(2026-12-26 코드 리뷰).
const LOGO = require("@/assets/brand/logo.png");
// 로고 높이 22는 크기 — 글자 높이가 예전 tabi 글자(18px)와 비슷. 원본 비율 912×390
const LOGO_HEIGHT = 22;

export function TabiLogo() {
  return <Image source={LOGO} style={styles.logo} accessibilityLabel="niru" />;
}

const styles = StyleSheet.create({
  logo: { height: LOGO_HEIGHT, width: LOGO_HEIGHT * (912 / 390), resizeMode: "contain" },
});
