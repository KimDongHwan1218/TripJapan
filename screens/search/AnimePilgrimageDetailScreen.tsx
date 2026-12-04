import { useEffect, useMemo, useRef, useState } from "react";
import { View, TouchableOpacity, StyleSheet, ScrollView } from "react-native";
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
import { useRoute, useNavigation, RouteProp } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { SubTop } from "@/components/kit";
import { colors, spacing, radius } from "@/styles";
import { useAnimeSpots, AnimeSpot } from "./hooks/useAnimeSpots";
import type { SearchStackParamList } from "@/navigation/SearchStackNavigator";
import { JAPAN_REGION } from "@/constants/cities";

// 지도 준비 전/데이터 없음 상태의 fallback — 일본 전역이 보이는 정도(constants/cities)
const JAPAN_FALLBACK_REGION = JAPAN_REGION;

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

  const clusters = useMemo(() => clusterPoints(spots, region), [spots, region]);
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

      {/* 하단: 설명 패널 */}
      <View style={styles.detailArea}>
        {error && !loading ? (
          <View style={styles.emptyDetail}>
            <Ionicons name="cloud-offline-outline" size={32} color={colors.neutral300} />
            <Text style={styles.emptyDetailText}>성지 정보를 불러오지 못했어요</Text>
            <TouchableOpacity onPress={refresh} hitSlop={8} accessibilityRole="button">
              <Text style={styles.retryText}>다시 시도</Text>
            </TouchableOpacity>
          </View>
        ) : !selectedSpot ? (
          <View style={styles.emptyDetail}>
            <Ionicons name="location-outline" size={32} color={colors.neutral300} />
            <Text style={styles.emptyDetailText}>
              {loading ? "성지 정보를 불러오는 중..." : `핀을 눌러 성지 정보를 확인하세요 (${spots.length}곳)`}
            </Text>
          </View>
        ) : (
          <ScrollView contentContainerStyle={styles.detailContent} showsVerticalScrollIndicator={false}>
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
  emptyDetail: { flex: 1, justifyContent: "center", alignItems: "center", gap: 8, padding: spacing.lg },
  emptyDetailText: { fontSize: 12, color: colors.textTertiary, textAlign: "center" },
  retryText: { fontSize: 13, fontWeight: "600", color: colors.primary },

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
