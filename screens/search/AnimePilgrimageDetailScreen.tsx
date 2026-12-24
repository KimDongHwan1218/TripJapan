import { useEffect, useMemo, useRef, useState } from "react";
import { View, TouchableOpacity, StyleSheet, ScrollView, FlatList } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { openLink } from "@/utils/openLink";
import Text from "@/components/ui/Text";
import Spinner from "@/components/ui/Spinner";
import MapView, { Region } from "react-native-maps";
import { CountPin, SettledMarker } from "@/components/NumberMarker";
import { clusterPoints } from "@/domain/mapCluster";
import { MAP_STYLE } from "@/config/mapStyle";
import { FavoritePlace, useFavorites } from "@/contexts/FavoritesContext";
import { useToast } from "@/contexts/ToastContext";
import { Ionicons } from "@expo/vector-icons";
import { iconSize, mapFlyMs, ui } from "@/styles/foundation";
import { CountTitle, InfoCard, InfoLines, Tags, type InfoLine } from "@/components/InfoCard";
import { useRoute, useNavigation, RouteProp } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { BackButton, Button, Chip, type } from "@/components/kit";
import EmptyState from "@/components/ui/EmptyState";
import { colors, spacing, radius } from "@/styles";
import { useAnimeSpots, AnimeSpot } from "./hooks/useAnimeSpots";
import type { SearchStackParamList } from "@/navigation/SearchStackNavigator";
import { CITY_META, JAPAN_REGION, nearestCity } from "@/constants/cities";
import { distanceKm, formatKm } from "@/domain/geo";
import { useTrip } from "@/contexts/TripContext";
import { kit, type as kitType } from "@/components/kit";


// 지도 준비 전/데이터 없음 상태의 fallback — 일본 전역이 보이는 정도(constants/cities)
const JAPAN_FALLBACK_REGION = JAPAN_REGION;
// 지도 머리 높이(와이어프레임 ⑱) — 예전엔 지도와 목록이 화면을 반씩 나눠 목록이 늘 좁았음
const MAP_H = 240;

type RouteProps = RouteProp<SearchStackParamList, "AnimePilgrimageDetail">;
type NavProp = NativeStackNavigationProp<SearchStackParamList>;

export default function AnimePilgrimageDetailScreen() {
  const route = useRoute<RouteProps>();
  const navigation = useNavigation<NavProp>();
  const { titleId, titleName } = route.params;

  const mapRef = useRef<MapView>(null);
  const { data, loading, error, refresh } = useAnimeSpots(titleId);
  const spots = useMemo(() => data?.spots ?? [], [data]);
  const cover = data?.cover ?? "";
  const [selectedSpot, setSelectedSpot] = useState<AnimeSpot | null>(null);
  const [mapReady, setMapReady] = useState(false);
  const [region, setRegion] = useState<Region>(JAPAN_FALLBACK_REGION);
  const { isFavorite, toggleFavorite } = useFavorites();
  const { showToast } = useToast();

  // 다시 시도하면 로딩 동안 지도가 내려갔다 새로 뜸 → 새 지도의 onMapReady를 다시 기다려야 카메라 맞춤이 먹힘
  useEffect(() => {
    if (loading) setMapReady(false);
  }, [loading]);


  // 정보 구조(2026-12-03 ia-audit 애니성지 작품 상세): 예전엔 핀을 하나씩 눌러야만 정보가 보였고 아래 패널은 빈 안내.
  // 1순위는 "어느 도시에 몇 곳" → 선택 전엔 도시별 목록(내 여행 도시 먼저, 그다음 많은 순)
  const { activeTrip } = useTrip();
  // 줄 요약용 "도심에서 몇 km"(사용자 #284 한 줄에 정보가 적음) — 도시 중심 좌표는 CITY_META 단일 출처
  const centerKm = useMemo(() => {
    const m = new Map<number, number>();
    spots.forEach((sp) => {
      const c = nearestCity(sp.latitude, sp.longitude);
      if (c) m.set(sp.id, distanceKm(sp, { latitude: CITY_META[c].center.lat, longitude: CITY_META[c].center.lng }));
    });
    return m;
  }, [spots]);
  const groups = useMemo(() => {
    const m = new Map<string, AnimeSpot[]>();
    spots.forEach((sp) => {
      const c = nearestCity(sp.latitude, sp.longitude);
      const k = c ? CITY_META[c].label.ko : "그 밖의 지역";
      m.set(k, [...(m.get(k) ?? []), sp]);
    });
    const mine = activeTrip ? CITY_META[activeTrip.city]?.label.ko : undefined;
    return [...m.entries()].sort((a, b) => (a[0] === mine ? -1 : b[0] === mine ? 1 : a[0] === "그 밖의 지역" ? 1 : b[0] === "그 밖의 지역" ? -1 : b[1].length - a[1].length));
  }, [spots, activeTrip]);
  const cityCount = groups.filter(([k]) => k !== "그 밖의 지역").length;
  // 와이어프레임 ⑱: 도시 칩으로 나눠 한 도시씩 봄. 기본은 첫 칩(내 여행 도시, 없으면 성지 많은 도시 — groups 정렬 순서)
  const [city, setCity] = useState<string | null>(null);
  const shownSpots = useMemo(() => (groups.find(([k]) => k === city) ?? groups[0])?.[1] ?? [], [groups, city]);
  const activeCity = (groups.find(([k]) => k === city) ?? groups[0])?.[0];
  const clusters = useMemo(() => clusterPoints(shownSpots, region), [shownSpots, region]);
  const insets = useSafeAreaInsets();
  // 카드를 누르면 그 자리에서 펼치고(설명·출처·길 찾기) 지도가 그곳으로 날아감. 다시 누르면 접음(웹사이트 성지 지도, 2026-12-24).
  // 예전엔 목록이 통째로 상세로 바뀌어 "목록"으로 되돌아가야 다음 성지를 볼 수 있었음
  const listRef = useRef<FlatList<AnimeSpot>>(null);
  const flyTo = (sp: AnimeSpot) => mapRef.current?.animateToRegion({ latitude: sp.latitude, longitude: sp.longitude, latitudeDelta: 0.02, longitudeDelta: 0.02 }, mapFlyMs);
  const pickSpot = (sp: AnimeSpot) => {
    if (selectedSpot?.id === sp.id) return setSelectedSpot(null);
    setSelectedSpot(sp);
    flyTo(sp);
  };
  // 핀을 누르면 목록도 그 카드로 — 아직 안 그려진 먼 카드면 근처로 먼저 간 뒤 한 번 더(onScrollToIndexFailed)
  const pickPin = (sp: AnimeSpot) => {
    setSelectedSpot(sp);
    flyTo(sp);
    const index = shownSpots.findIndex((x) => x.id === sp.id);
    if (index >= 0) listRef.current?.scrollToIndex({ index, viewPosition: 0, animated: true });
  };
  const toFavorite = (s: AnimeSpot): FavoritePlace => ({
    id: s.place_id!,
    name: s.name,
    address: "",
    thumbnail_url: cover,
    latitude: s.latitude,
    longitude: s.longitude,
    category: "anime",
    title_id: String(titleId),
  });
  const handleToggleSpot = async (s: AnimeSpot) => {
    try {
      await toggleFavorite(toFavorite(s));
    } catch {
      showToast("저장하지 못했어요. 잠시 후 다시 해주세요.", "error");
    }
  };

  // 지도가 initialRegion(일본 fallback)으로 뜬 뒤, 실제 성지 좌표 범위로 카메라를 맞춤.
  // onMapReady 전에 fitToCoordinates를 호출하면 네이티브 지도가 이를 무시해서
  // 세계지도 기본 위치(적도 부근)에 그대로 머무는 문제가 있었음 — mapReady를 기다려야 함.
  // animated로 카메라를 움직이면 애니메이션이 끝나기 전 마커가 먼저 배치돼 터치가
  // 씹히는 경우가 있어(특히 성지가 넓게 퍼진 작품) animated:false로 즉시 이동시킴.
  useEffect(() => {
    if (!mapReady || shownSpots.length === 0 || !mapRef.current) return;
    // 도시 칩으로 한 도시씩 보게 된 뒤(⑱) 성지가 1곳인 도시가 흔함 — 점 하나에 fitToCoordinates를 쓰면
    // 최대 확대(건물 한 채 크기)로 가서 주변이 안 보였음 → 한 곳이면 동네가 보이는 정도로 고정
    if (shownSpots.length === 1) {
      const [only] = shownSpots;
      mapRef.current.animateToRegion({ latitude: only.latitude, longitude: only.longitude, latitudeDelta: 0.02, longitudeDelta: 0.02 }, 0);
      return;
    }
    mapRef.current.fitToCoordinates(
      shownSpots.map((s) => ({ latitude: s.latitude, longitude: s.longitude })),
      { edgePadding: { top: 40, right: 40, bottom: 40, left: 40 }, animated: false }
    );
  }, [mapReady, shownSpots]);

  return (
    <View style={styles.container}>
      {/* 상단: 지도 머리(상태 표시줄 밑까지) + 떠 있는 뒤로 */}
      <View style={[styles.mapArea, { height: MAP_H + insets.top }]}>
        {loading ? (
          <View style={styles.mapLoading}>
            <Spinner onRetry={refresh} />
          </View>
        ) : (
          <MapView
            ref={mapRef}
            customMapStyle={MAP_STYLE}
            style={{ flex: 1 }}
            initialRegion={JAPAN_FALLBACK_REGION}
            onMapReady={() => setMapReady(true)}
            onRegionChangeComplete={setRegion}
            onPress={() => setSelectedSpot(null)}
          >
            {clusters.map((c) => {
              const single = c.items.length === 1 || c.samePoint;
              const isSelected = single && c.items.some((s) => s.id === selectedSpot?.id);
              return (
                <SettledMarker
                  key={c.key}
                  changeKey={`${c.items.length}:${isSelected}`}
                  coordinate={{ latitude: c.latitude, longitude: c.longitude }}
                  anchor={{ x: 0.5, y: 0.5 }}
                  onPress={(e) => {
                    e.stopPropagation();
                    if (single) return pickPin(c.items[0]);
                    mapRef.current?.fitToCoordinates(c.items, { edgePadding: { top: 60, right: 60, bottom: 60, left: 60 }, animated: true });
                  }}
                >
                  {c.items.length === 1 ? <View style={[styles.pin, isSelected && styles.pinSelected]} /> : <CountPin count={c.items.length} color={ui.ink} />}
                </SettledMarker>
              );
            })}
          </MapView>
        )}
      </View>

      <View style={[styles.back, { top: insets.top + spacing.sm }]} pointerEvents="box-none">
        <BackButton floating onPress={() => navigation.goBack()} />
      </View>

      {/* 하단: 작품 이름 + 도시 칩 + 성지 줄 */}
      <View style={styles.detailArea}>
        <View style={styles.head}>
          <Text style={kitType.t3} numberOfLines={2}>{titleName}</Text>
          {!loading && !error ? (
            <Text style={[kitType.t7, styles.meta]}>{`성지 ${spots.length}곳${cityCount > 0 ? ` · ${cityCount}개 도시` : ""}`}</Text>
          ) : null}
        </View>
        {!loading && !error && groups.length > 1 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} style={{ flexGrow: 0 }}>
            {groups.map(([k, list]) => (
              <Chip key={k} label={`${k} ${list.length}`} on={k === activeCity} onPress={() => { setCity(k); setSelectedSpot(null); }} />
            ))}
          </ScrollView>
        ) : null}
        {error && !loading ? (
          <View style={styles.emptyDetail}>
            <Ionicons name="cloud-offline-outline" size={iconSize.xl} color={colors.neutral300} />
            <Text style={styles.emptyDetailText}>성지 정보를 불러오지 못했어요</Text>
            <TouchableOpacity onPress={refresh} hitSlop={8} accessibilityRole="button">
              <Text style={styles.retryText}>다시 시도</Text>
            </TouchableOpacity>
          </View>
        ) : loading ? (
          <View style={styles.emptyDetail}>
            <Text style={styles.emptyDetailText}>성지 정보를 불러오는 중...</Text>
          </View>
        ) : (
          // 성지가 많은 작품은 120곳 — 가상 목록(17회차). 출처는 저작권상 숨기지 않음(와이어프레임 ⑱) — 접힌 카드에도 늘 보임
          <FlatList
            ref={listRef}
            data={shownSpots}
            extraData={selectedSpot?.id}
            keyExtractor={(sp) => String(sp.id)}
            showsVerticalScrollIndicator={false}
            style={styles.list}
            contentContainerStyle={styles.listPad}
            initialNumToRender={10}
            onScrollToIndexFailed={({ index, averageItemLength }) => {
              listRef.current?.scrollToOffset({ offset: averageItemLength * index, animated: false });
              setTimeout(() => listRef.current?.scrollToIndex({ index, viewPosition: 0, animated: true }), 100);
            }}
            // 도시가 하나면 위 '성지 N곳'과 같은 말이라 뺌
            ListHeaderComponent={shownSpots.length && groups.length > 1 ? <CountTitle title={`${activeCity ?? ""} 성지`.trim()} count={shownSpots.length} /> : null}
            // 성지가 0곳인 작품은 목록 자리가 빈 흰 화면으로만 남았음(2026-12-20 버그 찾기 14차) → 빈 화면 안내
            ListEmptyComponent={<EmptyState compact icon="film-outline" title="아직 등록된 성지가 없어요" description="성지를 모으는 중이에요" />}
            renderItem={({ item: sp }) => {
              const on = selectedSpot?.id === sp.id;
              const saved = sp.place_id !== null && isFavorite(sp.place_id);
              const lines: InfoLine[] = [];
              if (sp.scene_reference) lines.push({ icon: "film-outline", text: sp.scene_reference });
              const far: InfoLine[] = centerKm.has(sp.id) ? [{ icon: "location-outline", text: `${activeCity ?? "도심"} 중심에서 ${formatKm(centerKm.get(sp.id)!)}` }] : [];
              return (
                <InfoCard
                  selected={on}
                  onPress={() => pickSpot(sp)}
                  accessibilityLabel={sp.name}
                  right={
                    sp.place_id !== null ? (
                      <TouchableOpacity onPress={() => handleToggleSpot(sp)} hitSlop={12} accessibilityLabel={saved ? `${sp.name} 저장 취소` : `${sp.name} 저장`}>
                        <Ionicons name={saved ? "heart" : "heart-outline"} size={iconSize.m} color={saved ? ui.red : ui.sub} />
                      </TouchableOpacity>
                    ) : null
                  }
                  footer={
                    on ? (
                      <>
                        {sp.description ? <Text style={kitType.t6}>{sp.description}</Text> : null}
                        <Tags labels={(sp.detail_tags ?? "").split("/").map((t) => t.trim()).filter(Boolean)} />
                        <View style={styles.actions}>
                          <Button
                            label="길 찾기"
                            icon="navigate-outline"
                            size="s"
                            variant="fill"
                            outerStyle={styles.grow}
                            onPress={() => openLink(`https://www.google.com/maps/dir/?api=1&destination=${sp.latitude},${sp.longitude}`)}
                          />
                          {sp.cross_check_url ? <Button label="교차검증 자료" size="s" variant="line" outerStyle={styles.grow} onPress={() => openLink(sp.cross_check_url!)} /> : null}
                        </View>
                      </>
                    ) : null
                  }
                >
                  <Text style={kitType.t5} numberOfLines={2}>{sp.name}</Text>
                  <InfoLines lines={lines} numberOfLines={on ? 3 : 1} />
                  <View style={styles.actions}>
                    <View style={styles.grow}><InfoLines lines={far} /></View>
                  {sp.source_url ? (
                    <Text style={[kitType.t8, styles.source]} onPress={() => openLink(sp.source_url!)} suppressHighlighting>
                      출처 보기 ↗
                    </Text>
                  ) : null}
                  </View>
                </InfoCard>
              );
            }}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  mapArea: { position: "relative" },
  back: { position: "absolute", left: spacing.lg },
  head: { paddingHorizontal: kit.gutter, paddingTop: spacing.md },
  meta: { marginTop: spacing.xxs },
  chips: { gap: spacing.sm, paddingHorizontal: kit.gutter, paddingTop: spacing.sm },
  list: { marginTop: spacing.md, backgroundColor: ui.tint },
  listPad: { paddingHorizontal: kit.gutter, paddingTop: spacing.md, paddingBottom: spacing.xl, gap: spacing.sm },
  actions: { flexDirection: "row", gap: spacing.sm },
  grow: { flex: 1 },
  source: { color: ui.body },
  mapLoading: { flex: 1, justifyContent: "center", alignItems: "center" },
  // 핀은 진한 무색, 고른 것만 크게 + 빨강(다른 지도 화면과 같은 규칙)
  pin: { width: 16, height: 16, borderRadius: radius.sm, borderCurve: "continuous", borderWidth: 2, borderColor: colors.surface, backgroundColor: ui.ink },
  pinSelected: { width: 24, height: 24, borderRadius: radius.md, borderCurve: "continuous", borderWidth: 3, backgroundColor: ui.red },
  detailArea: { flex: 1, backgroundColor: colors.surface },
  emptyDetail: { flex: 1, justifyContent: "center", alignItems: "center", gap: spacing.sm, padding: spacing.lg },
  emptyDetailText: { ...type.t8, color: colors.textTertiary, textAlign: "center" },
  retryText: { ...type.t7, fontWeight: type.t5.fontWeight, color: colors.primary },
});
