import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useFocusEffect, useNavigation, useRoute } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import SchedulingScreenView, { type VisitedPlace } from "./SchedulingScreen.view";
import { useTrip } from "@/contexts/TripContext";
import { useAuth } from "@/contexts/AuthContext";
import { getTripPhase, isInTripReviewWindow, localDay } from "@/domain/tripPhase";
import { groupSchedulesByDay, type DaySchedule } from "@/domain/schedule";
import { useRouteInfo } from "@/hooks/useRouteInfo";
import type { Trip } from "@/contexts/TripContext";
import type { ScheduleStackParamList } from "@/navigation/ScheduleStackNavigator";
import { ENV } from "@/config/env";
import AddTripModal from "./components/AddTripModal";
import type { TripCity } from "@/constants/cities";
import { ymd } from "@/domain/scheduleStatus";
import { PLACE_CATEGORY_LABEL } from "@/constants/placeCategories";
import { useScheduleCategories } from "./hooks/useScheduleCategories";
import { useToast } from "@/contexts/ToastContext";
import { useNow } from "@/hooks/useNow";

type NavProp = NativeStackNavigationProp<ScheduleStackParamList>;


export default function SchedulingScreenContainer() {
  // 지난 곳·지금 갈 곳 강조 기준 — 1분마다·앱 돌아올 때 갱신(그린 시각에 멈추던 문제)
  const now = useNow();
  const navigation = useNavigation<NavProp>();
  const route = useRoute<any>();
  // 여행 만들기는 이 화면 위에 바로 띄움. 예전엔 지난 여행 화면을 거쳐 열려서 닫으면 그 화면이 튀어나왔음(2026-11-07 사용자)
  const [createCity, setCreateCity] = useState<TripCity | null>(null);
  // 사진 6개 밖의 도시 — 도시 고르기 단계부터 여는 여행 만들기
  const [pickingCity, setPickingCity] = useState(false);
  const fromHome = useRef(false);
  useEffect(() => {
    const city = route.params?.createCity as TripCity | undefined;
    if (!city) return;
    fromHome.current = route.params?.from === "home";
    setCreateCity(city);
    navigation.setParams({ createCity: undefined, from: undefined } as any);
  }, [route.params?.createCity]); // eslint-disable-line react-hooks/exhaustive-deps
  const { activeTrip, tripDays, schedules, tripsState, activeTripState, trips, loadTrips, resyncIfFailed } = useTrip();
  // 오프라인으로 켠 뒤 저장본만 보이던 일정을, 네트워크가 돌아온 뒤 이 탭에 들어오면 다시 받음(실패했을 때만 — TripContext 참고)
  useFocusEffect(resyncIfFailed);
  const { user, accessToken } = useAuth();
  const { showToast } = useToast();

  // 여행기록에서 다른 여행을 고르면 상세를 받는 동안에도 보던 여행 일정이 그대로 보였고(잠든 서버면 30초+),
  // 받기에 실패하면 아무 말 없이 예전 여행이 남아 고른 여행인 줄 알고 엉뚱한 여행을 고칠 수 있었음(55회차 코드 점검).
  // 보던 여행이 있는데 상세가 '로딩 중'이면(조용한 새로 고침은 상태를 안 바꿈) 여행을 바꾸는 중 → 스피너, 실패는 알림
  const switchingTrip = !!activeTrip && activeTripState.status === "loading";
  const prevDetailStatus = useRef(activeTripState.status);
  useEffect(() => {
    const prev = prevDetailStatus.current;
    prevDetailStatus.current = activeTripState.status;
    if (prev === "loading" && activeTripState.status === "error" && activeTrip) {
      showToast("여행을 불러오지 못했어요. 잠시 후 다시 골라 주세요", "error");
    }
  }, [activeTripState.status, activeTrip, showToast]);

  const [currentDayIndex, setCurrentDayIndex] = useState(0);
  const mapRef = useRef<any>(null);

  // 여행 종료 후 7일 이내인 가장 최근 여행 — 방문 장소 리뷰쓰기 리스트에 사용
  const recentlyEndedTrip: Trip | null = useMemo(() => {
    if (activeTrip) return null;
    // 서버 목록은 시작일 오름차순이라 find는 '가장 오래된' 여행을 골랐음 — 일주일 안에 짧은 여행을 두 번 다녀오면
    // 방금 다녀온 여행 대신 그 전 여행의 장소가 리뷰 목록에 떴음 → 끝난 날이 가장 늦은 여행. 날짜는 기기 자정 기준(localDay)
    const ended = trips.filter((t) => isInTripReviewWindow(t));
    if (ended.length === 0) return null;
    return ended.reduce((a, b) => (localDay(b.end_date).getTime() > localDay(a.end_date).getTime() ? b : a));
  }, [trips, activeTrip]);

  const [visitedPlaces, setVisitedPlaces] = useState<VisitedPlace[]>([]);
  const [visitedPlacesLoading, setVisitedPlacesLoading] = useState(false);
  const [visitedPlacesError, setVisitedPlacesError] = useState(false);

  // 예전엔 trip·토큰이 바뀔 때만 받아서 리뷰를 쓰고 돌아와도 '리뷰 쓰기'가 그대로였고, 실패도 []로 바꿔
  // "○○ 여행은 어떠셨나요?" 제목만 덩그러니 남았음(2026-12-03 오토파일럿) → 화면에 돌아올 때마다 다시 받고 실패는 실패로.
  // 요청 번호: 포커스가 빨리 바뀌면 늦게 온 옛 응답이 덮지 않게
  const visitedSeq = useRef(0);
  const recentId = recentlyEndedTrip?.id ?? null;
  const loadVisitedPlaces = useCallback(() => {
    const my = ++visitedSeq.current;
    if (recentId == null || !accessToken) {
      setVisitedPlaces([]);
      setVisitedPlacesError(false);
      return;
    }
    setVisitedPlacesLoading(true);
    setVisitedPlacesError(false);
    fetch(`${ENV.API_BASE_URL}/trips/${recentId}/visited-places`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => {
        if (my === visitedSeq.current) setVisitedPlaces(Array.isArray(data) ? data : []);
      })
      .catch(() => {
        if (my !== visitedSeq.current) return;
        setVisitedPlaces([]);
        setVisitedPlacesError(true);
      })
      .finally(() => {
        if (my === visitedSeq.current) setVisitedPlacesLoading(false);
      });
  }, [recentId, accessToken]);
  useFocusEffect(loadVisitedPlaces);

  const handleWriteVisitedReview = (place: VisitedPlace) => {
    navigation.navigate("ReviewWrite", { placeId: place.id, placeName: place.name });
  };

  // 서버와 같은 순서(끌어서 정한 순서 → 시간순) — 묶기·정렬은 domain 하나만 씀
  const schedulesByDay: DaySchedule[] = useMemo(() => groupSchedulesByDay(tripDays, schedules), [tripDays, schedules]);

  // 오늘이 여행 몇 일차인지 계산 (진행중일 때만 의미 있음 — 시작 전/종료 후는 dayNumber가 없음)
  const todayDayNumber = useMemo(() => {
    if (!activeTrip) return 1;
    const phase = getTripPhase(activeTrip);
    if (phase.status === "ONGOING") return phase.dayNumber!;
    if (phase.status === "PRE") return 1;
    return phase.totalDays; // POST — activeTrip은 정상적으로 여기 도달하지 않지만 방어적으로 마지막 날 표시
  }, [activeTrip]);

  // 처음 열 때 오늘 날짜의 일차로 — 계산만 하고 안 써서 여행 2일차에도 1일차가 열렸음(2026-11-14 사용자).
  // 여행이 바뀌거나 일자가 처음 로드될 때만 맞추고, 그 뒤 사용자가 고른 날은 그대로 둠
  const pickedFor = useRef<string | null>(null);
  useEffect(() => {
    if (!activeTrip || tripDays.length === 0) return;
    const key = `${activeTrip.id}:${tripDays.length}`;
    if (pickedFor.current === key) return;
    pickedFor.current = key;
    const today = ymd(new Date());
    const byDate = tripDays.findIndex((d) => String(d.date).slice(0, 10) === today);
    setCurrentDayIndex(byDate >= 0 ? byDate : Math.min(Math.max(todayDayNumber - 1, 0), tripDays.length - 1));
  }, [activeTrip, tripDays, todayDayNumber]);

  const currentDay = schedulesByDay[currentDayIndex];

  const mapSchedules = useMemo(
    () => currentDay?.schedules.filter((s) => s.latitude !== null && s.longitude !== null) ?? [],
    [currentDay]
  );

  // 도보 경로 — 현재 스와이프된 day 기준. 대중교통 토글은 2026-10 제거: Google Directions가 일본
  // 대중교통 경로를 제공하지 않아(ZERO_RESULTS) 항상 "- · -"만 표시되던 기능이었음
  const routeCoordinates = useMemo(
    () => mapSchedules.map((s) => ({ latitude: s.latitude!, longitude: s.longitude! })),
    [mapSchedules]
  );
  const routeInfo = useRouteInfo(routeCoordinates, "walking");
  // 목록 둘째 줄 "관광" 같은 종류 이름(일정 id → 이름). 종류 표에 없는 값(시설 등)은 비움
  const categoryOf = useScheduleCategories(currentDay?.schedules);
  const categoryLabels: Record<number, string> = {};
  for (const s of currentDay?.schedules ?? []) {
    const label = PLACE_CATEGORY_LABEL[categoryOf(s) ?? ""];
    if (label) categoryLabels[s.id] = label;
  }

  const handleSelectDay = (idx: number) => {
    setCurrentDayIndex(idx);
  };

  const handleEditDay = (tripDayId: number, date: string) => {
    navigation.navigate("TripEditScreen", { tripDayId, date });
  };

  // 리뷰를 모아 타비톡 여행후기로 — 글쓰기 '여행후기'는 여행 고르기 → 리뷰 모으기 화면(TripReviewCompose)이 뜸.
  // initial:false라 올린 뒤·뒤로 가면 타비톡 메인이 밑에 있음
  const handlePublishTripReview = () => {
    navigation.getParent()?.navigate("타비톡", { screen: "PostCreateScreen", params: { boardType: "review" }, initial: false } as any);
  };

  const handlePressViewHistory = () => {
    navigation.navigate("TripHistoryScreen");
  };


  return (
    <>
      <SchedulingScreenView
        activeTrip={activeTrip}
        // 목록을 받은 뒤 상세를 받는 사이에도 로딩 — 예전엔 목록만 봐서 그 사이 '여행 없음'이 번쩍였음(21회차 점검표)
        initialLoading={tripsState.status === "loading" || activeTripState.status === "loading"}
        switchingTrip={switchingTrip}
        loadFailed={tripsState.status === "error" || activeTripState.status === "error"}
        onRetryLoad={() => loadTrips()}
        schedulesByDay={schedulesByDay}
        currentDayIndex={currentDayIndex}
        onSelectDay={handleSelectDay}
        mapRef={mapRef}
        mapSchedules={mapSchedules}
        routeInfo={routeInfo}
        categoryLabels={categoryLabels}
        onEditDay={handleEditDay}
        onPressViewHistory={handlePressViewHistory}
        now={now}
        onPressCity={setCreateCity}
        onPressOtherCity={() => setPickingCity(true)}
        hasTrips={trips.length > 0}
        onPublishTripReview={handlePublishTripReview}
        recentlyEndedTrip={recentlyEndedTrip}
        visitedPlaces={visitedPlaces}
        visitedPlacesLoading={visitedPlacesLoading}
        visitedPlacesError={visitedPlacesError}
        onRetryVisitedPlaces={loadVisitedPlaces}
        onWriteVisitedReview={handleWriteVisitedReview}
      />
      <AddTripModal
        visible={!!createCity || pickingCity}
        initialCity={createCity}
        onClose={(created) => {
          setCreateCity(null);
          setPickingCity(false);
          // 홈으로 돌아가는 건 취소·뒤로일 때만 — 예전엔 홈에서 도시를 골라 여행을 만들어도 홈으로 튕겨서
          // 방금 만든 여행 일정이 안 보였음(2026-12-04 25회차)
          if (fromHome.current && !created) navigation.getParent()?.navigate("홈");
          fromHome.current = false;
        }}
      />
    </>
  );
}
