import React from "react";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import SettingsScreen from "../screens/settings/SettingsScreen";
import MyProfileScreen from "../screens/settings/MyProfileScreen";
import NoticeScreen from "../screens/settings/NoticeScreen";
import SupportScreen from "../screens/settings/SupportScreen";
import PolicyScreen from "../screens/settings/PolicyScreen";
import NoticeDetailScreen from "../screens/settings/NoticeDetailScreen";
import ProfileEditScreen from "../screens/settings/ProfileEditScreen";
import NotificationSettingsScreen from "../screens/settings/NotificationSettingsScreen";
import EmergencyContactsScreen from "../screens/settings/EmergencyContactsScreen";

export type SettingsStackParamList = {
  MyProfileScreen: undefined;
  SettingsScreen: undefined;
  ProfileEditScreen: undefined;
  NotificationSettingsScreen: undefined;
  NoticeScreen: undefined;
  SupportScreen: undefined;
  PolicyScreen: { doc?: "terms" | "privacy" } | undefined;
  NoticeDetailScreen: { notice: { id: string; title: string; createdAt: string; content?: string } };
  EmergencyContactsScreen: undefined;
};

const Stack = createNativeStackNavigator<SettingsStackParamList>();

export default function SettingsStackNavigator() {
  return (
    <Stack.Navigator
      screenOptions={{
      headerShown: false, // ✅ 모든 화면의 기본 헤더 비활성화
    }}>
      {/* ✅ 루트 화면 추가 */}
      {/* 정보 구조 B(내 정보 선택지 2 프로필형): 첫 화면은 내 프로필, 설정 목록은 톱니로 */}
      <Stack.Screen name="MyProfileScreen" component={MyProfileScreen} />
      <Stack.Screen name="SettingsScreen" component={SettingsScreen} />
      <Stack.Screen name="NotificationSettingsScreen" component={NotificationSettingsScreen} />
      <Stack.Screen
        name="NoticeScreen" 
        component={NoticeScreen} 
        // options={{ title: "공지" }} 
      />
      <Stack.Screen
        name="ProfileEditScreen"
        component={ProfileEditScreen}
      />
      <Stack.Screen 
        name="NoticeDetailScreen" 
        component={NoticeDetailScreen} 
        // options={{ title: "서비스 약관" }} 
      />
      <Stack.Screen 
        name="SupportScreen" 
        component={SupportScreen} 
        // options={{ title: "고객센터" }} 
      />
      <Stack.Screen
        name="PolicyScreen"
        component={PolicyScreen}
        // options={{ title: "서비스 약관" }}
      />
      <Stack.Screen name="EmergencyContactsScreen" component={EmergencyContactsScreen} />
    </Stack.Navigator>
  );
}