import React, { useCallback, useMemo } from "react";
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
import { CITY_META, type TripCity } from "@/constants/cities";
import { ymd } from "@/domain/scheduleStatus";
import { useYoutuberPicks } from "./hooks/useYoutuberPicks";
import { useLatestTalk, useTaviPick } from "./components/sections/shared";
import { displayablePlaces } from "@/domain/placePick";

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
  // 가볼 곳·여행자 사진 — 예전엔 view가 두 훅을 직접 불렀음(container/view 규칙 위반, view memo 불가). code-review '오늘·내 정보' 1번
  const { places: pickPlaces, openPlace, openMore } = useTaviPick(activeTrip?.city ?? "");
  const { posts } = useLatestTalk(40);
  // 유튜버 추천(source=youtuber)은 맨 아래 '유튜버 PICK' 줄이 따로 보여 줌 — usePlaces가 섞어 주고 photoFirst가 앞으로 당겨서
  // 가볼 곳·먹을 곳 줄과 유튜버 PICK 줄에 같은 가게가 두 번 떴음(12-24 38개 합친 뒤 리뷰) → 여기선 뺌
  const placeTiles = useMemo(() => displayablePlaces(pickPlaces, 16, { excludeYoutuber: true }), [pickPlaces]);
  const talkPhotos = useMemo(() => posts.filter((x) => x.image_urls?.length), [posts]);

  const todayStr = ymd(new Date());
  // todayStr도 의존성 — 단계·일차는 오늘 날짜로 정해져서 자정을 넘기면 다시 구해야 함
  const tripPhase = useMemo(() => (activeTrip ? getTripPhase(activeTrip) : null), [activeTrip, todayStr]);
  // 여행 중이면 오늘, 아직 떠나기 전이면 첫날 일정을 보여 줌(첫날에 장소가 있는데도 "일정을 채워보세요"가 떴음)
  // useMemo — 렌더마다 find·filter를 다시 하고 새 배열을 넘겨 memo된 view가 늘 다시 그려졌음(code-review 3번)
  const todayDay = useMemo(
    () => tripDays.find((d) => d.date?.slice(0, 10) === todayStr) ?? (tripPhase?.status === "PRE" ? tripDays[0] : undefined),
    [tripDays, todayStr, tripPhase],
  );
  const todaySchedules = useMemo(() => (todayDay ? schedulesOfDay(todayDay.id, schedules) : []), [todayDay, schedules]);
  // 일정이 하나라도 있는 날 수 — 예전엔 날 수 × 일정 수(filter + some)를 렌더마다 → 일정의 날 id 집합 한 번
  const filledDays = useMemo(() => {
    const used = new Set(schedules.map((sc) => sc.trip_day_id));
    return tripDays.filter((d) => used.has(d.id)).length;
  }, [tripDays, schedules]);

  // 핸들러는 useCallback — 렌더마다 새 화살표면 memo된 view가 늘 다시 그려짐
  const onRetryTrip = useCallback(() => loadTrips(), [loadTrips]);
  const onPressMyTrip = useCallback(() => tabNavigation.navigate("일정"), [tabNavigation]);
  const onPressSearch = useCallback(
    () => tabNavigation.navigate("검색", { screen: "SearchHomeScreen", params: { query: "" } } as any),
    [tabNavigation],
  );
  const onPressReview = useCallback(
    () =>
      activeTrip
        ? tabNavigation.navigate("일정", {
            screen: "PastTripScreen",
            params: { tripId: activeTrip.id, city: activeTrip.city, start_date: activeTrip.start_date, end_date: activeTrip.end_date },
            initial: false,
          } as any)
        : tabNavigation.navigate("일정"),
    [activeTrip, tabNavigation],
  );
  const onPressCity = useCallback(
    (createCity: TripCity) => tabNavigation.navigate("일정", { screen: "SchedulingScreen", params: { createCity, from: "home" } } as any),
    [tabNavigation],
  );
  const onPressWeather = useCallback(
    () => stackNavigation.navigate("WeatherDetail", { city: CITY_META[city]?.label.ko ?? "도쿄" }),
    [stackNavigation, city],
  );
  const onPressExchange = useCallback(() => stackNavigation.navigate("ExchangeRateDetail"), [stackNavigation]);
  const onPressTranslation = useCallback(() => stackNavigation.navigate("TextTranslation"), [stackNavigation]);
  const onPressTravelAlert = useCallback(() => stackNavigation.navigate("TravelAlertDetail"), [stackNavigation]);
  // 오늘 스택 안에서 엶 — 내 정보 탭으로 건너가면 뒤로가 내 정보 첫 화면이었음(HomeStackNavigator 참고, 버그 찾기 22차)
  const onPressEmergency = useCallback(() => stackNavigation.navigate("EmergencyContacts"), [stackNavigation]);
  const onPressTaviTalk = useCallback(() => tabNavigation.navigate("타비톡"), [tabNavigation]);
  const onPressTaviTalkPost = useCallback(
    (postId: number) => tabNavigation.navigate("타비톡", { screen: "PostDetailScreen", params: { postId }, initial: false } as any),
    [tabNavigation],
  );

  return (
    <HomeScreenView
      nickname={user?.nickname ?? ""}
      city={city}
      activeTrip={activeTrip}
      tripPhase={tripPhase}
      todaySchedules={todaySchedules}
      plannedCount={schedules.length}
      filledDays={filledDays}
      dayDate={todayDay?.date ?? null}
      tripLoading={!activeTrip && (tripsState.status === "idle" || tripsState.status === "loading" || activeTripState.status === "loading")}
      // 일정 탭(21회차)처럼 실패는 실패로 — 예전엔 첫 실행·서버 장애 때 홈이 '아직 만든 여행이 없어요' + 도시 사진(새 여행 만들기)을 보여 줌(CHECKLIST 홈 ❌)
      tripLoadFailed={!activeTrip && (tripsState.status === "error" || activeTripState.status === "error")}
      onRetryTrip={onRetryTrip}
      temperature={temperature}
      weatherCode={weatherCode}
      weatherFailed={weatherFailed}
      exchangeRate={exchangeRate}
      exchangeRateFailed={exchangeRateFailed}
      exchangeRateDiff={exchangeRateDiff}
      onPressMyTrip={onPressMyTrip}
      onPressSearch={onPressSearch}
      onPressReview={onPressReview}
      onPressCity={onPressCity}
      onPressWeather={onPressWeather}
      onPressExchange={onPressExchange}
      onPressTranslation={onPressTranslation}
      onPressTravelAlert={onPressTravelAlert}
      onPressEmergency={onPressEmergency}
      onPressTaviTalk={onPressTaviTalk}
      onPressTaviTalkPost={onPressTaviTalkPost}
      youtuberPicks={youtuberPicks}
      youtuberPicksLoading={youtuberPicksLoading}
      // 장소 열기는 useTaviPick.openPlace 하나로(예전엔 container에 같은 내용 onPressPlace가 따로 있었음)
      onPressPlace={openPlace}
      placeTiles={placeTiles}
      onPressMorePlaces={openMore}
      talkPhotos={talkPhotos}
    />
  );
}
