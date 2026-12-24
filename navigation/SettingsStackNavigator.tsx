import React from "react";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import SettingsScreen from "../screens/settings/SettingsScreen";
import NoticeScreen from "../screens/settings/NoticeScreen";
import SupportScreen from "../screens/settings/SupportScreen";
import PolicyScreen from "../screens/settings/PolicyScreen";
import NoticeDetailScreen from "../screens/settings/NoticeDetailScreen";
import ProfileEditScreen from "../screens/settings/ProfileEditScreen";
import NotificationSettingsScreen from "../screens/settings/NotificationSettingsScreen";
import EmergencyContactsScreen from "../screens/settings/EmergencyContactsScreen";

// 약관 화면 params — 설정 스택("PolicyScreen")과 로그인 전 RootStack("Policy") 두 곳에 같은 화면이 붙어 있어 한 곳에 둠
export type PolicyParams = { doc?: "terms" | "privacy" } | undefined;

export type SettingsStackParamList = {
  SettingsScreen: undefined;
  ProfileEditScreen: undefined;
  NotificationSettingsScreen: undefined;
  NoticeScreen: undefined;
  SupportScreen: undefined;
  PolicyScreen: PolicyParams;
  NoticeDetailScreen: { notice: { id: string; title: string; createdAt: string; content?: string } };
  EmergencyContactsScreen: undefined;
};

const Stack = createNativeStackNavigator<SettingsStackParamList>();

export default function SettingsStackNavigator() {
  return (
    // 화면마다 위 바를 직접 그림(SubTop) → 기본 헤더는 모두 끔
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="SettingsScreen" component={SettingsScreen} />
      <Stack.Screen name="NotificationSettingsScreen" component={NotificationSettingsScreen} />
      <Stack.Screen name="NoticeScreen" component={NoticeScreen} />
      <Stack.Screen name="ProfileEditScreen" component={ProfileEditScreen} />
      <Stack.Screen name="NoticeDetailScreen" component={NoticeDetailScreen} />
      <Stack.Screen name="SupportScreen" component={SupportScreen} />
      <Stack.Screen name="PolicyScreen" component={PolicyScreen} />
      <Stack.Screen name="EmergencyContactsScreen" component={EmergencyContactsScreen} />
    </Stack.Navigator>
  );
}
