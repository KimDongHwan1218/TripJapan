import React, { useEffect, useRef } from "react";
import { Animated, Easing, Image, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import Text from "@/components/ui/Text";
import { useAuth } from "@/contexts/AuthContext";
import { text, ui } from "@/styles/foundation";
import KakaoLoginButton from "./components/KakaoLogin";
import GoogleLoginButton from "./components/GoogleLogin";

// 로그인 — 토스·마이리얼트립처럼 스플래시 로고가 그 자리에 그대로 있고 버튼만 아래에서 올라옴.
// 로고는 인트로(IntroScreen)·네이티브 스플래시와 같은 이미지·크기·위치(화면 정중앙)라 전환이 이어져 보인다.
// 카카오가 주 버튼(국내 여행 앱 공통), 구글은 보조. 약관은 한 줄.
// 이전 시안(2026-11-14)은 큰 제목 + 기능 3줄 목록이라 "완전 이상"(사용자) — 로그인 화면에서 설명을 늘어놓지 않는다.
// 그 전 화면: mp4를 ImageBackground에 넣어 회색 화면, RN SafeAreaView는 안드로이드 여백 없음, 약관 행간 14로 잘림.
const SPLASH = require("@/assets/brand/splash.png");
const LOGO_SIZE = 200; // app.config imageWidth, IntroScreen과 같게

export default function LoginScreen() {
  const { login } = useAuth();
  const insets = useSafeAreaInsets();
  const rise = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(rise, { toValue: 1, duration: 420, delay: 120, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [rise]);

  const handleSuccess = (data: { user: any; accessToken: string; refreshToken: string }) => {
    login({ user: data.user, accessToken: data.accessToken, refreshToken: data.refreshToken });
  };

  const fadeUp = (dy: number) => ({ opacity: rise, transform: [{ translateY: rise.interpolate({ inputRange: [0, 1], outputRange: [dy, 0] }) }] });

  return (
    <View style={s.screen}>
      <StatusBar style="dark" />
      {/* 로고: 인트로와 같은 자리. 한 줄 소개는 로고 바로 아래 */}
      {/* 스플래시 자리(정중앙)에서 시작해 위로 조금 올라감 — 정중앙에 두면 위가 비고 버튼과 붙어 보였음 */}
      <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ translateY: rise.interpolate({ inputRange: [0, 1], outputRange: [0, -90] }) }] }]} pointerEvents="none">
        <View style={s.center}>
          <Image source={SPLASH} style={s.logo} />
        </View>
        <Animated.View style={[s.taglineWrap, fadeUp(6)]}>
          <Text style={s.tagline}>일본 여행, 타비 하나로</Text>
        </Animated.View>
      </Animated.View>

      <Animated.View style={[s.bottom, { paddingBottom: insets.bottom + 20 }, fadeUp(24)]}>
        <View style={s.bubbleWrap}>
          <View style={s.bubble}>
            <Text style={s.bubbleText}>3초 만에 시작해요</Text>
          </View>
          <View style={s.bubbleTail} />
        </View>
        <KakaoLoginButton onSuccess={handleSuccess} />
        <GoogleLoginButton onSuccess={handleSuccess} />
        <Text style={s.terms}>시작하면 이용약관과 개인정보처리방침에 동의하게 돼요</Text>
      </Animated.View>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: ui.page },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  logo: { width: LOGO_SIZE, height: LOGO_SIZE, resizeMode: "contain" },
  // 로고 그림(200) 안 글자 아래 끝이 중심에서 약 +34 → 그 아래 16
  taglineWrap: { position: "absolute", left: 0, right: 0, top: "50%", marginTop: 50, alignItems: "center" },
  tagline: { ...text.t6, color: ui.sub },
  bottom: { position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: ui.gutter, gap: 10 },
  bubbleWrap: { alignItems: "center", marginBottom: -2 },
  bubble: { paddingHorizontal: 12, height: 30, justifyContent: "center", borderRadius: 15, backgroundColor: ui.ink },
  bubbleText: { ...text.t8, color: "#FFFFFF" },
  bubbleTail: { width: 10, height: 10, backgroundColor: ui.ink, transform: [{ rotate: "45deg" }], marginTop: -6 },
  terms: { ...text.t8, fontWeight: "400", color: ui.sub, textAlign: "center", marginTop: 6 },
});
