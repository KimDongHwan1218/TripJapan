import React, { useMemo, useRef, useState } from "react";
import { Alert } from "react-native";
import { useRoute, useNavigation, RouteProp } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import MapView from "react-native-maps";
import { ScheduleStackParamList } from "@/navigation/ScheduleStackNavigator";
import { useTrip } from "@/contexts/TripContext";
import { CITY_META } from "@/constants/cities";
import { usePlaceSearch, poiDetails, reverseGeocode, type Place } from "./hooks/usePlaceSearch";
import { koreanOnly } from "@/utils/korean";
import { useRouteInfo } from "./hooks/useRouteInfo";
import TripEditSearchView from "./TripEditScreen.view.search";
import { useToast } from "@/contexts/ToastContext";
import type { Schedule, TripDay } from "@/contexts/TripContext";
import { ENV } from "@/config/env";

type RouteProps = RouteProp<ScheduleStackParamList, "TripEditScreen">;
type NavProp = NativeStackNavigationProp<ScheduleStackParamList>;

type DaySchedule = {
  day: TripDay;
  schedules: Schedule[];
};

type QuickPlace = { id: number | string; name: string; address: string; latitude: number | null; longitude: number | null };

export default function TripEditScreenContainer() {
  // 디자인 시안: B = 탭바 숨김(진단 G6). 실제 숨김은 MainTabNavigator의 TABBAR_HIDE_VARIANT가 처리
  // C·D는 화면 구조 시안(둘 다 탭바도 숨김)
  const route = useRoute<RouteProps>();
  const navigation = useNavigation<NavProp>();
  const { tripDayId } = route.params;

  const { activeTrip, tripDays, schedules, addSchedule, updateSchedule, deleteSchedule } = useTrip();

  // 이 화면은 메인 화면에서 넘겨받은 하루(tripDayId)만 편집한다
  const currentDayIndex = useMemo(() => {
    const idx = tripDays.findIndex((d) => d.id === tripDayId);
    return idx >= 0 ? idx : 0;
  }, [tripDays, tripDayId]);

  const mapRef = useRef<MapView>(null);

  // 장소 검색
  const [query, setQuery] = useState("");
  const [selectedPlace, setSelectedPlace] = useState<Place | null>(null);
  const [addingPlace, setAddingPlace] = useState(false);
  const {
    results: searchResults,
    searching,
    search: searchPlaces,
    clear: clearResults,
    resolvePlace,
  } = usePlaceSearch(activeTrip?.city);

  const handleSearch = () => {
    if (query.length >= 2) searchPlaces(query, { immediate: true });
  };

  // dayId별 로컬 순서 (드래그 순서 유지용) — key: dayId, value: 정렬된 scheduleId 배열
  const [localOrders, setLocalOrders] = useState<Record<number, number[]>>({});

  // 모든 day 섹션 데이터 (로컬 순서 적용)
  const schedulesByDay: DaySchedule[] = useMemo(() => {
    return tripDays.map((day) => {
      const raw = schedules.filter((s) => s.trip_day_id === day.id);
      const order = localOrders[day.id];
      if (!order) return { day, schedules: raw };

      // 저장된 순서대로 정렬, 순서에 없는 새 항목은 뒤에 추가
      const ordered = [
        ...order.map((id) => raw.find((s) => s.id === id)).filter(Boolean) as Schedule[],
        ...raw.filter((s) => !order.includes(s.id)),
      ];
      return { day, schedules: ordered };
    });
  }, [tripDays, schedules, localOrders]);

  const currentDay = schedulesByDay[currentDayIndex];

  // 이동 구간(거리/시간) — SchedulingScreen과 같은 훅 재사용. 여기서 수정한 순서/추가한
  // 장소가 바로 반영되도록 currentDay 기준으로 다시 계산함
  const mapSchedules = useMemo(
    () => currentDay?.schedules.filter((s) => s.latitude !== null && s.longitude !== null) ?? [],
    [currentDay]
  );
  const routeCoordinates = useMemo(
    () => mapSchedules.map((s) => ({ latitude: s.latitude!, longitude: s.longitude! })),
    [mapSchedules]
  );
  const routeInfo = useRouteInfo(routeCoordinates, "walking");

  // 지도 기본 region (도시 기준)
  const mapRegion = useMemo(() => {
    if (!activeTrip) return null;
    const meta = CITY_META[activeTrip.city];
    if (!meta) return null;
    return {
      latitude: meta.center.lat,
      longitude: meta.center.lng,
      latitudeDelta: meta.region.latDelta,
      longitudeDelta: meta.region.lngDelta,
    };
  }, [activeTrip]);

  const handleChangeQuery = (text: string) => {
    setQuery(text);
    setSelectedPlace(null);
    if (text.length >= 2) {
      searchPlaces(text);
    } else {
      clearResults();
    }
  };

  // 구글 자동완성 결과는 좌표가 없어서 고를 때 받아옴(resolvePlace) — 실패하면 선택 안 함
  // 검색어·결과는 그대로 둠 — 예전엔 결과를 지우고 검색어를 장소 이름으로 바꿨는데 검색 화면이 그대로라
  // "'장소명' 결과가 없어요"가 떴음(2026-11-14 사용자). 검색창을 다시 누르면 같은 결과로 돌아감
  const handleSelectPlace = async (picked: Place) => {
    const place = await resolvePlace(picked);
    if (!place) {
      Alert.alert("장소 정보를 불러오지 못했어요", "잠시 후 다시 시도해주세요.");
      return;
    }
    setSelectedPlace(place);
    // 지도를 선택된 장소로 이동
    mapRef.current?.animateToRegion(
      {
        latitude: place.latitude,
        longitude: place.longitude,
        latitudeDelta: 0.01,
        longitudeDelta: 0.01,
      },
      400
    );
  };

  // 시안 D: 여행 도시 추천 장소(관광지) — 다른 시안에선 불러오지 않음

  const { showToast } = useToast();

  // 성공 여부를 돌려줌 — 시안 E가 성공한 줄에만 "추가됨"을 표시
  const handleAddPlace = async (target: Place | QuickPlace | null = selectedPlace, time: string | null = null): Promise<boolean> => {
    const place = target; // 기본은 선택된 장소, 시안 D·E는 목록에서 바로 넘김
    if (!place || !currentDay) return false;
    setAddingPlace(true);
    try {
      await addSchedule(currentDay.day.id, {
        activity: place.name,
        // notes에 주소를 넣어서 목록에서 굵은 글씨(이름)와 얇은 글씨(주소)가 다른 내용을
        // 보여주게 함 — 예전엔 안 쓰고 항상 null이라 place_name과 activity가 똑같은
        // 이름을 반복해서 두 번째 줄이 있으나 마나였음
        notes: place.address || null,
        place_name: place.name,
        latitude: place.latitude,
        longitude: place.longitude,
        place_id: typeof place.id === "number" ? place.id : null,
        ...(time ? { time } : {}),
      });
      setSelectedPlace(null);
      // 검색 화면에 머물며 여러 곳을 연달아 추가하므로 검색어·결과는 그대로 둠
      showToast(`${place.name}을(를) Day ${currentDayIndex + 1}에 추가했어요`, "success");
      return true;
    } catch {
      Alert.alert("오류", "일정 추가에 실패했습니다.");
      return false;
    } finally {
      setAddingPlace(false);
    }
  };

  const handleDelete = async (scheduleId: number) => {
    try {
      await deleteSchedule(scheduleId);
    } catch {
      Alert.alert("오류", "일정 삭제에 실패했습니다.");
    }
  };

  const handleReorder = (newOrder: Schedule[]) => {
    const dayId = schedulesByDay[currentDayIndex]?.day.id;
    if (!dayId) return;
    setLocalOrders((prev) => ({ ...prev, [dayId]: newOrder.map((s) => s.id) }));
  };

  // 시안 C: 지도에 보이는 장소 아이콘(POI)을 누르면 그 장소를 바로 선택 — A는 길게 눌러야 하고 아이콘에서 조금만
  // 벗어나도 근처 다른 곳("교토시", 옆 가게)이 잡혔음(2026-10-08 실기기)
  const handlePoiClick = (poi: { coordinate: { latitude: number; longitude: number }; name: string; placeId: string }) => {
    setQuery("");
    clearResults();
    const id = `poi-${poi.placeId}`;
    setSelectedPlace({
      id,
      name: koreanOnly(poi.name.split("\n")[0]) ?? "선택한 위치", // 안드로이드는 "이름\n원어" 두 줄로 오기도 함
      address: "",
      thumbnail_url: null,
      latitude: poi.coordinate.latitude,
      longitude: poi.coordinate.longitude,
    });
    poiDetails(poi.placeId).then((d) => {
      if (d) setSelectedPlace((prev) => (prev?.id === id ? { ...prev, ...d } : prev));
    });
  };

  // 지도를 눌러 그 위치를 바로 일정으로 추가. 길게 눌러야 하는 건 알아채기 어려웠음(2026-11-07 사용자)
  const handleMapPress = (coordinate: { latitude: number; longitude: number }) => {
    setQuery("");
    clearResults();
    setSelectedPlace({
      id: `tap-${coordinate.latitude}-${coordinate.longitude}`,
      name: "선택한 위치",
      address: "",
      thumbnail_url: null,
      latitude: coordinate.latitude,
      longitude: coordinate.longitude,
    });
    mapRef.current?.animateToRegion(
      { ...coordinate, latitudeDelta: 0.01, longitudeDelta: 0.01 },
      400
    );
    reverseGeocode(coordinate.latitude, coordinate.longitude).then((geo) => {
      if (!geo) return;
      setSelectedPlace((prev) =>
        prev && prev.latitude === coordinate.latitude && prev.longitude === coordinate.longitude
          ? { ...prev, id: geo.placeId, name: geo.name, address: geo.address }
          : prev
      );
    });
  };

  // 목록에서 바로 추가(시안 D·E): 구글 자동완성은 좌표를 받아오고, DB 장소인데 좌표가 비었으면 상세에서 보충
  const quickAdd = async (input: Place | QuickPlace): Promise<boolean> => {
    let p: Place | QuickPlace = input;
    if (typeof p.id === "string" && p.id.startsWith("gpred-")) {
      const resolved = await resolvePlace(p as Place);
      if (!resolved) {
        Alert.alert("장소 정보를 불러오지 못했어요", "잠시 후 다시 시도해주세요.");
        return false;
      }
      p = resolved;
    }
    // 목록 API가 좌표를 주게 됐지만(서버 4518c74) 혹시 비어 있으면 상세에서 보충
    if (p.latitude == null && typeof p.id === "number") {
      try {
        const res = await fetch(`${ENV.API_BASE_URL}/places/${p.id}`);
        const d = await res.json();
        p = { ...p, latitude: d?.latitude ?? null, longitude: d?.longitude ?? null };
      } catch {}
    }
    return handleAddPlace(p);
  };

  const viewProps = {
    schedulesByDay,
    currentDayIndex,
    query,
    onChangeQuery: handleChangeQuery,
    onSearch: handleSearch,
    searchResults,
    selectedPlace,
    onSelectPlace: handleSelectPlace,
    onClearSearch: () => {
      setSelectedPlace(null);
      setQuery("");
      clearResults();
    },
    onAddPlace: () => handleAddPlace(),
    onAddPlaceAt: (time: string | null) => handleAddPlace(selectedPlace, time),
    // 시간 없음은 "00:00"으로 저장(domain/schedule이 숨김)
    onSetTime: (id: number, time: string | null) => updateSchedule(id, { time: time ?? "00:00" }),
    addingPlace,
    mapRef,
    mapRegion,
    onMapLongPress: handleMapPress,
    onRename: (id: number, name: string) => updateSchedule(id, { activity: name, place_name: name }),
    onReorder: handleReorder,
    onDelete: handleDelete,
    segments: routeInfo?.segments,
    onDone: () => navigation.goBack(),
  };
  return (
    <TripEditSearchView
      {...viewProps}
      cityKey={activeTrip?.city ?? ""}
      searching={searching}
      onPoiClick={handlePoiClick}
      onQuickAdd={async (p) => {
        if (!(await quickAdd(p))) throw new Error("add failed");
      }}
    />
  );
}
