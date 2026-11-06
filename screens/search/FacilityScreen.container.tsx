import React, { useCallback, useEffect, useRef, useState } from "react";
import MapView, { Region } from "react-native-maps";
import { useNavigation, useRoute, RouteProp } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import * as Location from "expo-location";
import { CITY_META, type TripCity } from "@/constants/cities";
import { useTrip } from "@/contexts/TripContext";
import { SearchStackParamList } from "@/navigation/SearchStackNavigator";
import { MapCenter, useFacilities, useFacilityKinds } from "./hooks/useFacilities";
import FacilityScreenView from "./FacilityScreen.view";

type Nav = NativeStackNavigationProp<SearchStackParamList, "FacilityScreen">;

const DELTA = 0.04; // 처음 보여줄 범위(약 4km)
const MIN_RADIUS = 1500;
const MAX_RADIUS = 30000;
// 한국에서 여행을 준비할 때 지도가 내 위치로 가면 아무것도 안 나옴 — 일본 안일 때만 내 위치로 이동.
// 위경도 네모 하나로는 한반도가 들어감(실기기: 대구에서 지도가 대구로 가서 0곳) → 위도 31도 위는 동경 129.6도 동쪽만. 31도 아래는 오키나와
const inJapan = (lat: number, lng: number) => lat >= 24 && lat <= 46 && lng <= 146 && lng >= (lat < 31 ? 122 : 129.6);

const radiusOf = (r: Region) => Math.round(Math.min(MAX_RADIUS, Math.max(MIN_RADIUS, (r.latitudeDelta * 111000) / 2)));
const toRegion = (latitude: number, longitude: number): Region => ({ latitude, longitude, latitudeDelta: DELTA, longitudeDelta: DELTA });

export default function FacilityScreenContainer() {
  const navigation = useNavigation<Nav>();
  const route = useRoute<RouteProp<SearchStackParamList, "FacilityScreen">>();
  const { activeTrip } = useTrip();
  const { data: kinds } = useFacilityKinds();
  const mapRef = useRef<MapView>(null);

  const [picked, setPicked] = useState<string | null>(route.params?.kind ?? null);
  const kind = kinds?.find((k) => k.key === picked) ?? kinds?.[0] ?? null;

  const startCity = (activeTrip?.city ?? "Tokyo") as TripCity;
  const [city, setCity] = useState<TripCity | null>(startCity);
  const [initialRegion] = useState(() => toRegion(CITY_META[startCity].center.lat, CITY_META[startCity].center.lng));
  const [center, setCenter] = useState<MapCenter>({ lat: initialRegion.latitude, lng: initialRegion.longitude, radius: radiusOf(initialRegion) });
  const [selected, setSelected] = useState<string | null>(null); // 누른 핀(같은 좌표 묶음)

  const { items, loading, error, retry } = useFacilities(kind?.key ?? null, center);

  useEffect(() => {
    (async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== "granted") return;
        const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        const { latitude, longitude } = loc.coords;
        if (!inJapan(latitude, longitude)) return;
        setCity(null);
        mapRef.current?.animateToRegion(toRegion(latitude, longitude), 300);
      } catch {
        // 위치를 못 받으면 도시 중심 그대로
      }
    })();
  }, []);

  const handlePressCity = useCallback((c: TripCity) => {
    setCity(c);
    setSelected(null);
    mapRef.current?.animateToRegion(toRegion(CITY_META[c].center.lat, CITY_META[c].center.lng), 300);
  }, []);

  const handleRegionChange = useCallback((r: Region, details?: { isGesture?: boolean }) => {
    if (details?.isGesture) setCity(null);
    setCenter((prev) => {
      const radius = radiusOf(r);
      // 탭이나 시트 조작으로 생기는 미세한 변화에는 다시 조회하지 않음
      const moved = Math.abs(prev.lat - r.latitude) > 0.001 || Math.abs(prev.lng - r.longitude) > 0.001 || prev.radius !== radius;
      return moved ? { lat: r.latitude, lng: r.longitude, radius } : prev;
    });
  }, []);

  return (
    <FacilityScreenView
      kinds={kinds ?? []}
      kind={kind}
      city={city}
      items={items}
      loading={loading}
      error={error}
      selected={selected}
      mapRef={mapRef}
      initialRegion={initialRegion}
      onBack={() => navigation.goBack()}
      onSelectKind={(k) => {
        setPicked(k);
        setSelected(null);
      }}
      onSelectCity={handlePressCity}
      onSelectPin={setSelected}
      onRegionChange={handleRegionChange}
      onRetry={retry}
      onPressItem={(id) => navigation.navigate("DetailScreen", { placeId: id })}
    />
  );
}
