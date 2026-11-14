import React from "react";
import { Image, StyleSheet, View } from "react-native";
import Text from "@/components/ui/Text";
import { brand, text, ui } from "@/styles/foundation";

// 스플래시 로고와 한 줄 소개 — 네이티브 스플래시(app.config)·인트로·로그인이 같은 그림·크기·자리를 쓴다.
// 화면마다 따로 그리면 전환 순간 로고가 튀어서 한 곳에 둠.
const SPLASH = require("@/assets/brand/splash.png");

// 화면 정중앙에 로고, 그 바로 아래 소개. 부모가 화면 전체(absoluteFill)일 때 스플래시와 같은 자리가 됨
export function SplashMark({ children }: { children?: React.ReactNode }) {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <View style={s.center}>
        <Image source={SPLASH} style={s.logo} />
      </View>
      <View style={s.below}>{children}</View>
    </View>
  );
}

export function Tagline() {
  return <Text style={s.tagline}>{brand.tagline}</Text>;
}

const s = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  logo: { width: brand.splashSize, height: brand.splashSize, resizeMode: "contain" },
  // 로고 그림 안 글자 아랫선이 중심에서 약 +34 → 그 아래 16
  below: { position: "absolute", left: 0, right: 0, top: "50%", marginTop: brand.splashSize / 4, alignItems: "center" },
  tagline: { ...text.t6, color: ui.sub },
});
