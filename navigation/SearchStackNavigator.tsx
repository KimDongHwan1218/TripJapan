import React from "react";
import type { TripCity } from "@/constants/cities";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import SearchHubScreen from "../screens/search/SearchHubScreen";
import CategoryScreen from "../screens/search/CategoryScreen";
import AnimePilgrimageListScreen from "../screens/search/AnimePilgrimageListScreen";
import FavoritesScreen from "../screens/search/FavoritesScreen";
import ConbiniScreen from "../screens/search/ConbiniScreen";
import FacilityScreen from "../screens/search/FacilityScreen";
import DetailScreen from "../screens/search/DetailScreen";
import ReviewWriteScreen from "../screens/home/ReviewWriteScreen";
import AnimePilgrimageDetailScreen from "../screens/search/AnimePilgrimageDetailScreen";

export type SearchStackParamList = {
  // 허브 화면(검색탭 루트). query는 다른 탭에서 검색어를 들고 들어올 때만 채워짐 —
  // 채워지면 허브를 거치지 않고 CategoryScreen(전체검색)으로 바로 넘어감.
  SearchHomeScreen: { query?: string };
  CategoryScreen: {
    categoryKey: string; // "" = 전체(허브 검색 아이콘 / 외부 검색어 진입)
    categoryLabel: string;
    initialQuery?: string;
    autoFocusSearch?: boolean;
    region?: TripCity; // 도시 카드로 들어왔을 때 지역 필터 초기값
  };
  AnimePilgrimageList: undefined;
  FavoritesScreen: { returnTo?: string } | undefined; // returnTo: 다른 탭에서 왔으면 뒤로 = 그 탭(hooks/useReturnToTab)
  ConbiniScreen: undefined;
  FacilityScreen: { kind?: string } | undefined;
  DetailScreen: { placeId: number | string; source?: "youtuber" };
  ReviewWrite: {
    placeId: number;
    placeName: string;
    // 어느 장소 리뷰인지 카드로(정보 구조 15회차) — 없으면 카테고리 아이콘
    placeThumb?: string | null;
    placeCategory?: string | null;
    existingReview?: { id: number; rating: number; title: string | null; content: string; image_urls: string[] };
  };
  AnimePilgrimageDetail: { titleId: number; titleName: string };
};

const Stack = createNativeStackNavigator<SearchStackParamList>();

export default function SearchStackNavigator() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="SearchHomeScreen" component={SearchHubScreen} />
      <Stack.Screen name="CategoryScreen" component={CategoryScreen} />
      <Stack.Screen name="AnimePilgrimageList" component={AnimePilgrimageListScreen} />
      <Stack.Screen name="FavoritesScreen" component={FavoritesScreen} />
      <Stack.Screen name="ConbiniScreen" component={ConbiniScreen} />
      <Stack.Screen name="FacilityScreen" component={FacilityScreen} />
      <Stack.Screen name="DetailScreen" component={DetailScreen} />
      <Stack.Screen name="ReviewWrite" component={ReviewWriteScreen} />
      <Stack.Screen name="AnimePilgrimageDetail" component={AnimePilgrimageDetailScreen} />
    </Stack.Navigator>
  );
}
