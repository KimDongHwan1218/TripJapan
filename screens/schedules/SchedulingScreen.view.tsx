import React from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Spinner from "@/components/ui/Spinner";
import type { Trip, TripDay, Schedule } from "@/contexts/TripContext";
import type { TripCity } from "@/constants/cities";
import type { RouteInfo } from "@/hooks/useRouteInfo";
import { EmptyTrip, TripMap, type VisitedPlace } from "./components/ScheduleViews";

export type { VisitedPlace };

type Props = {
  activeTrip: Trip | null;
  initialLoading: boolean;
  onRetryLoad: () => void;
  schedulesByDay: { day: TripDay; schedules: Schedule[] }[];
  currentDayIndex: number;
  onSelectDay: (idx: number) => void;
  mapRef: React.RefObject<any>;
  mapSchedules: Schedule[];
  routeInfo: RouteInfo | null;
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
  if (p.initialLoading && !p.activeTrip) return <Spinner fullscreen style={{ paddingTop: insets.top }} onRetry={p.onRetryLoad} />;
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
      onEditDay={p.onEditDay}
      onPressViewHistory={p.onPressViewHistory}
    />
  );
}
