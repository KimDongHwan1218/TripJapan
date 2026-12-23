import React from "react";
import type { TripCity } from "@/constants/cities";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import SchedulingScreen from "../screens/schedules/SchedulingScreen";
import TripHistoryScreen from "../screens/schedules/TripHistoryScreen";
import TripEditScreen from "../screens/schedules/TripEditScreen";
import PastTripScreen from "../screens/schedules/PastTripScreen";
import ReviewWriteScreen from "../screens/home/ReviewWriteScreen";

export type Plan = {
  time: string;
  title: string;
  detail: string;
  place?: string;
};

export type ScheduleStackParamList = {
  SchedulingScreen:
    | {
        id?: number;
        title?: string;
        start_date?: string;
        end_date?: string;
        createCity?: TripCity; // 홈 추천 도시에서 오면 그 도시로 여행 만들기를 엶
        from?: "home";
      }
    | undefined;
  TripHistoryScreen: { returnTo?: string } | undefined; // returnTo: hooks/useReturnToTab
  TripEditScreen: {
    tripDayId: number;
    date: string;
  };
  PastTripScreen: {
    tripId: number;
    city: string;
    start_date: string;
    end_date: string;
  };
  ReviewWrite: {
    placeId: number;
    placeName: string;
    // 어느 장소 리뷰인지 카드로(정보 구조 15회차) — 없으면 카테고리 아이콘
    placeThumb?: string | null;
    placeCategory?: string | null;
    existingReview?: { id: number; rating: number; title: string | null; content: string; image_urls: string[] };
  };
};

const Stack = createNativeStackNavigator<ScheduleStackParamList>();

export default function ScheduleStackNavigator() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="SchedulingScreen" component={SchedulingScreen} />
      <Stack.Screen name="TripHistoryScreen" component={TripHistoryScreen} />
      <Stack.Screen name="TripEditScreen" component={TripEditScreen} />
      <Stack.Screen name="PastTripScreen" component={PastTripScreen} />
      <Stack.Screen name="ReviewWrite" component={ReviewWriteScreen} />
    </Stack.Navigator>
  );
}
