import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { View, TouchableOpacity, StyleSheet, ScrollView, FlatList, BackHandler } from "react-native";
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
import { iconSize, tabular } from "@/styles/foundation";
import { useRoute, useNavigation, useFocusEffect, RouteProp } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { BackButton, Chip, Press, type } from "@/components/kit";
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
  // 폰 뒤로 버튼도 화면 안 '목록'과 같게 — 성지를 골랐으면 목록으로. 예전엔 하드웨어 뒤로가 작품 목록까지 나갔음(코드 리뷰,
  // FavoritesScreen.container와 같은 방식)
  useFocusEffect(
    useCallback(() => {
      if (!selectedSpot) return undefined;
      const sub = BackHandler.addEventListener("hardwareBackPress", () => {
        setSelectedSpot(null);
        return true;
      });
      return () => sub.remove();
    }, [selectedSpot]),
  );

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
  const pickSpot = (sp: AnimeSpot) => {
    setSelectedSpot(sp);
    mapRef.current?.animateToRegion({ latitude: sp.latitude, longitude: sp.longitude, latitudeDelta: 0.02, longitudeDelta: 0.02 }, 300);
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
                    if (single) return setSelectedSpot(c.items[0]);
                    mapRef.current?.fitToCoordinates(c.items, { edgePadding: { top: 60, right: 60, bottom: 60, left: 60 }, animated: true });
                  }}
                >
                  {c.items.length === 1 ? <View style={[styles.pin, isSelected && styles.pinSelected]} /> : <CountPin count={c.items.length} />}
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
        ) : !selectedSpot ? (
          loading ? (
            <View style={styles.emptyDetail}>
              <Text style={styles.emptyDetailText}>성지 정보를 불러오는 중...</Text>
            </View>
          ) : (
            // 성지가 많은 작품은 120곳 — 가상 목록(17회차). 줄마다 장면·출처·저장(와이어프레임 ⑱, 출처는 저작권상 숨기지 않음)
            <FlatList
              data={shownSpots}
              keyExtractor={(sp) => String(sp.id)}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ paddingBottom: 24 }}
              initialNumToRender={15}
              ItemSeparatorComponent={() => <View style={styles.spotSep} />}
              // 성지가 0곳인 작품은 목록 자리가 빈 흰 화면으로만 남았음(2026-12-20 버그 찾기 14차) → 빈 화면 안내
              ListEmptyComponent={<EmptyState compact icon="film-outline" title="아직 등록된 성지가 없어요" description="성지를 모으는 중이에요" />}
              renderItem={({ item: sp }) => (
                <Press onPress={() => pickSpot(sp)} scaleTo={0.985} pressedBg={kit.press} style={styles.spotRow}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={kitType.t5} numberOfLines={1}>{sp.name}</Text>
                    {/* 장면 설명이 길면 한 줄 말줄임에 '출처 보기'까지 잘렸음(CI #504 "…출처 보기…") →
                        장면만 줄이고 출처 링크는 따로 두어 항상 보이게(저작권상 출처를 숨기지 않음) */}
                    {/* 한 줄 요약: 도심 거리(숫자 먼저) · 장면 · 출처 — 거리는 줄지 않게, 장면만 말줄임 */}
                    <View style={styles.metaRow}>
                      {centerKm.has(sp.id) ? (
                        <Text style={[kitType.t7, tabular, styles.metaKm]}>
                          {`도심 ${formatKm(centerKm.get(sp.id)!)}`}
                          {sp.scene_reference || sp.source_url ? " · " : ""}
                        </Text>
                      ) : null}
                      {sp.scene_reference ? (
                        <Text style={[kitType.t7, styles.metaScene]} numberOfLines={1}>
                          {sp.scene_reference}
                          {sp.source_url ? " · " : ""}
                        </Text>
                      ) : null}
                      {sp.source_url ? (
                        <Text style={[kitType.t7, styles.sourceInline]} onPress={() => openLink(sp.source_url!)} suppressHighlighting>
                          출처 보기 ↗
                        </Text>
                      ) : null}
                    </View>
                  </View>
                  {sp.place_id !== null ? (
                    <TouchableOpacity onPress={() => handleToggleSpot(sp)} hitSlop={8} accessibilityLabel={isFavorite(sp.place_id) ? `${sp.name} 저장 취소` : `${sp.name} 저장`}>
                      <Ionicons
                        name={isFavorite(sp.place_id) ? "heart" : "heart-outline"}
                        size={iconSize.m}
                        color={isFavorite(sp.place_id) ? colors.primary : colors.textPrimary}
                      />
                    </TouchableOpacity>
                  ) : null}
                </Press>
              )}
            />
          )
        ) : (
          <ScrollView contentContainerStyle={styles.detailContent} showsVerticalScrollIndicator={false}>
            <TouchableOpacity onPress={() => setSelectedSpot(null)} hitSlop={8} style={styles.backToList} accessibilityLabel="성지 목록으로">
              <Ionicons name="chevron-back" size={iconSize.s} color={kit.text2} />
              <Text style={[kitType.t7, { color: kit.text2, fontWeight: "600" }]}>목록</Text>
            </TouchableOpacity>
            <View style={styles.nameRow}>
              <Text style={[styles.detailName, { flex: 1 }]} numberOfLines={2}>{selectedSpot.name}</Text>
              {selectedSpot.place_id !== null ? (
                <TouchableOpacity onPress={() => handleToggleSpot(selectedSpot)} hitSlop={8} accessibilityLabel="저장">
                  <Ionicons
                    name={isFavorite(selectedSpot.place_id) ? "heart" : "heart-outline"}
                    size={iconSize.l}
                    color={isFavorite(selectedSpot.place_id) ? colors.primary : colors.textPrimary}
                  />
                </TouchableOpacity>
              ) : null}
            </View>

            {selectedSpot.scene_reference ? (
              <View style={styles.sceneBadge}>
                <Ionicons name="film-outline" size={iconSize.s} color={colors.primary} />
                <Text style={styles.sceneBadgeText}>{selectedSpot.scene_reference}</Text>
              </View>
            ) : null}

            {selectedSpot.description ? (
              <Text style={styles.detailDesc}>{selectedSpot.description}</Text>
            ) : null}

            {selectedSpot.detail_tags ? (
              <View style={styles.tagRow}>
                {selectedSpot.detail_tags
                  .split("/")
                  .map((t) => t.trim())
                  .filter(Boolean)
                  .map((tag, i) => (
                    <View key={i} style={styles.tagChip}>
                      <Text style={styles.tagChipText}>{tag}</Text>
                    </View>
                  ))}
              </View>
            ) : null}

            <View style={styles.sourceRow}>
              {selectedSpot.source_url ? (
                <TouchableOpacity onPress={() => openLink(selectedSpot.source_url!)}>
                  <Text style={styles.sourceLink}>출처 보기 ↗</Text>
                </TouchableOpacity>
              ) : null}
              {selectedSpot.cross_check_url ? (
                <TouchableOpacity onPress={() => openLink(selectedSpot.cross_check_url!)}>
                  <Text style={styles.sourceLink}>교차검증 자료 ↗</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          </ScrollView>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.md,
    height: 52,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
  },
  backBtn: { padding: 4 },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  headerTitle: { ...type.t5, flex: 1, textAlign: "center", fontWeight: "700", color: colors.textPrimary },

  mapArea: { position: "relative" },
  back: { position: "absolute", left: spacing.lg },
  head: { paddingHorizontal: kit.gutter, paddingTop: 16 },
  meta: { marginTop: 4 },
  chips: { gap: 8, paddingHorizontal: kit.gutter, paddingTop: 12, paddingBottom: 4 },
  // 위아래 12 → 8, 이름–요약 4 → 2: 성지 줄 약 62(예전 70) + 얇은 선(사용자 #284 한 화면 정보 적음)
  spotRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: kit.gutter, paddingVertical: 8 },
  spotSep: { height: StyleSheet.hairlineWidth, backgroundColor: colors.borderSubtle, marginHorizontal: kit.gutter },
  metaKm: { flexShrink: 0, color: colors.textSecondary },
  sourceInline: { fontWeight: "600", color: colors.primary, flexShrink: 0 },
  metaRow: { flexDirection: "row", alignItems: "center" },
  metaScene: { flexShrink: 1 },
  mapLoading: { flex: 1, justifyContent: "center", alignItems: "center" },
  pin: {
    width: 16,
    height: 16,
    borderRadius: radius.sm, borderCurve: "continuous",
    borderWidth: 2,
    borderColor: colors.surface,
    backgroundColor: colors.primary,
  },
  pinSelected: {
    width: 22,
    height: 22,
    borderRadius: radius.md, borderCurve: "continuous",
    borderWidth: 3,
  },

  detailArea: {
    flex: 1,
    backgroundColor: colors.surface,
  },
  backToList: { flexDirection: "row", alignItems: "center", gap: 2, alignSelf: "flex-start" },
  emptyDetail: { flex: 1, justifyContent: "center", alignItems: "center", gap: 8, padding: spacing.lg },
  emptyDetailText: { ...type.t8, color: colors.textTertiary, textAlign: "center" },
  retryText: { ...type.t7, fontWeight: "600", color: colors.primary },

  detailContent: { padding: spacing.lg, gap: 12 },
  detailName: { ...type.t5, fontWeight: "700", color: colors.textPrimary },

  sceneBadge: { flexDirection: "row", alignItems: "center", gap: 4, alignSelf: "flex-start" },
  sceneBadgeText: { ...type.t8, fontWeight: "600", color: colors.primary },

  detailDesc: { ...type.t6, lineHeight: 20, color: colors.textSecondary },

  tagRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  tagChip: {
    backgroundColor: colors.neutral100,
    borderRadius: radius.sm,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  tagChipText: { ...type.t8, color: colors.textTertiary },

  sourceRow: { flexDirection: "row", gap: 16, marginTop: 4 },
  sourceLink: { ...type.t8, fontWeight: "600", color: colors.primary },
});
