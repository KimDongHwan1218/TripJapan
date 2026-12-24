import React, { useEffect, useRef } from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { useNavigation } from "@react-navigation/native";
import Text from "@/components/ui/Text";
import { useAuth } from "@/contexts/AuthContext";
import { FadeUp, Tip } from "@/components/kit";
import { SplashMark, Tagline } from "@/components/Brand";
import { brand, motion, text, ui } from "@/styles/foundation";
import { spacing } from "@/styles/spacing";
import KakaoLoginButton from "./components/KakaoLogin";
import GoogleLoginButton from "./components/GoogleLogin";

// 로그인 — 스플래시 로고가 그 자리에서 위로 올라가고(brand.loginLift) 버튼 덩어리가 아래에서 올라옴(motion.hero).
// 토스·마이리얼트립처럼 로그인 화면에서 설명을 늘어놓지 않는다. 카카오가 주 버튼(+ Tip), Google은 line, 약관 t7 한 줄.
// 부품·값은 전부 kit·Brand·foundation — 이 파일에서 새 값을 정하지 않음(2026-11-14 사용자 "주먹구구식은 안 돼").
// 지난 화면들: mp4 배경(회색 화면)·약관 잘림 → 큰 제목 + 기능 목록(어색) → 지금.
export default function LoginScreen() {
  const { login } = useAuth();
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const lift = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(lift, { toValue: 1, duration: motion.hero.duration, delay: motion.hero.delay, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [lift]);

  const handleSuccess = (data: { user: any; accessToken: string; refreshToken: string }) => {
    login({ user: data.user, accessToken: data.accessToken, refreshToken: data.refreshToken });
  };

  return (
    <View style={s.screen}>
      <StatusBar style="dark" />
      <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ translateY: lift.interpolate({ inputRange: [0, 1], outputRange: [0, -brand.loginLift] }) }] }]} pointerEvents="none">
        <SplashMark>
          <FadeUp preset="hero">
            <Tagline />
          </FadeUp>
        </SplashMark>
      </Animated.View>

      <FadeUp preset="hero" style={[s.bottom, { paddingBottom: insets.bottom + spacing.xl }]}>
        {/* 말풍선은 카카오 버튼에 붙여 한 덩어리로 — 버튼 사이 gap(8)이 말풍선 아래에도 들어가 어느 버튼 말인지 흐렸음 */}
        <View style={s.tipGroup}>
          <Tip label="3초 만에 시작해요" />
          <KakaoLoginButton onSuccess={handleSuccess} />
        </View>
        <GoogleLoginButton onSuccess={handleSuccess} />
        <Text style={s.terms}>
          시작하면{" "}
          <Text style={s.termsLink} onPress={() => navigation.navigate("Policy")} accessibilityRole="link">
            이용약관과 개인정보처리방침
          </Text>
          에 동의하게 돼요
        </Text>
      </FadeUp>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: ui.page },
  // 버튼 사이 8(국내 앱 버튼 쌓기 간격), 화면 아래 여백은 안전영역 + 24 — 16이면 약관 줄이 제스처 바에 붙어 보였음
  bottom: { position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: ui.gutter, gap: spacing.sm },
  // 말풍선 꼬리(45도 돌린 네모)가 버튼에 먹히지 않을 만큼만 2
  tipGroup: { gap: spacing.xxs },
  // 약관은 버튼 덩어리와 한 칸 떨어진 보조 문구 — 위 8(gap) + 8 = 16. 4였을 땐 Google 버튼 설명처럼 붙어 읽혔음
  terms: { ...text.t7, textAlign: "center", marginTop: spacing.sm },
  termsLink: { textDecorationLine: "underline" }, // 눌러서 읽을 수 있다는 표시만(색·크기는 문장과 같게)
});
