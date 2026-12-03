import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { View, TouchableOpacity, StyleSheet, ScrollView, Linking } from "react-native";
import Text from "@/components/ui/Text";
import Spinner from "@/components/ui/Spinner";
import MapView, { Region } from "react-native-maps";
import { CountPin, SettledMarker } from "@/components/NumberMarker";
import { clusterPoints } from "@/domain/mapCluster";
import { MAP_STYLE } from "@/config/mapStyle";
import { FavoritePlace, useFavorites } from "@/contexts/FavoritesContext";
import { useToast } from "@/contexts/ToastContext";
import { Ionicons } from "@expo/vector-icons";
import { useRoute, useNavigation, RouteProp } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { SubTop } from "@/components/kit";
import { colors, spacing, radius } from "@/styles";
import { ENV } from "@/config/env";
import type { SearchStackParamList } from "@/navigation/SearchStackNavigator";
import { CITY_META, JAPAN_REGION, type TripCity } from "@/constants/cities";
import { distanceKm } from "@/domain/geo";
import { useTrip } from "@/contexts/TripContext";
import { ListRow, kit, type as kitType } from "@/components/kit";

// 성지 → 가장 가까운 여행 도시(CITY_META, 80km 안). 목록을 도시별로 묶는 데만 씀
const NEAR_CITY_KM = 80;
function nearestCity(lat: number, lng: number): TripCity | null {
  let best: TripCity | null = null;
  let bestKm = NEAR_CITY_KM;
  (Object.keys(CITY_META) as TripCity[]).forEach((c) => {
    const km = distanceKm({ latitude: lat, longitude: lng }, { latitude: CITY_META[c].center.lat, longitude: CITY_META[c].center.lng });
    if (km < bestKm) {
      bestKm = km;
      best = c;
    }
  });
  return best;
}

const API_BASE = ENV.API_BASE_URL;

type Grade = "A" | "B" | "C" | "D";

// 지도 준비 전/데이터 없음 상태의 fallback — 일본 전역이 보이는 정도(constants/cities)
const JAPAN_FALLBACK_REGION = JAPAN_REGION;

type Spot = {
  id: number;
  place_id: number | null; // 즐겨찾기용 places 행(서버 scripts/syncAnimePlaces.js)
  spot_id: string | null;
  name: string;
  theme_tags: string | null;
  detail_tags: string | null;
  latitude: number;
  longitude: number;
  description: string | null;
  scene_reference: string | null;
  source_url: string | null;
  cross_check_url: string | null;
  verification_grade: Grade | null;
  coordinate_status: string | null;
  photo_rights_status: string | null;
};

type RouteProps = RouteProp<SearchStackParamList, "AnimePilgrimageDetail">;
type NavProp = NativeStackNavigationProp<SearchStackParamList>;

export default function AnimePilgrimageDetailScreen() {
  const route = useRoute<RouteProps>();
  const navigation = useNavigation<NavProp>();
  const { titleId, titleName } = route.params;

  const mapRef = useRef<MapView>(null);
  const [spots, setSpots] = useState<Spot[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedSpot, setSelectedSpot] = useState<Spot | null>(null);
  const [mapReady, setMapReady] = useState(false);
  const [region, setRegion] = useState<Region>(JAPAN_FALLBACK_REGION);
  const [cover, setCover] = useState("");
  const { isFavorite, toggleFavorite } = useFavorites();
  const { showToast } = useToast();

  const load = useCallback(() => {
    setLoading(true);
    fetch(`${API_BASE}/anime-pilgrimage/titles/${titleId}/spots`)
      .then((res) => res.json())
      .then((data) => {
        setSpots(data.spots ?? []);
        setCover(data.title?.cover_image_url ?? "");
      })
      .catch(() => setSpots([]))
      .finally(() => setLoading(false));
  }, [titleId]);

  useEffect(() => {
    load();
  }, [load]);

  const clusters = useMemo(() => clusterPoints(spots, region), [spots, region]);

  // 정보 구조(2026-12-03 ia-audit 애니성지 작품 상세): 예전엔 핀을 하나씩 눌러야만 정보가 보였고 아래 패널은 빈 안내.
  // 1순위는 "어느 도시에 몇 곳" → 선택 전엔 도시별 목록(내 여행 도시 먼저, 그다음 많은 순)
  const { activeTrip } = useTrip();
  const groups = useMemo(() => {
    const m = new Map<string, Spot[]>();
    spots.forEach((sp) => {
      const c = nearestCity(sp.latitude, sp.longitude);
      const k = c ? CITY_META[c].label.ko : "그 밖의 지역";
      m.set(k, [...(m.get(k) ?? []), sp]);
    });
    const mine = activeTrip ? CITY_META[activeTrip.city]?.label.ko : undefined;
    return [...m.entries()].sort((a, b) => (a[0] === mine ? -1 : b[0] === mine ? 1 : a[0] === "그 밖의 지역" ? 1 : b[0] === "그 밖의 지역" ? -1 : b[1].length - a[1].length));
  }, [spots, activeTrip]);
  const cityCount = groups.filter(([k]) => k !== "그 밖의 지역").length;
  const pickSpot = (sp: Spot) => {
    setSelectedSpot(sp);
    mapRef.current?.animateToRegion({ latitude: sp.latitude, longitude: sp.longitude, latitudeDelta: 0.02, longitudeDelta: 0.02 }, 300);
  };
  const toFavorite = (s: Spot): FavoritePlace => ({
    id: s.place_id!,
    name: s.name,
    address: "",
    thumbnail_url: cover,
    latitude: s.latitude,
    longitude: s.longitude,
    category: "anime",
    title_id: String(titleId),
  });
  const handleToggleSpot = async (s: Spot) => {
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
    if (!mapReady || spots.length === 0 || !mapRef.current) return;
    mapRef.current.fitToCoordinates(
      spots.map((s) => ({ latitude: s.latitude, longitude: s.longitude })),
      { edgePadding: { top: 40, right: 40, bottom: 40, left: 40 }, animated: false }
    );
  }, [mapReady, spots]);

  return (
    <View style={styles.container}>
      <SubTop onBack={() => navigation.goBack()} title={titleName} background={colors.surface} />

      {/* 상단: 지도 */}
      <View style={styles.mapArea}>
        {loading ? (
          <View style={styles.mapLoading}>
            <Spinner onRetry={load} />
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

      {/* 하단: 설명 패널 */}
      <View style={styles.detailArea}>
        {!selectedSpot ? (
          loading ? (
            <View style={styles.emptyDetail}>
              <Text style={styles.emptyDetailText}>성지 정보를 불러오는 중...</Text>
            </View>
          ) : (
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 24 }}>
              <Text style={[kitType.t5, styles.listHead]}>{`성지 ${spots.length}곳${cityCount > 0 ? ` · ${cityCount}개 도시` : ""}`}</Text>
              {groups.map(([city, list]) => (
                <View key={city}>
                  <Text style={[kitType.t7, styles.groupHead]}>{`${city} ${list.length}`}</Text>
                  {list.map((sp) => (
                    <ListRow key={sp.id} title={sp.name} sub={sp.scene_reference} arrow onPress={() => pickSpot(sp)} />
                  ))}
                </View>
              ))}
            </ScrollView>
          )
        ) : (
          <ScrollView contentContainerStyle={styles.detailContent} showsVerticalScrollIndicator={false}>
            <TouchableOpacity onPress={() => setSelectedSpot(null)} hitSlop={8} style={styles.backToList} accessibilityLabel="성지 목록으로">
              <Ionicons name="chevron-back" size={16} color={kit.text2} />
              <Text style={[kitType.t7, { color: kit.text2, fontWeight: "600" }]}>목록</Text>
            </TouchableOpacity>
            <View style={styles.nameRow}>
              <Text style={[styles.detailName, { flex: 1 }]} numberOfLines={2}>{selectedSpot.name}</Text>
              {selectedSpot.place_id !== null ? (
                <TouchableOpacity onPress={() => handleToggleSpot(selectedSpot)} hitSlop={8} accessibilityLabel="저장">
                  <Ionicons
                    name={isFavorite(selectedSpot.place_id) ? "heart" : "heart-outline"}
                    size={24}
                    color={isFavorite(selectedSpot.place_id) ? colors.primary : colors.textPrimary}
                  />
                </TouchableOpacity>
              ) : null}
            </View>

            {selectedSpot.scene_reference ? (
              <View style={styles.sceneBadge}>
                <Ionicons name="film-outline" size={16} color={colors.primary} />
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
                <TouchableOpacity onPress={() => Linking.openURL(selectedSpot.source_url!)}>
                  <Text style={styles.sourceLink}>출처 보기 ↗</Text>
                </TouchableOpacity>
              ) : null}
              {selectedSpot.cross_check_url ? (
                <TouchableOpacity onPress={() => Linking.openURL(selectedSpot.cross_check_url!)}>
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
  headerTitle: { flex: 1, textAlign: "center", fontSize: 16, fontWeight: "700", color: colors.textPrimary },

  mapArea: { flex: 1, position: "relative" },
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
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
    backgroundColor: colors.surface,
  },
  listHead: { paddingHorizontal: kit.gutter, paddingTop: 16, paddingBottom: 4 },
  groupHead: { paddingHorizontal: kit.gutter, paddingTop: 16, paddingBottom: 4, fontWeight: "600" },
  backToList: { flexDirection: "row", alignItems: "center", gap: 2, alignSelf: "flex-start" },
  emptyDetail: { flex: 1, justifyContent: "center", alignItems: "center", gap: 8, padding: spacing.lg },
  emptyDetailText: { fontSize: 12, color: colors.textTertiary, textAlign: "center" },

  detailContent: { padding: spacing.lg, gap: 12 },
  detailName: { fontSize: 16, fontWeight: "700", color: colors.textPrimary },

  sceneBadge: { flexDirection: "row", alignItems: "center", gap: 4, alignSelf: "flex-start" },
  sceneBadgeText: { fontSize: 12, fontWeight: "600", color: colors.primary },

  detailDesc: { fontSize: 14, lineHeight: 20, color: colors.textSecondary },

  tagRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  tagChip: {
    backgroundColor: colors.neutral100,
    borderRadius: radius.sm,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  tagChipText: { fontSize: 12, color: colors.textTertiary },

  sourceRow: { flexDirection: "row", gap: 16, marginTop: 4 },
  sourceLink: { fontSize: 12, fontWeight: "600", color: colors.primary },
});
