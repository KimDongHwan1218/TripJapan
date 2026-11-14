import React from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import Text from "@/components/ui/Text";
import { useAuth } from "@/contexts/AuthContext";
import { Asset } from "@/components/kit";
import { TabiLogo } from "@/components/Header/TabHeader";
import { text, ui } from "@/styles/foundation";
import { tones } from "@/styles/tones";
import KakaoLoginButton from "./components/KakaoLogin";
import GoogleLoginButton from "./components/GoogleLogin";

// 로그인 — 앱의 기본 디자인(흰 바탕, 큰 제목, 연한 회색 칸 아이콘)과 같게.
// 예전 화면(2026-11-14 사용자 "디자인 시스템과 안 맞고 비율·구조가 어색, 이용약관도 잘림"):
// - 배경으로 mp4를 ImageBackground에 넣어 영상이 안 나오고 회색 + 검은 막만 보였음
// - react-native SafeAreaView는 안드로이드에서 여백을 안 줘서 위아래 위치가 기기마다 달랐음
// - 약관 12px에 행간 14라 글자 아래가 잘렸음
const FEATURES: { icon: React.ComponentProps<typeof Asset>["icon"]; tone: keyof typeof tones; title: string; sub: string }[] = [
  { icon: "map", tone: "blue", title: "지도로 보는 여행 일정", sub: "날짜별 장소와 이동 시간을 한눈에" },
  { icon: "restaurant", tone: "orange", title: "현지 장소 찾기", sub: "관광지·맛집·카페, 코인락커까지" },
  { icon: "language", tone: "green", title: "번역과 여행 정보", sub: "번역, 날씨, 환율, 여행 경보" },
];

export default function LoginScreen() {
  const { login } = useAuth();
  const insets = useSafeAreaInsets();

  const handleSuccess = (data: { user: any; accessToken: string; refreshToken: string }) => {
    login({ user: data.user, accessToken: data.accessToken, refreshToken: data.refreshToken });
  };

  return (
    <View style={[s.screen, { paddingTop: insets.top }]}>
      <StatusBar style="dark" />
      <ScrollView contentContainerStyle={s.body} showsVerticalScrollIndicator={false} bounces={false}>
        <View style={s.logo}>
          <TabiLogo />
        </View>
        <Text style={text.t1}>일본 여행,{"\n"}타비 하나로 준비해요</Text>
        <View style={s.features}>
          {FEATURES.map((f) => (
            <View key={f.title} style={s.feature}>
              <Asset icon={f.icon} color={tones[f.tone].fg} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={text.t5}>{f.title}</Text>
                <Text style={text.t7}>{f.sub}</Text>
              </View>
            </View>
          ))}
        </View>
      </ScrollView>

      <View style={[s.bottom, { paddingBottom: insets.bottom + 16 }]}>
        <KakaoLoginButton onSuccess={handleSuccess} />
        <GoogleLoginButton onSuccess={handleSuccess} />
        <Text style={s.terms}>로그인하면 서비스 이용약관과 개인정보처리방침에{"\n"}동의한 것으로 봐요.</Text>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: ui.page },
  body: { paddingHorizontal: ui.gutter, paddingTop: 24, paddingBottom: 24 },
  logo: { marginBottom: 32 },
  features: { marginTop: 40, gap: 20 },
  feature: { flexDirection: "row", alignItems: "center", gap: 14 },
  bottom: { paddingHorizontal: ui.gutter, paddingTop: 12, gap: 10, backgroundColor: ui.page },
  terms: { ...text.t7, textAlign: "center", marginTop: 6 },
});
