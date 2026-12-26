import React from "react";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Spinner from "@/components/ui/Spinner";
import EmptyState from "@/components/ui/EmptyState";
import type { Trip, TripDay, Schedule } from "@/contexts/TripContext";
import type { TripCity } from "@/constants/cities";
import type { RouteInfo } from "@/hooks/useRouteInfo";
import { EmptyTrip, TripMap, type VisitedPlace } from "./components/ScheduleViews";

export type { VisitedPlace };

type Props = {
  activeTrip: Trip | null;
  initialLoading: boolean;
  /** 보던 여행이 있는데 다른 여행 상세를 받는 중 — 예전 여행 일정을 보여 주지 않음 */
  switchingTrip: boolean;
  /** 여행 목록·상세를 못 받음 — '여행 없음'과 구별해 다시 시도를 보여 줌 */
  loadFailed: boolean;
  onRetryLoad: () => void;
  schedulesByDay: { day: TripDay; schedules: Schedule[] }[];
  currentDayIndex: number;
  onSelectDay: (idx: number) => void;
  mapRef: React.RefObject<any>;
  mapSchedules: Schedule[];
  routeInfo: RouteInfo | null;
  /** 일정 id → 장소 종류 이름("관광" 등). 목록 둘째 줄 */
  categoryLabels: Record<number, string>;
  onEditDay: (tripDayId: number, date: string) => void;
  onPressViewHistory: () => void;
  onPressCity: (city: TripCity) => void;
  onPressOtherCity: () => void;
  hasTrips: boolean;
  onPublishTripReview: () => void;
  // 여행 종료 후 7일 이내 — 방문 장소 리뷰쓰기 리스트
  recentlyEndedTrip: Trip | null;
  visitedPlaces: VisitedPlace[];
  visitedPlacesLoading: boolean;
  visitedPlacesError: boolean;
  onRetryVisitedPlaces: () => void;
  onWriteVisitedReview: (place: VisitedPlace) => void;
};

export default function SchedulingScreenView(p: Props) {
  const insets = useSafeAreaInsets();
  if ((p.initialLoading && !p.activeTrip) || p.switchingTrip) return <Spinner fullscreen style={{ paddingTop: insets.top }} onRetry={p.onRetryLoad} />;
  // 실패하면 예전엔 '여행 없음'(새 여행 만들기) 화면이 떠서 여행이 사라진 것처럼 보였음(21회차 점검표)
  if (p.loadFailed && !p.activeTrip)
    return (
      <View style={[styles.fill, { paddingTop: insets.top }]}>
        <EmptyState title="여행을 불러오지 못했어요" description="잠시 후 다시 시도해 주세요" actionLabel="다시 시도" onAction={p.onRetryLoad} />
      </View>
    );
  if (!p.activeTrip) {
    return (
      <EmptyTrip
        onPressCity={p.onPressCity}
        onPressOtherCity={p.onPressOtherCity}
        onPressViewHistory={p.onPressViewHistory}
        hasTrips={p.hasTrips}
        onPublishTripReview={p.onPublishTripReview}
        recentlyEndedTrip={p.recentlyEndedTrip}
        visitedPlaces={p.visitedPlaces}
        visitedPlacesLoading={p.visitedPlacesLoading}
        visitedPlacesError={p.visitedPlacesError}
        onRetryVisitedPlaces={p.onRetryVisitedPlaces}
        onWriteVisitedReview={p.onWriteVisitedReview}
      />
    );
  }
  return (
    <TripMap
      activeTrip={p.activeTrip}
      schedulesByDay={p.schedulesByDay}
      currentDayIndex={p.currentDayIndex}
      onSelectDay={p.onSelectDay}
      mapRef={p.mapRef}
      mapSchedules={p.mapSchedules}
      routeInfo={p.routeInfo}
      categoryLabels={p.categoryLabels}
      onEditDay={p.onEditDay}
      onPressViewHistory={p.onPressViewHistory}
    />
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
