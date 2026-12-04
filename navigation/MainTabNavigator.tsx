import React from "react";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { StyleSheet } from "react-native";
import Text from "@/components/ui/Text";
import { StatusBar } from "expo-status-bar";
import { Ionicons } from "@expo/vector-icons";

import { getFocusedRouteNameFromRoute, type NavigatorScreenParams } from "@react-navigation/native";
import type { SearchStackParamList } from "./SearchStackNavigator";

import HomeStackNavigator from "./HomeStackNavigator";
import CommunityStackNavigator from "./CommunityStackNavigator";
import SettingsStackNavigator from "./SettingsStackNavigator";
import ScheduleStackNavigator from "./ScheduleStackNavigator";
import SearchStackNavigator from "./SearchStackNavigator";

import { colors } from "@/styles";

export type MainTabParamList = {
  홈: undefined;
  일정: undefined;
  타비톡: undefined;
  검색: NavigatorScreenParams<SearchStackParamList>;
  설정: undefined;
};

type TabConfig = {
  name: keyof MainTabParamList;
  label: string;
  component: React.ComponentType<any>;
  iconActive: keyof typeof Ionicons.glyphMap;
  iconInactive: keyof typeof Ionicons.glyphMap;
};

// 탭 — 정보 구조 A 여행 중심: 여행 단계 순서(오늘 → 일정 → 둘러보며 담기 → 나누기 → 나)(2026-12-03 사용자 #50).
// 라우트 이름(홈·검색·설정…)은 navigate 호출이 많아 그대로 두고 보이는 이름만 label로. 공통: 설정 → 내 정보, 검색 → 동작이 아니라 내용 이름
const TABS: TabConfig[] = [
  { name: "홈", label: "오늘", component: HomeStackNavigator, iconActive: "today", iconInactive: "today-outline" },
  { name: "일정", label: "일정", component: ScheduleStackNavigator, iconActive: "calendar", iconInactive: "calendar-outline" },
  { name: "검색", label: "둘러보기", component: SearchStackNavigator, iconActive: "compass", iconInactive: "compass-outline" },
  // 시안 D(2026-12-03 사용자 #53~#55, docs/research/ia-pages.md): 4탭 — 타비톡은 둘러보기의 [여행자 이야기] 칸(ExploreSwitch).
  // 라우트는 남겨 둔다(navigate("타비톡", …) 호출처가 많음). 버튼만 숨기고, 이 라우트에 있을 땐 둘러보기 탭을 켠다.
  { name: "타비톡", label: "니루톡", component: CommunityStackNavigator, iconActive: "chatbubbles", iconInactive: "chatbubbles-outline" },
  { name: "설정", label: "내 정보", component: SettingsStackNavigator, iconActive: "person", iconInactive: "person-outline" },
];

const Tab = createBottomTabNavigator<MainTabParamList>();
const TAB_TEST_ID: Record<keyof MainTabParamList, string> = { 홈: "home", 일정: "schedule", 타비톡: "talk-hidden", 검색: "search", 설정: "settings" };

// 작성·편집 화면은 입력에 집중하도록 탭바를 숨김
const HIDE_TABBAR = new Set(["PostCreateScreen", "ReviewWrite", "TripEditScreen"]);

export default function MainTabs() {
  const insets = useSafeAreaInsets();
  const tabBarStyle = {
    height: 62 + insets.bottom,
    paddingBottom: insets.bottom,
    backgroundColor: colors.surface,
    borderTopWidth: 0,
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: -5 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 12,
  };

  return (
    <>
      <StatusBar style="dark" />

      {/* 안드로이드 뒤로 = 지나온 탭으로. 기본값(firstRoute)은 어느 탭에서든 홈으로 가서 '뒤로가 지나온 화면으로'가 안 됐음(21회차 점검표, 시안 D와 같은 값) */}
      <Tab.Navigator
        // 시안 D: 타비톡은 탭 버튼이 없고 둘러보기 [여행자 이야기] 칸으로 들어감. 기본값(firstRoute)이면 거기서 안드로이드 뒤로가
        // 둘러보기가 아니라 홈으로 튐(17회차 점검) → 지나온 탭 순서대로 돌아가게
        backBehavior="history"
        screenOptions={{
          headerShown: false,
          tabBarStyle,
          tabBarActiveTintColor: colors.primary,
          tabBarInactiveTintColor: colors.neutral500,
          tabBarLabelStyle: {
            fontSize: 12,
            lineHeight: 16,
            marginTop: 2,
          },
        }}
      >
        {TABS.map(({ name, label, component, iconActive, iconInactive }) => (
          <Tab.Screen
            key={name}
            name={name}
            component={component}
            options={({ route, navigation }) => ({
              // UI 자동화(Maestro)용 고유 ID — 글자 "홈"으로 찾으면 안드로이드 시스템 홈 버튼(접근성 이름 "홈")을 눌러버림
              tabBarAccessibilityLabel: label,
              tabBarButtonTestID: `tab-${TAB_TEST_ID[name]}`,
              tabBarStyle:
                HIDE_TABBAR.has(getFocusedRouteNameFromRoute(route) ?? "")
                  ? { display: "none" as const }
                  : tabBarStyle,
              ...(name === "타비톡" ? { tabBarItemStyle: { display: "none" as const } } : null),
              tabBarIcon: ({ focused: f, color: c }) => {
                const focused = f || (name === "검색" && onTalk(navigation));
                const color = focused ? colors.primary : c;
                return (
                <Ionicons
                  name={focused ? iconActive : iconInactive}
                  size={24}
                  color={color}
                />
                );
              },
              tabBarLabel: ({ focused: f, color: c }) => {
                const focused = f || (name === "검색" && onTalk(navigation));
                const color = focused ? colors.primary : c;
                return (
                <Text
                  style={[
                    styles.label,
                    { color, fontWeight: focused ? "700" : "600" },
                  ]}
                >
                  {label}
                </Text>
                );
              },
            })}
          />
        ))}
      </Tab.Navigator>
    </>
  );
}

// 지금 탭 라우트가 타비톡인지 — 시안 D에서 타비톡은 둘러보기의 한 칸이라 탭 바는 둘러보기를 켠다
function onTalk(navigation: any): boolean {
  const st = navigation.getState?.();
  return !!st && st.routes[st.index]?.name === "타비톡";
}

const styles = StyleSheet.create({
  label: {
    fontSize: 12,
    lineHeight: 16,
  },
});
