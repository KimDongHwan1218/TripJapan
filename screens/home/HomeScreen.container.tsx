import React from "react";
import HomeScreenView from "./HomeScreen.view";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { BottomTabNavigationProp } from "@react-navigation/bottom-tabs";
import { HomeStackParamList } from "@/navigation/HomeStackNavigator";
import { MainTabParamList } from "@/navigation/MainTabNavigator";
import { useTrip } from "@/contexts/TripContext";
import { getTripPhase } from "@/domain/tripPhase";
import { useWeather } from "./hooks/useWeather";
import { useExchangeRate } from "./hooks/useExchangeRate";
import { CITY_META } from "@/constants/cities";

type MainTabNav = BottomTabNavigationProp<MainTabParamList, "홈">;
type HomeNav = NativeStackNavigationProp<HomeStackParamList, "Home">;

export default function HomeScreenContainer() {
  const stackNavigation = useNavigation<HomeNav>();
  const tabNavigation = useNavigation<MainTabNav>();
  const { user } = useAuth();
  const { activeTrip, tripDays, schedules } = useTrip();
  const city = activeTrip?.city ?? "Tokyo";
  const { weatherCode, temperature, failed: weatherFailed } = useWeather(city);
  const { exchangeRate, exchangeRateDiff } = useExchangeRate();

  const t = new Date();
  const todayStr = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
  const todayDay = tripDays.find((d) => d.date?.slice(0, 10) === todayStr);
  const todaySchedules = todayDay
    ? schedules.filter((s) => s.trip_day_id === todayDay.id).sort((a, b) => (a.time ?? "").localeCompare(b.time ?? ""))
    : [];

  return (
    <HomeScreenView
      nickname={user?.nickname ?? ""}
      city={city}
      activeTrip={activeTrip}
      tripPhase={activeTrip ? getTripPhase(activeTrip) : null}
      todaySchedules={todaySchedules}
      temperature={temperature}
      weatherCode={weatherCode}
      weatherFailed={weatherFailed}
      exchangeRate={exchangeRate}
      exchangeRateDiff={exchangeRateDiff}
      onPressMyTrip={() => tabNavigation.navigate("일정")}
      onPressCity={(createCity) =>
        tabNavigation.navigate("일정", { screen: "SchedulingScreen", params: { createCity, from: "home" } } as any)
      }
      onPressWeather={() => stackNavigation.navigate("WeatherDetail", { city: CITY_META[city]?.label.ko ?? "도쿄" })}
      onPressExchange={() => stackNavigation.navigate("ExchangeRateDetail")}
      onPressTranslation={() => stackNavigation.navigate("TranslationSelect")}
      onPressTravelAlert={() => stackNavigation.navigate("TravelAlertDetail")}
      onPressTaviTalk={() => tabNavigation.navigate("타비톡")}
      onPressTaviTalkPost={(postId) =>
        tabNavigation.navigate("타비톡", { screen: "PostDetailScreen", params: { postId }, initial: false } as any)
      }
    />
  );
}
