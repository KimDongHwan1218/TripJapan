import React, { useMemo, useRef, useState } from "react";
import { View, TouchableOpacity, StyleSheet, SectionList, Image } from "react-native";
import Text from "@/components/ui/Text";
import MapView, { Region } from "react-native-maps";
import { CountPin, SettledMarker } from "@/components/NumberMarker";
import { clusterPoints } from "@/domain/mapCluster";
import { MAP_STYLE } from "@/config/mapStyle";
import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { SubTop } from "@/components/kit";
import Spinner from "@/components/ui/Spinner";
import EmptyState from "@/components/ui/EmptyState";
import { Ionicons } from "@expo/vector-icons";
import { iconSize } from "@/styles/foundation";
import { colors, spacing, radius } from "@/styles";
import { SearchStackParamList } from "@/navigation/SearchStackNavigator";
import { useFavorites, FavoritePlace } from "@/contexts/FavoritesContext";
import { cityRegion, DEFAULT_CITY, CITY_META, nearestCity } from "@/constants/cities";
import { useTrip } from "@/contexts/TripContext";
import { koreanOnly } from "@/utils/korean";

type Nav = NativeStackNavigationProp<SearchStackParamList, "FavoritesScreen">;


export default function FavoritesScreen() {
  const navigation = useNavigation<Nav>();
  const { favorites, loadState, reload } = useFavorites();
  const [view, setView] = useState<"list" | "map">("list");
  const [selectedFav, setSelectedFav] = useState<FavoritePlace | null>(null);

  const mappable = favorites.filter((f) => f.latitude !== null && f.longitude !== null);

  // 첫 번째(가장 최근 추가한) 즐겨찾기를 중심으로. 예전엔 전체 좌표의 평균을 썼는데, 즐겨찾기가
  // 도쿄·오사카·벳푸처럼 흩어져 있으면 그 사이 산간 지역이 떠서 마커가 하나도 안 보였음
  const centerRegion = mappable.length > 0
    ? {
        latitude: mappable[0].latitude!,
        longitude: mappable[0].longitude!,
        latitudeDelta: 0.08,
        longitudeDelta: 0.08,
      }
    : cityRegion(DEFAULT_CITY, 1.5);

  const mapRef = useRef<MapView>(null);
  const [region, setRegion] = useState<Region | null>(null);
  const clusters = useMemo(
    () =>
      clusterPoints(
        mappable.map((f) => ({ ...f, latitude: f.latitude!, longitude: f.longitude! })),
        region ?? centerRegion
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [favorites, region]
  );

  // 정보 구조(2026-12-03 ia-audit 즐겨찾기): 예전엔 도시·종류 구분 없이 한 줄이고, 애니 작품 하트 한 번에 성지 수십 곳이 들어와 목록을 덮었음.
  // 1순위 = 내 여행 도시에 있는 저장한 곳 → 도시별 묶음(내 여행 도시 먼저, 많은 순), 애니성지는 맨 끝에 접힌 한 묶음.
  const { activeTrip } = useTrip();
  const [animeOpen, setAnimeOpen] = useState(false);
  const sections = useMemo(() => {
    const mine = activeTrip ? CITY_META[activeTrip.city]?.label.ko : undefined;
    const m = new Map<string, FavoritePlace[]>();
    const anime: FavoritePlace[] = [];
    favorites.forEach((f) => {
      if (f.category === "anime") return anime.push(f);
      const c = f.latitude != null && f.longitude != null ? nearestCity(f.latitude, f.longitude) : null;
      const k = c ? CITY_META[c].label.ko : "그 밖의 지역";
      m.set(k, [...(m.get(k) ?? []), f]);
    });
    const out = [...m.entries()]
      .sort((a, b) => (a[0] === mine ? -1 : b[0] === mine ? 1 : a[0] === "그 밖의 지역" ? 1 : b[0] === "그 밖의 지역" ? -1 : b[1].length - a[1].length))
      .map(([title, data]) => ({ title: title === mine ? `${title} · 내 여행 도시` : title, count: data.length, data, anime: false }));
    if (anime.length) out.push({ title: "애니성지", count: anime.length, data: animeOpen ? anime : [], anime: true });
    return out;
  }, [favorites, activeTrip, animeOpen]);

  const handlePressPlace = (placeId: number | string, source?: "youtuber") => {
    navigation.navigate("DetailScreen", { placeId, source });
  };

  return (
    <View style={styles.container}>
      <SubTop onBack={() => navigation.goBack()} title="즐겨찾기" background={colors.surface} />

      <View style={styles.subHeader}>
        <Text style={styles.favCount}>
          {favorites.length > 0 ? `저장된 장소 ${favorites.length}곳` : "저장된 장소 없음"}
        </Text>
        <View style={styles.toggle}>
          <TouchableOpacity style={[styles.toggleBtn, view === "list" && styles.toggleBtnActive]} onPress={() => setView("list")} accessibilityRole="button" accessibilityLabel="목록으로 보기" accessibilityState={{ selected: view === "list" }}>
            <Ionicons name="list" size={iconSize.m} color={view === "list" ? colors.primary : colors.neutral500} />
          </TouchableOpacity>
          <TouchableOpacity style={[styles.toggleBtn, view === "map" && styles.toggleBtnActive]} onPress={() => setView("map")} accessibilityRole="button" accessibilityLabel="지도로 보기" accessibilityState={{ selected: view === "map" }}>
            <Ionicons name={view === "map" ? "map" : "map-outline"} size={iconSize.m} color={view === "map" ? colors.primary : colors.neutral500} />
          </TouchableOpacity>
        </View>
      </View>

      {favorites.length === 0 && loadState === "loading" ? (
        <Spinner fullscreen />
      ) : favorites.length === 0 && loadState === "error" ? (
        <EmptyState title="즐겨찾기를 불러오지 못했어요" description="잠시 후 다시 시도해 주세요" actionLabel="다시 시도" onAction={reload} />
      ) : favorites.length === 0 ? (
        <View style={styles.empty}>
          <Ionicons name="heart-outline" size={48} color={colors.neutral300} />
          <Text style={styles.emptyText}>즐겨찾기한 장소가 없어요</Text>
          <Text style={styles.emptySubText}>장소 상세 아래 하트를 눌러 저장해 보세요</Text>
        </View>
      ) : view === "list" ? (
        <SectionList
          style={styles.resultsList}
          sections={sections}
          keyExtractor={(item) => item.id.toString()}
          contentContainerStyle={styles.listContent}
          stickySectionHeadersEnabled={false}
          renderSectionHeader={({ section }) => (
            <TouchableOpacity
              style={styles.sectionHead}
              disabled={!section.anime}
              onPress={() => setAnimeOpen((v) => !v)}
              activeOpacity={0.7}
              accessibilityLabel={section.anime ? `애니성지 ${animeOpen ? "접기" : "펼치기"}` : undefined}
            >
              <Text style={styles.sectionTitle}>{section.title}</Text>
              <Text style={styles.sectionCount}>{section.count}</Text>
              {section.anime ? <Ionicons name={animeOpen ? "chevron-up" : "chevron-down"} size={iconSize.s} color={colors.neutral500} /> : null}
            </TouchableOpacity>
          )}
          renderItem={({ item }) => <FavoriteRow item={item} onPressPlace={handlePressPlace} />}
        />
      ) : (
        <View style={{ flex: 1 }}>
          <MapView
            ref={mapRef}
            style={{ flex: 1 }}
            customMapStyle={MAP_STYLE}
            initialRegion={centerRegion}
            onRegionChangeComplete={setRegion}
            onPress={() => setSelectedFav(null)}
          >
            {clusters.map((c) => (
              <SettledMarker
                key={c.key}
                changeKey={c.items.length}
                coordinate={{ latitude: c.latitude, longitude: c.longitude }}
                anchor={{ x: 0.5, y: 0.5 }}
                onPress={() => {
                  if (c.items.length === 1 || c.samePoint) return setSelectedFav(c.items[0]);
                  mapRef.current?.fitToCoordinates(c.items, { edgePadding: { top: 80, right: 80, bottom: 80, left: 80 }, animated: true });
                }}
              >
                {c.items.length === 1 ? <View style={styles.dot} /> : <CountPin count={c.items.length} />}
              </SettledMarker>
            ))}
          </MapView>

          {selectedFav && (
            <View style={styles.mapCard}>
              {selectedFav.thumbnail_url ? (
                <Image source={{ uri: selectedFav.thumbnail_url }} style={styles.mapCardImg} resizeMode="cover" />
              ) : (
                <View style={[styles.mapCardImg, styles.mapCardImgPlaceholder]}>
                  <Ionicons name="image-outline" size={iconSize.l} color={colors.neutral300} />
                </View>
              )}
              <TouchableOpacity style={styles.mapCardInfo} onPress={() => handlePressPlace(selectedFav.id)} activeOpacity={0.7}>
                <Text style={styles.mapCardName} numberOfLines={1}>{selectedFav.name}</Text>
                <Text style={styles.mapCardAddr} numberOfLines={1}>{selectedFav.address}</Text>
                <Text style={styles.mapCardLink}>상세보기 →</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setSelectedFav(null)} style={styles.mapCardClose} accessibilityRole="button" accessibilityLabel="장소 카드 닫기">
                <Ionicons name="close" size={iconSize.s} color={colors.neutral500} />
              </TouchableOpacity>
            </View>
          )}
        </View>
      )}
    </View>
  );
}

function FavoriteRow({
  item,
  onPressPlace,
}: {
  item: FavoritePlace;
  onPressPlace: (placeId: number | string, source?: "youtuber") => void;
}) {
  return (
    <TouchableOpacity style={styles.row} onPress={() => onPressPlace(item.id)} activeOpacity={0.7}>
      {item.thumbnail_url ? (
        <Image source={{ uri: item.thumbnail_url }} style={styles.rowThumb} resizeMode="cover" />
      ) : (
        <View style={[styles.rowThumb, styles.thumbPlaceholder]}>
          <Ionicons name="image-outline" size={iconSize.m} color={colors.neutral300} />
        </View>
      )}
      <View style={styles.rowInfo}>
        <Text style={styles.rowName} numberOfLines={1}>{item.name}</Text>
        {/* 주소가 일본어일 수 있음 — 상세·편의시설처럼 한국어만(없으면 줄을 비움) */}
        {koreanOnly(item.address) ? <Text style={styles.rowAddr} numberOfLines={1}>{koreanOnly(item.address)}</Text> : null}
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  sectionHead: { flexDirection: "row", alignItems: "center", gap: 6, paddingTop: 20, paddingBottom: 8 },
  sectionTitle: { fontSize: 14, fontWeight: "700", color: colors.textPrimary },
  sectionCount: { fontSize: 14, fontWeight: "600", color: colors.textTertiary, flex: 1 },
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
  backBtn: { padding: 2 },
  title: { fontSize: 16, fontWeight: "700", color: colors.textPrimary },

  subHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
  },
  favCount: { fontSize: 12, color: colors.textSecondary, fontWeight: "500" },
  toggle: { flexDirection: "row", gap: 4 },
  toggleBtn: { padding: 8, borderRadius: radius.sm },
  toggleBtnActive: { backgroundColor: colors.primarySoft },

  resultsList: { flex: 1 },
  listContent: { paddingTop: spacing.md, paddingBottom: 24, paddingHorizontal: spacing.md },

  row: { flexDirection: "row", alignItems: "center", paddingVertical: 12, gap: 16 },
  rowThumb: { width: 56, height: 56, borderRadius: radius.sm, backgroundColor: colors.neutral100 },
  thumbPlaceholder: { justifyContent: "center", alignItems: "center" },
  rowInfo: { flex: 1, gap: 4 },
  rowName: { fontSize: 16, fontWeight: "600", color: colors.textPrimary },
  rowAddr: { fontSize: 12, color: colors.textTertiary },

  empty: { flex: 1, justifyContent: "center", alignItems: "center", gap: 12, marginTop: 80 },
  emptyText: { fontSize: 16, fontWeight: "600", color: colors.textSecondary },
  emptySubText: { fontSize: 13, color: colors.textTertiary },

  dot: { width: 14, height: 14, borderRadius: radius.sm, borderCurve: "continuous", backgroundColor: colors.primary, borderWidth: 2.5, borderColor: colors.surface },

  mapCard: {
    position: "absolute",
    bottom: 20,
    left: 16,
    right: 16,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    gap: 12,
    shadowColor: colors.shadow,
    shadowOpacity: 0.12,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  mapCardImg: { width: 64, height: 64, borderRadius: radius.sm },
  mapCardImgPlaceholder: { backgroundColor: colors.neutral100, justifyContent: "center", alignItems: "center" },
  mapCardInfo: { flex: 1, gap: 4 },
  mapCardName: { fontSize: 14, fontWeight: "700", color: colors.textPrimary },
  mapCardAddr: { fontSize: 12, color: colors.textSecondary },
  mapCardLink: { fontSize: 12, color: colors.primary, fontWeight: "600", marginTop: 2 },
  mapCardClose: { padding: 4 },
});
