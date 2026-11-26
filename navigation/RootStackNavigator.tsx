import React, { useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { useAuth } from "@/contexts/AuthContext";

import IntroScreen from "../screens/auth/IntroScreen";
import LoginScreen from "../screens/auth/LoginScreen";
import PermissionNoticeScreen from "../screens/auth/PermissionNoticeScreen";
import MainTabs from "./MainTabNavigator";

export type RootStackParamList = {
  Intro: undefined;
  Login: undefined;
  PermissionNotice: undefined;
  MainTabs: undefined;
  // Signup은 소셜 로그인 전환으로 제거됨
};

const Stack = createNativeStackNavigator<RootStackParamList>();

// 접근 권한 안내는 기기마다 처음 한 번(로그인 전). 이미 쓰던 사람도 업데이트 후 한 번 봄
const NOTICE_KEY = "@permission_notice_v1";

export default function RootStackNavigator() {
  const { loading, user } = useAuth();
  const [noticeSeen, setNoticeSeen] = useState<boolean | null>(null);

  useEffect(() => {
    AsyncStorage.getItem(NOTICE_KEY)
      .then((v) => setNoticeSeen(v === "1"))
      .catch(() => setNoticeSeen(true)); // 저장소를 못 읽으면 막지 않음
  }, []);

  const confirmNotice = () => {
    setNoticeSeen(true);
    AsyncStorage.setItem(NOTICE_KEY, "1").catch(() => {});
  };

  return (
    // 인트로 → 메인/로그인 전환을 툭 바뀌는 대신 부드럽게(fade)
    <Stack.Navigator screenOptions={{ headerShown: false, animation: "fade" }}>
      {loading || noticeSeen === null ? (
        // 로그인 여부 확인 중 — 자동 로그인 여부와 무관하게 동일한 인트로 화면을 보여준다
        <Stack.Screen name="Intro" component={IntroScreen} />
      ) : !noticeSeen ? (
        <Stack.Screen name="PermissionNotice">{() => <PermissionNoticeScreen onConfirm={confirmNotice} />}</Stack.Screen>
      ) : user ? (
        // ✅ 로그인 상태
        <Stack.Screen name="MainTabs" component={MainTabs} />
      ) : (
        // ❌ 비로그인 상태
        <>
          <Stack.Screen name="Intro" component={IntroScreen} />
          <Stack.Screen name="Login" component={LoginScreen} />
        </>
      )}
    </Stack.Navigator>
  );
}
