import React, { useCallback } from "react";
import HomeScreenView from "./HomeScreen.view";
import { useAuth } from "@/contexts/AuthContext";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { BottomTabNavigationProp } from "@react-navigation/bottom-tabs";
import { HomeStackParamList } from "@/navigation/HomeStackNavigator";
import { MainTabParamList } from "@/navigation/MainTabNavigator";
import { useTrip } from "@/contexts/TripContext";
import { getTripPhase } from "@/domain/tripPhase";
import { schedulesOfDay } from "@/domain/schedule";
import { useWeather } from "./hooks/useWeather";
import { useExchangeRate } from "./hooks/useExchangeRate";
import { CITY_META } from "@/constants/cities";
import { ymd } from "@/domain/scheduleStatus";
import { useYoutuberPicks } from "./hooks/useYoutuberPicks";
import { useNow } from "@/hooks/useNow";

type MainTabNav = BottomTabNavigationProp<MainTabParamList, "홈">;
type HomeNav = NativeStackNavigationProp<HomeStackParamList, "Home">;

export default function HomeScreenContainer() {
  const stackNavigation = useNavigation<HomeNav>();
  const tabNavigation = useNavigation<MainTabNav>();
  const { user } = useAuth();
  const { activeTrip, tripDays, schedules, tripsState, activeTripState, loadTrips } = useTrip();
  const city = activeTrip?.city ?? "Tokyo";
  const { weatherCode, temperature, failed: weatherFailed, refreshIfStale: refreshWeather } = useWeather(city);
  const { exchangeRate, exchangeRateDiff, failed: exchangeRateFailed, refreshIfStale: refreshRate } = useExchangeRate();
  // 홈은 탭이라 계속 마운트돼 있어 아침에 받은 환율·날씨가 저녁까지 그대로였음 → 돌아올 때 오래됐으면 다시 받음
  useFocusEffect(
    useCallback(() => {
      refreshWeather();
      refreshRate();
    }, [refreshWeather, refreshRate]),
  );

  const { places: youtuberPicks, loading: youtuberPicksLoading } = useYoutuberPicks(activeTrip?.city ?? "");

  // 1분마다·앱 돌아올 때 갱신되는 지금 — 그린 시각에 멈추면 지난 곳이 계속 '지금'으로 강조되고 자정이 지나도 어제 일정이 남음
  const now = useNow();
  const todayStr = ymd(now);
  // 여행 중이면 오늘, 아직 떠나기 전이면 첫날 일정을 보여 줌(첫날에 장소가 있는데도 "일정을 채워보세요"가 떴음)
  const todayDay = tripDays.find((d) => d.date?.slice(0, 10) === todayStr) ?? (activeTrip && getTripPhase(activeTrip).status === "PRE" ? tripDays[0] : undefined);
  const todaySchedules = todayDay ? schedulesOfDay(todayDay.id, schedules) : [];

  return (
    <HomeScreenView
      nickname={user?.nickname ?? ""}
      city={city}
      activeTrip={activeTrip}
      tripPhase={activeTrip ? getTripPhase(activeTrip) : null}
      todaySchedules={todaySchedules}
      plannedCount={schedules.length}
      filledDays={tripDays.filter((d) => schedules.some((s) => s.trip_day_id === d.id)).length}
      dayDate={todayDay?.date ?? null}
      now={now}
      tripLoading={!activeTrip && (tripsState.status === "idle" || tripsState.status === "loading" || activeTripState.status === "loading")}
      // 일정 탭(21회차)처럼 실패는 실패로 — 예전엔 첫 실행·서버 장애 때 홈이 '아직 만든 여행이 없어요' + 도시 사진(새 여행 만들기)을 보여 줌(CHECKLIST 홈 ❌)
      tripLoadFailed={!activeTrip && (tripsState.status === "error" || activeTripState.status === "error")}
      onRetryTrip={() => loadTrips()}
      temperature={temperature}
      weatherCode={weatherCode}
      weatherFailed={weatherFailed}
      exchangeRate={exchangeRate}
      exchangeRateFailed={exchangeRateFailed}
      exchangeRateDiff={exchangeRateDiff}
      onPressMyTrip={() => tabNavigation.navigate("일정")}
      onPressSearch={() => tabNavigation.navigate("검색", { screen: "SearchHomeScreen", params: { query: "" } } as any)}
      onPressReview={() =>
        activeTrip
          ? tabNavigation.navigate("일정", {
              screen: "PastTripScreen",
              params: { tripId: activeTrip.id, city: activeTrip.city, start_date: activeTrip.start_date, end_date: activeTrip.end_date },
              initial: false,
            } as any)
          : tabNavigation.navigate("일정")
      }
      onPressCity={(createCity) =>
        tabNavigation.navigate("일정", { screen: "SchedulingScreen", params: { createCity, from: "home" } } as any)
      }
      onPressWeather={() => stackNavigation.navigate("WeatherDetail", { city: CITY_META[city]?.label.ko ?? "도쿄" })}
      onPressExchange={() => stackNavigation.navigate("ExchangeRateDetail")}
      onPressTranslation={() => stackNavigation.navigate("TextTranslation")}
      onPressTravelAlert={() => stackNavigation.navigate("TravelAlertDetail")}
      // 오늘 스택 안에서 엶 — 내 정보 탭으로 건너가면 뒤로가 내 정보 첫 화면이었음(HomeStackNavigator 참고, 버그 찾기 22차)
      onPressEmergency={() => stackNavigation.navigate("EmergencyContacts")}
      onPressTaviTalk={() => tabNavigation.navigate("타비톡")}
      onPressTaviTalkPost={(postId) =>
        tabNavigation.navigate("타비톡", { screen: "PostDetailScreen", params: { postId }, initial: false } as any)
      }
      youtuberPicks={youtuberPicks}
      youtuberPicksLoading={youtuberPicksLoading}
      // 가볼 곳 카드(useTaviPick.openPlace)와 같은 이동 — source="youtuber"라야 상세가 youtuber_places에서 읽음
      onPressPlace={(place) =>
        tabNavigation.navigate("검색", { screen: "DetailScreen", params: { placeId: place.id, source: place.source }, initial: false } as any)
      }
    />
  );
}
