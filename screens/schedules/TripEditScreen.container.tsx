import React, { useEffect, useMemo, useRef, useState } from "react";
import { Alert } from "react-native";
import { useRoute, useNavigation, RouteProp } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import MapView from "react-native-maps";
import { ScheduleStackParamList } from "@/navigation/ScheduleStackNavigator";
import { useFavorites } from "@/contexts/FavoritesContext";
import { useTrip } from "@/contexts/TripContext";
import { CITY_META, nearestCity } from "@/constants/cities";
import { usePlaceSearch, poiDetails, reverseGeocode, type Place } from "./hooks/usePlaceSearch";
import { koreanOnly } from "@/utils/korean";
import { useRouteInfo, type RouteSegment } from "@/hooks/useRouteInfo";
import TripEditSearchView from "./TripEditScreen.view.search";
import { useToast } from "@/contexts/ToastContext";
import type { Schedule } from "@/contexts/TripContext";
import { ENV } from "@/config/env";
import { groupSchedulesByDay, type DaySchedule } from "@/domain/schedule";

type RouteProps = RouteProp<ScheduleStackParamList, "TripEditScreen">;
type NavProp = NativeStackNavigationProp<ScheduleStackParamList>;

type QuickPlace = { id: number | string; name: string; address: string; latitude: number | null; longitude: number | null };

// 목록 API가 좌표를 주게 됐지만(서버 4518c74) 혹시 비어 있으면 상세에서 보충 — 바로 추가·미리 보기 둘 다 씀
async function fillCoords<T extends Place | QuickPlace>(p: T): Promise<T> {
  if (p.latitude != null || typeof p.id !== "number") return p;
  try {
    const res = await fetch(`${ENV.API_BASE_URL}/places/${p.id}`);
    if (!res.ok) return p;
    const d = await res.json();
    return { ...p, latitude: d?.latitude ?? null, longitude: d?.longitude ?? null };
  } catch {
    return p;
  }
}

export default function TripEditScreenContainer() {
  // 디자인 시안: B = 탭바 숨김(진단 G6). 실제 숨김은 MainTabNavigator의 TABBAR_HIDE_VARIANT가 처리
  // C·D는 화면 구조 시안(둘 다 탭바도 숨김)
  const route = useRoute<RouteProps>();
  const navigation = useNavigation<NavProp>();
  const { tripDayId } = route.params;

  const { activeTrip, tripDays, schedules, addSchedule, updateSchedule, deleteSchedule, reorderSchedules } = useTrip();
  // 검색 빈 화면의 '저장한 곳'(정보 구조 15회차): 둘러보기에서 하트로 모아 둔 곳을 이 도시 것만 바로 담기 — 지금까진 다시 검색해야 했음
  const { favorites } = useFavorites();
  const savedHere = useMemo<Place[]>(
    () =>
      favorites
        .filter((f) => f.latitude != null && f.longitude != null && !f.title_id && nearestCity(f.latitude, f.longitude) === activeTrip?.city)
        .map((f) => ({ id: f.id, name: f.name, latitude: f.latitude!, longitude: f.longitude!, address: f.address, category: f.category, thumbnail_url: f.thumbnail_url || null, source: "tabi" as const })),
    [favorites, activeTrip?.city],
  );

  // 이 화면은 메인 화면에서 넘겨받은 하루(tripDayId)만 편집한다
  const foundIndex = useMemo(() => tripDays.findIndex((d) => d.id === tripDayId), [tripDays, tripDayId]);
  const currentDayIndex = foundIndex >= 0 ? foundIndex : 0;
  // 보던 여행이 바뀌어(앱 시작 직후 캐시 여행 → 실제 여행 교체 등) 이 날이 없으면, 예전엔 0번으로 넘어가
  // 다른 여행의 Day 1에 저장됐음(2026-12-02 코드 리뷰) → 추가를 막고 일정 화면으로 돌아감
  const dayMissing = tripDays.length > 0 && foundIndex < 0;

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

  // 장소 선택 번호. 결과 줄을 눌러 좌표를 받아오는 동안(구글 상세·DB 상세, 느리면 몇 초) 다른 줄·지도·POI를 누르거나
  // 검색을 지우면, 늦게 온 앞 응답이 새 선택을 덮고 지도를 엉뚱한 곳으로 옮겼음. 화면을 나간 뒤 실패 Alert가 다른 화면에 뜨기도 함
  // → 선택이 바뀔 때마다 번호를 올리고, 응답이 왔을 때 번호가 그대로일 때만 반영
  const selectSeq = useRef(0);
  useEffect(() => () => {
    selectSeq.current++;
  }, []);

  const handleSearch = () => {
    if (query.length >= 2) searchPlaces(query, { immediate: true });
  };

  // 모든 day 섹션 데이터. 순서는 서버에 저장된 sort_order(TripContext.reorderSchedules) — 예전엔 이 화면 상태에만
  // 있어서 일정 화면으로 돌아가면 초기화됐음(2026-11-26)
  const schedulesByDay: DaySchedule[] = useMemo(
    () => groupSchedulesByDay(tripDays, schedules),
    [tripDays, schedules]
  );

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
  // 경로 구간은 좌표 있는 일정끼리만 계산되는데 목록은 전체 일정의 index로 구간을 붙임 → 좌표 없는 일정이 하나라도
  // 끼면 그 뒤 구간 글자가 전부 한 칸씩 밀렸음. 목록 index i(i → i+1)에 맞춰 다시 줄 세움(둘 다 좌표 있을 때만)
  const listSegments = useMemo(() => {
    const segs = routeInfo?.segments;
    if (!segs || !currentDay) return undefined;
    const list = currentDay.schedules;
    return list.map((s, i) => {
      const next = list[i + 1];
      if (!next) return undefined;
      const k = mapSchedules.indexOf(s);
      return k >= 0 && mapSchedules[k + 1] === next ? segs[k] : undefined;
    }) as (RouteSegment | undefined)[];
  }, [routeInfo, currentDay, mapSchedules]);

  // 지도 기본 region (도시 기준). 지도에 region으로 넘겨서, 새 객체가 오면 지도가 그 자리로 다시 감 —
  // activeTrip 전체에 걸면 앱 시작 직후 여행 정보가 새로 올 때(저장본 → 서버) 장소로 옮겨 둔 지도가 도시 가운데로 튀었음
  // (코드 리뷰 'TripEdit' 6번, 2026-12-03 오토파일럿 22회차) → 도시가 바뀔 때만 새로 만듦
  const tripCity = activeTrip?.city;
  const mapRegion = useMemo(() => {
    if (!tripCity) return null;
    const meta = CITY_META[tripCity];
    if (!meta) return null;
    return {
      latitude: meta.center.lat,
      longitude: meta.center.lng,
      latitudeDelta: meta.region.latDelta,
      longitudeDelta: meta.region.lngDelta,
    };
  }, [tripCity]);

  const handleChangeQuery = (text: string) => {
    setQuery(text);
    selectSeq.current++;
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
    // DB 장소인데 좌표가 비어 있으면 상세에서 채움 — 예전엔 미리 보기 길만 보충이 없어서
    // animateToRegion에 null이 들어갔음(2026-12-02 코드 리뷰). 못 채우면 선택 안 함
    const my = ++selectSeq.current;
    const resolved = await resolvePlace(picked);
    const place = resolved ? ((await fillCoords(resolved)) as Place) : null;
    if (my !== selectSeq.current) return;
    if (!place || !Number.isFinite(place.latitude) || !Number.isFinite(place.longitude)) {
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

  useEffect(() => {
    if (!dayMissing) return;
    showToast("여행이 바뀌어서 일정 화면으로 돌아갔어요", "error");
    navigation.goBack();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dayMissing]);

  // 추가 요청 중인지 바로 아는 표시. 버튼의 disabled(addingPlace·addingId 상태)는 다음 렌더부터라 '추가'를 빠르게 두 번
  // 누르면 같은 장소가 일정에 두 번 들어갔음. 목록 바로 추가는 좌표 받아오는 동안(resolvePlace) 아직 addingPlace도 안 켜져 더 쉬웠음
  const addingRef = useRef(false);
  const exclusive = async (run: () => Promise<boolean>): Promise<boolean> => {
    if (addingRef.current) return false;
    addingRef.current = true;
    try {
      return await run();
    } finally {
      addingRef.current = false;
    }
  };

  // 성공 여부를 돌려줌 — 시안 E가 성공한 줄에만 "추가됨"을 표시
  const handleAddPlace = (target: Place | QuickPlace | null = selectedPlace, time: string | null = null): Promise<boolean> =>
    exclusive(() => addPlace(target, time));
  const addPlace = async (target: Place | QuickPlace | null, time: string | null): Promise<boolean> => {
    const place = target; // 기본은 선택된 장소, 시안 D·E는 목록에서 바로 넘김
    if (!place || !currentDay || dayMissing) return false;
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
      Alert.alert("오류", "일정 추가에 실패했어요.");
      return false;
    } finally {
      setAddingPlace(false);
    }
  };

  // 지우는 중인 일정 id. 잠든 서버면 삭제 응답이 30초+ 걸리는데 그동안 줄이 그대로라 ⋯ → 삭제를 또 누르면
  // 같은 DELETE가 두 번 나갔고, 늦게 끝난 쪽이 404라 이미 지워졌는데도 '삭제에 실패했어요'가 떴음(55회차 코드 점검)
  const deletingIds = useRef(new Set<number>());
  const handleDelete = async (scheduleId: number) => {
    if (deletingIds.current.has(scheduleId)) return;
    deletingIds.current.add(scheduleId);
    try {
      await deleteSchedule(scheduleId);
    } catch {
      Alert.alert("오류", "일정 삭제에 실패했어요.");
    } finally {
      deletingIds.current.delete(scheduleId);
    }
  };

  const handleReorder = (newOrder: Schedule[]) => {
    const dayId = schedulesByDay[currentDayIndex]?.day.id;
    if (!dayId) return;
    reorderSchedules(dayId, newOrder.map((s) => s.id)).catch(() => showToast("순서를 저장하지 못했어요"));
  };

  // 시안 C: 지도에 보이는 장소 아이콘(POI)을 누르면 그 장소를 바로 선택 — A는 길게 눌러야 하고 아이콘에서 조금만
  // 벗어나도 근처 다른 곳("교토시", 옆 가게)이 잡혔음(2026-10-08 실기기)
  const handlePoiClick = (poi: { coordinate: { latitude: number; longitude: number }; name: string; placeId: string }) => {
    selectSeq.current++;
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
    selectSeq.current++;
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
  const quickAdd = (input: Place | QuickPlace): Promise<boolean> => exclusive(async () => {
    let p: Place | QuickPlace = input;
    if (typeof p.id === "string" && p.id.startsWith("gpred-")) {
      const resolved = await resolvePlace(p as Place);
      if (!resolved) {
        Alert.alert("장소 정보를 불러오지 못했어요", "잠시 후 다시 시도해주세요.");
        return false;
      }
      p = resolved;
    }
    // 좌표 보충(/places/:id)이 401·500·연결 실패면 넣지 않음 — 전엔 좌표 없이 일정에 들어가 지도·경로에 안 나왔음.
    // 미리 보기(handleSelectPlace)와 같은 안내(2026-12-26 오토파일럿, 테스트 81차 의심점)
    const filled = await fillCoords(p);
    if (!Number.isFinite(filled.latitude) || !Number.isFinite(filled.longitude)) {
      Alert.alert("장소 정보를 불러오지 못했어요", "잠시 후 다시 시도해주세요.");
      return false;
    }
    return addPlace(filled, null);
  });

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
      selectSeq.current++;
      setSelectedPlace(null);
      setQuery("");
      clearResults();
    },
    onAddPlace: () => handleAddPlace(),
    onAddPlaceAt: (time: string | null) => handleAddPlace(selectedPlace, time),
    // 시간 없음은 "00:00"으로 저장(domain/schedule이 숨김)
    onSetTime: (id: number, time: string | null) =>
      updateSchedule(id, { time: time ?? "00:00" }).catch(() => showToast("시간을 저장하지 못했어요", "error")),
    addingPlace,
    mapRef,
    mapRegion,
    onMapLongPress: handleMapPress,
    onRename: (id: number, name: string) =>
      updateSchedule(id, { activity: name, place_name: name }).catch(() => showToast("이름을 바꾸지 못했어요", "error")),
    onReorder: handleReorder,
    onDelete: handleDelete,
    segments: listSegments,
    onDone: () => navigation.goBack(),
  };
  return (
    <TripEditSearchView
      {...viewProps}
      cityKey={activeTrip?.city ?? ""}
      saved={savedHere}
      searching={searching}
      onPoiClick={handlePoiClick}
      onQuickAdd={async (p) => {
        if (!(await quickAdd(p))) throw new Error("add failed");
      }}
    />
  );
}
