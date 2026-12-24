import React from "react";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { StyleSheet } from "react-native";
import Text from "@/components/ui/Text";
import { StatusBar } from "expo-status-bar";
import { Ionicons } from "@expo/vector-icons";

import { getFocusedRouteNameFromRoute, type NavigatorScreenParams } from "@react-navigation/native";
import type { SearchStackParamList } from "./SearchStackNavigator";
import type { HomeStackParamList } from "./HomeStackNavigator";
import type { ScheduleStackParamList } from "./ScheduleStackNavigator";
import type { CommunityStackParamList } from "./CommunityStackNavigator";
import type { SettingsStackParamList } from "./SettingsStackNavigator";

import HomeStackNavigator from "./HomeStackNavigator";
import CommunityStackNavigator from "./CommunityStackNavigator";
import SettingsStackNavigator from "./SettingsStackNavigator";
import ScheduleStackNavigator from "./ScheduleStackNavigator";
import SearchStackNavigator from "./SearchStackNavigator";

import { colors } from "@/styles";

// 탭마다 안쪽 스택 화면으로 바로 navigate(탭, { screen, params })하는 곳이 있어(홈 퀵액션·띠 배너·내 정보 바로가기 등)
// 모든 탭을 NavigatorScreenParams로. 예전엔 검색만 그랬고 나머지는 undefined라 그런 호출마다 `as any`로 타입을 꺼야 했음.
// `| undefined`는 탭만 누르는 navigate("일정") 같은 호출용(NavigatorScreenParams 자체는 undefined를 안 받음)
export type MainTabParamList = {
  홈: NavigatorScreenParams<HomeStackParamList> | undefined;
  일정: NavigatorScreenParams<ScheduleStackParamList> | undefined;
  타비톡: NavigatorScreenParams<CommunityStackParamList> | undefined;
  검색: NavigatorScreenParams<SearchStackParamList>;
  설정: NavigatorScreenParams<SettingsStackParamList> | undefined;
};

type TabConfig = {
  name: keyof MainTabParamList;
  label: string;
  component: React.ComponentType<any>;
  iconActive: keyof typeof Ionicons.glyphMap;
  iconInactive: keyof typeof Ionicons.glyphMap;
};

// 탭 — 정보 구조 B 발견 중심: 둘러보기·타비톡을 앞으로, 일정은 담은 뒤에 보는 곳(2026-12-03 사용자 #50).
// 홈 → 오늘: 와이어프레임 v1·master와 같게(디자인 루프 35회차 — 첫 화면이 오늘 할 일·여행 카드라 '홈'보다 내용 이름).
// 라우트 이름(홈·검색·설정…)은 navigate 호출이 많아 그대로 두고 보이는 이름만 label로. 공통: 설정 → 내 정보, 검색 → 동작이 아니라 내용 이름
const TABS: TabConfig[] = [
  { name: "홈", label: "오늘", component: HomeStackNavigator, iconActive: "today", iconInactive: "today-outline" },
  { name: "검색", label: "둘러보기", component: SearchStackNavigator, iconActive: "compass", iconInactive: "compass-outline" },
  { name: "타비톡", label: "니루톡", component: CommunityStackNavigator, iconActive: "chatbubbles", iconInactive: "chatbubbles-outline" },
  { name: "일정", label: "일정", component: ScheduleStackNavigator, iconActive: "calendar", iconInactive: "calendar-outline" },
  { name: "설정", label: "내 정보", component: SettingsStackNavigator, iconActive: "person", iconInactive: "person-outline" },
];

const Tab = createBottomTabNavigator<MainTabParamList>();
const TAB_TEST_ID: Record<keyof MainTabParamList, string> = { 홈: "home", 일정: "schedule", 타비톡: "talk", 검색: "search", 설정: "settings" };

// 작성·편집 화면은 입력에 집중하도록 탭바를 숨김
// 장소 상세는 와이어프레임 ④대로 탭 바 자리에 "일정에 담기" 고정 버튼(L3 상세), 니루톡 글 상세는 ⑪대로 댓글 입력
// 프로필 고치기는 ⑲대로 탭 바 대신 아래 고정 저장(2026-12-21 CI 사진에서 탭 바 위에 저장 버튼이 떠 있어 버튼 두 줄처럼 보였음)
const HIDE_TABBAR = new Set(["PostCreateScreen", "ReviewWrite", "TripEditScreen", "DetailScreen", "PostDetailScreen", "ProfileEditScreen"]);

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
        // 시안 B는 타비톡 탭이 보임(시안 D처럼 숨기지 않음 — master 합칠 때 D의 숨김이 딸려와 CI가 tab-talk을 못 찾았음)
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
            options={({ route }) => ({
              // UI 자동화(Maestro)용 고유 ID — 글자 "홈"으로 찾으면 안드로이드 시스템 홈 버튼(접근성 이름 "홈")을 눌러버림
              tabBarAccessibilityLabel: label,
              tabBarButtonTestID: `tab-${TAB_TEST_ID[name]}`,
              tabBarStyle:
                HIDE_TABBAR.has(getFocusedRouteNameFromRoute(route) ?? "")
                  ? { display: "none" as const }
                  : tabBarStyle,
              tabBarIcon: ({ focused: f, color: c }) => {
                const focused = f;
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
                const focused = f;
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

const styles = StyleSheet.create({
  label: {
    fontSize: 12,
    lineHeight: 16,
  },
});
