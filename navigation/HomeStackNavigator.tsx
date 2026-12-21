import React from "react";
import { createNativeStackNavigator } from "@react-navigation/native-stack";

import HomeScreenContainer from "../screens/home/HomeScreen.container";
import ReviewWriteScreen from "../screens/home/ReviewWriteScreen";
import TextTranslationScreen from "../screens/home/translation/TextTranslationScreen";
import ImageTranslationScreen from "../screens/home/translation/ImageTranslationScreen";
import VoiceTranslationScreen from "../screens/home/translation/VoiceTranslationScreen";
import WeatherDetailScreen from "../screens/home/WeatherDetailScreen";
import ExchangeRateDetailScreen from "../screens/home/ExchangeRateDetailScreen";
import TravelAlertDetailScreen from "../screens/home/TravelAlertDetailScreen";
import EmergencyContactsScreen from "../screens/settings/EmergencyContactsScreen";

export type HomeStackParamList = {
  Home: undefined;
  ReviewWrite: { placeId: number; placeName: string; placeThumb?: string | null; placeCategory?: string | null };
  TextTranslation: undefined;
  ImageTranslation: undefined;
  VoiceTranslation: undefined;
  WeatherDetail: { city: string };
  ExchangeRateDetail: undefined;
  TravelAlertDetail: undefined;
  // 오늘 화면 여행 중 2×2 칸 → 긴급 연락처. 예전엔 내 정보 탭 스택으로 건너가서, 오늘에서 눌렀는데 탭 강조가 내 정보로 바뀌고
  // 뒤로 가면 오늘이 아니라 내 정보 첫 화면이 나왔고, 그 뒤 내 정보 탭을 누르면 긴급 연락처가 남아 있었음(버그 찾기 22차)
  // → 날씨·환율·번역처럼 오늘 스택 안에서 엶(화면 파일은 내 정보와 같은 것)
  EmergencyContacts: undefined;
  // 항공/호텔/투어는 2026-10 스택 제거, 2026-12-02 파일까지 삭제(사용자 지시 — 진입 버튼이 없던 미완성 기능)
};

const Stack = createNativeStackNavigator<HomeStackParamList>();

export default function HomeStackNavigator() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Home" component={HomeScreenContainer} />
      <Stack.Screen name="TextTranslation" component={TextTranslationScreen} />
      <Stack.Screen name="ImageTranslation" component={ImageTranslationScreen} />
      <Stack.Screen name="VoiceTranslation" component={VoiceTranslationScreen} />
      <Stack.Screen name="ReviewWrite" component={ReviewWriteScreen} />
      <Stack.Screen name="WeatherDetail" component={WeatherDetailScreen} />
      <Stack.Screen name="ExchangeRateDetail" component={ExchangeRateDetailScreen} />
      <Stack.Screen name="TravelAlertDetail" component={TravelAlertDetailScreen} />
      <Stack.Screen name="EmergencyContacts" component={EmergencyContactsScreen} />
    </Stack.Navigator>
  );
}
