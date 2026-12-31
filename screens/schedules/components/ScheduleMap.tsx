import React, { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import MapView, { Polyline } from "react-native-maps";
import { MAP_STYLE } from "@/config/mapStyle";
import * as Location from "expo-location";
import { colors } from "@/styles";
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

  const valid = schedules.filter((s) => s.latitude !== null && s.longitude !== null);
  // 일정이 없을 때 "내 위치 → 도쿄" 순으로 잡아서 교토 여행인데 도쿄가 보이던 버그(2026-10-08 실기기) → 여행 도시 중심 우선
  const meta = city ? CITY_META[city as TripCity] : undefined;
  // 권한은 파란 점(showsUserLocation) 때문에 계속 묻지만(이미 정했으면 창 없이 바로 돌아옴),
  // GPS 한 번 켜기는 내 위치가 첫 화면 중심이 될 때(일정 좌표도 도시도 없을 때)만 — 예전엔 지도가 뜰 때마다 켰는데
  // 부르는 두 곳(일정 탭·지난 여행)은 늘 도시를 넘겨 받은 값을 쓰지 않았음(code-review.md 니루톡·일정 4)
  const needUserCenter = !valid.length && !meta;
  useEffect(() => {
    let alive = true;
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted" || !needUserCenter) return;
      const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      if (alive) setUserLocation({ latitude: loc.coords.latitude, longitude: loc.coords.longitude });
    })().catch(() => {});
    return () => {
      alive = false;
    };
    // 처음 뜰 때 한 번만(예전과 같음) — 나중에 일정이 생겨도 initialRegion은 이미 적용돼 다시 받을 필요 없음
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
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

