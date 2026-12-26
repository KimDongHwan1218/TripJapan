import React, { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { View, StyleSheet } from "react-native";
import Text from "@/components/ui/Text";
import MapView, { Marker, Polyline, PROVIDER_GOOGLE } from "react-native-maps";
import { MAP_STYLE } from "@/config/mapStyle";
import * as Location from "expo-location";
import { colors, radius } from "@/styles";
import type { Schedule } from "@/contexts/TripContext";
import { CITY_META, cityRegion, DEFAULT_CITY, type TripCity } from "@/constants/cities";
import NumberMarker from "@/components/NumberMarker";

type Props = {
  schedules: Schedule[];
  routePoints?: { latitude: number; longitude: number }[];
  city?: string; // 여행 도시(TripCity) — 그날 일정이 없을 때 지도 중심
  height?: number; // 기본 220(A). 일정 화면 시안에서 키우거나 줄임
  fitPadding?: { top: number; right: number; bottom: number; left: number }; // 지도 위에 시트가 덮일 때 핀이 가리지 않게
  // 핀 번호를 목록 번호와 맞출 때(좌표 없는 메모 일정이 섞이면 걸러 낸 뒤 순번이 목록과 달라짐 — 17회차). 없으면 좌표 있는 것만 1부터
  numberOf?: (s: Schedule, idx: number) => number;
};


const ScheduleMap = forwardRef<MapView, Props>(({ schedules, routePoints, city, height = 220, fitPadding, numberOf }, ref) => {
  const mapRef = useRef<MapView>(null);
  useImperativeHandle(ref, () => mapRef.current as MapView);
  const [mapReady, setMapReady] = useState(false);
  const [userLocation, setUserLocation] = useState<{ latitude: number; longitude: number } | null>(null);

  useEffect(() => {
    // 위치 서비스가 꺼졌거나 위치를 못 잡으면 getCurrentPositionAsync가 던져 처리 안 된 Promise 거부가 남았음(화면 테스트 90차 의심점)
    // → 내 위치 점만 안 그리고 조용히 넘어감. 떠난 뒤 늦게 온 위치로 setState하지 않게 alive도 봄.
    let alive = true;
    (async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== "granted") return;
        const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        if (alive) setUserLocation({ latitude: loc.coords.latitude, longitude: loc.coords.longitude });
      } catch {
        // 내 위치는 덤 — 없어도 지도는 여행 도시·일정 기준으로 그려짐
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const valid = schedules.filter((s) => s.latitude !== null && s.longitude !== null);
  // 일정이 없을 때 "내 위치 → 도쿄" 순으로 잡아서 교토 여행인데 도쿄가 보이던 버그(2026-10-08 실기기) → 여행 도시 중심 우선
  const meta = city ? CITY_META[city as TripCity] : undefined;
  const cityCenter = meta
    ? { latitude: meta.center.lat, longitude: meta.center.lng, latitudeDelta: meta.region.latDelta, longitudeDelta: meta.region.lngDelta }
    : null;

  // 그날 일정 장소가 전부 보이도록 카메라를 맞춤. 예전엔 initialRegion이 마운트 때 한 번만 적용돼서
  // 일정이 늦게 로딩되거나 Day를 넘기면 도시 중심에 머물러 마커가 화면 밖에 있는 경우가 많았음.
  // onMapReady 전에 카메라를 움직이면 네이티브 지도가 무시하므로 mapReady 이후에만 실행
  const coordsKey = valid.map((s) => `${s.latitude},${s.longitude}`).join("|");
  useEffect(() => {
    if (!mapReady || !mapRef.current) return;
    if (valid.length === 0) {
      // 일정 없는 날로 넘기면 여행 도시 중심으로
      if (cityCenter) mapRef.current.animateToRegion(cityCenter, 300);
      return;
    }
    if (valid.length === 1) {
      mapRef.current.animateToRegion(
        { latitude: valid[0].latitude!, longitude: valid[0].longitude!, latitudeDelta: 0.02, longitudeDelta: 0.02 },
        300
      );
      return;
    }
    mapRef.current.fitToCoordinates(
      valid.map((s) => ({ latitude: s.latitude!, longitude: s.longitude! })),
      { edgePadding: fitPadding ?? { top: 40, right: 40, bottom: 40, left: 40 }, animated: true }
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapReady, coordsKey]);

  const initialRegion = valid[0]
    ? { latitude: valid[0].latitude!, longitude: valid[0].longitude!, latitudeDelta: 0.05, longitudeDelta: 0.05 }
    : cityCenter
    ? cityCenter
    : userLocation
    ? { latitude: userLocation.latitude, longitude: userLocation.longitude, latitudeDelta: 0.05, longitudeDelta: 0.05 }
    : cityRegion(DEFAULT_CITY, 1.25);

  return (
    <MapView
      customMapStyle={MAP_STYLE}
      ref={mapRef}
      onMapReady={() => setMapReady(true)}
      style={{ height }}
      initialRegion={initialRegion}
      showsUserLocation
      // 우상단 내 위치 버튼은 여행기록 버튼과 겹치고 거슬려서 뺌(2026-11-14 사용자). 파란 점은 그대로
      showsMyLocationButton={false}
      showsCompass
    >
      {routePoints && routePoints.length > 1 && (
        <Polyline
          coordinates={routePoints}
          strokeColor={colors.primary}
          strokeWidth={3}
        />
      )}

      {valid.map((s, idx) => (
        <NumberMarker key={s.id} latitude={s.latitude!} longitude={s.longitude!} n={numberOf ? numberOf(s, idx) : idx + 1} title={s.activity} />
      ))}
    </MapView>
  );
});

export default ScheduleMap;

const styles = StyleSheet.create({
  numDot: {
    width: 24,
    height: 24,
    borderRadius: radius.md, borderCurve: "continuous",
    backgroundColor: colors.primary,
    borderWidth: 2,
    borderColor: colors.surface,
    justifyContent: "center",
    alignItems: "center",
  },
  numDotText: { fontSize: 11, fontWeight: "700", color: colors.textWhite },
});
