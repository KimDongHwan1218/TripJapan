import React, { RefObject, useMemo, useState } from "react";
import { FlatList, ScrollView, StyleSheet, View } from "react-native";
import { openLink } from "@/utils/openLink";
import MapView, { Region } from "react-native-maps";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Text from "@/components/ui/Text";
import EmptyState from "@/components/ui/EmptyState";
import Spinner from "@/components/ui/Spinner";
import { Asset, Button, Chip, ListRow, Press, BackButton } from "@/components/kit";
import { mix, t } from "@/components/mix";
import { SnapSheet } from "@/components/mix/SnapSheet";
import { CountPin, SettledMarker } from "@/components/NumberMarker";
import { clusterPoints, type Cluster } from "@/domain/mapCluster";
import { MAP_STYLE } from "@/config/mapStyle";
import { koreanOnly } from "@/utils/korean";
import { useFavorites } from "@/contexts/FavoritesContext";
import { CITY_META, type TripCity } from "@/constants/cities";
import { distanceKm } from "@/domain/geo";
import { corner, float, iconSize, ui } from "@/styles/foundation";
import { tones } from "@/styles/tones";
import type { Facility, FacilityKind } from "./hooks/useFacilities";

// 편의시설 지도(코인락커·충전 등) — 일정 탭과 같은 지도 + 끌어올리는 시트.
// 핀은 가까운 것끼리 묶음(domain/mapCluster). 묶음을 누르면 확대하고, 한 건물처럼 더 안 풀리는 묶음은 목록으로 보여줌.
const ANCHOR = { x: 0.5, y: 0.5 };
const MAX_ITEMS = 300; // 서버가 한 번에 주는 상한 — 이 수에 닿으면 실제 개수가 아니라서 "가까운 300곳"으로 표시
const distance = (m: number) => (m < 1000 ? `${m}m` : `${(m / 1000).toFixed(1)}km`);
const WALK_M_PER_MIN = 80; // 도보 약 4.8km/h
const NEAREST_MAX_M = 3000; // 이보다 멀면 '가장 가까운 곳' 카드가 오히려 헷갈림(걸어갈 거리가 아님)
const walkDirections = (f: Facility) =>
  openLink(`https://www.google.com/maps/dir/?api=1&travelmode=walking&destination=${f.latitude},${f.longitude}`);

export default function FacilityScreenView({
  kinds,
  kind,
  city,
  items,
  loading,
  error,
  selected,
  me,
  mapRef,
  region,
  initialRegion,
  onBack,
  onSelectKind,
  onSelectCity,
  onSelectPin,
  onMapReady,
  onRegionChange,
  onRetry,
  onPressItem,
}: {
  kinds: FacilityKind[];
  kind: FacilityKind | null;
  city: TripCity | null;
  items: Facility[];
  loading: boolean;
  error: boolean;
  selected: number[] | null;
  me: { latitude: number; longitude: number } | null;
  mapRef: RefObject<MapView | null>;
  region: Region;
  initialRegion: Region;
  onBack: () => void;
  onSelectKind: (key: string) => void;
  onSelectCity: (c: TripCity) => void;
  onSelectPin: (ids: number[] | null) => void;
  onMapReady: () => void;
  onRegionChange: (r: Region, details?: { isGesture?: boolean }) => void;
  onRetry: () => void;
  onPressItem: (id: number) => void;
}) {
  const insets = useSafeAreaInsets();
  const [h, setH] = useState(0);
  const { isFavorite, toggleFavorite } = useFavorites();
  const clusters = useMemo(() => clusterPoints(items, region), [items, region]);
  // 내 위치가 있으면(일본 안) 거리를 내 위치 기준으로 다시 재고 가까운 순 — 서버 distance_m은 지도 가운데 기준
  // 다른 도시 칩을 누르거나 멀리 끌어 간 지도면(가운데가 내 위치에서 5km 밖) 서버 거리(지도 가운데 기준) 그대로 —
  // 예전엔 오사카에서 '도쿄'를 누르면 목록이 전부 '400km'로 보였음(17회차 버그 찾기)
  const near = !!me && !!region && distanceKm(me, { latitude: region.latitude, longitude: region.longitude }) <= 5;
  const ranked = useMemo(() => {
    if (!me || !near) return items;
    return items
      .map((f) => ({ ...f, distance_m: Math.round(distanceKm(me, f) * 1000) }))
      .sort((a, b) => a.distance_m - b.distance_m);
  }, [items, me, near]);
  const nearest = me && near && !selected && ranked[0] && ranked[0].distance_m <= NEAREST_MAX_M ? ranked[0] : null;
  const list = selected ? ranked.filter((f) => selected.includes(f.id)) : nearest ? ranked.slice(1) : ranked;
  const handlePressCluster = (c: Cluster<Facility>) => {
    if (c.items.length === 1 || c.samePoint) return onSelectPin(c.items.map((f) => f.id));
    onSelectPin(null);
    mapRef.current?.fitToCoordinates(c.items, { edgePadding: { top: 120, right: 70, bottom: Math.round(h * 0.45) + 40, left: 70 }, animated: true });
  };
  const tone = tones[kind?.tone ?? "blue"];
  const icon = (kind?.icon ?? "location") as keyof typeof Ionicons.glyphMap;

  return (
    <View style={{ flex: 1, backgroundColor: mix.bg }} onLayout={(e) => setH(e.nativeEvent.layout.height)}>
      {h > 0 && (
        <MapView
          ref={mapRef}
          customMapStyle={MAP_STYLE}
          style={StyleSheet.absoluteFill}
          initialRegion={initialRegion}
          mapPadding={{ top: 0, right: 0, left: 0, bottom: Math.round(h * 0.45) }}
          toolbarEnabled={false}
          showsUserLocation
          showsMyLocationButton={false}
          onMapReady={onMapReady}
          onRegionChangeComplete={onRegionChange}
          onPress={() => onSelectPin(null)}
        >
          {clusters.map((c) => {
            const on = !!selected && c.items.some((f) => selected.includes(f.id));
            const color = on ? ui.ink : tone.fg;
            return (
              <SettledMarker
                key={c.key}
                changeKey={`${c.items.length}:${on}:${kind?.key}`}
                coordinate={{ latitude: c.latitude, longitude: c.longitude }}
                anchor={ANCHOR}
                onPress={() => handlePressCluster(c)}
              >
                {c.items.length > 1 ? (
                  <CountPin count={c.items.length} color={color} />
                ) : (
                  <View style={[s.pin, { backgroundColor: color }]}>
                    <Ionicons name={icon} size={iconSize.s} color="#FFFFFF" />
                  </View>
                )}
              </SettledMarker>
            );
          })}
        </MapView>
      )}

      <View style={[s.top, { top: insets.top + 8 }]} pointerEvents="box-none">
        <BackButton floating onPress={onBack} />
        {kinds.map((k) => {
          const on = k.key === kind?.key;
          return (
            <Press key={k.key} onPress={() => onSelectKind(k.key)} style={[s.kind, on && s.kindOn]}>
              <Text style={[t.name, on && { color: "#FFFFFF" }]}>{k.label}</Text>
            </Press>
          );
        })}
      </View>

      {h > 0 && (
        <SnapSheet
          h={h}
          header={
            <View style={s.head}>
              <Text style={t.section}>
                {selected ? `여기 ${list.length}곳` : !kind ? "편의시설" : items.length >= MAX_ITEMS ? `${kind.label} 가까운 ${MAX_ITEMS}곳` : `${kind.label} ${list.length}곳`}
              </Text>
              {loading ? <Spinner size="small" color={ui.sub} /> : null}
            </View>
          }
        >
          {/* 정보 구조(ia-audit 편의시설, 2026-12-03 15회차): 1순위는 '지금 나한테 가장 가까운 한 곳' — 목록 맨 위 고정 카드 + 걸어서 길찾기 */}
          {nearest ? (
            <View style={s.nearest}>
              <Press onPress={() => onPressItem(nearest.id)} style={s.nearestBody}>
                <Asset icon={icon} color={tone.fg} />
                <View style={{ flex: 1 }}>
                  <Text style={[t.cap, { color: tone.fg }]}>내 위치에서 가장 가까운 {kind?.label ?? "곳"}</Text>
                  <Text style={t.name} numberOfLines={1}>{nearest.name_ko || nearest.name}</Text>
                  <Text style={t.sub} numberOfLines={1}>
                    걸어서 {Math.max(1, Math.round(nearest.distance_m / WALK_M_PER_MIN))}분 · {distance(nearest.distance_m)}
                  </Text>
                </View>
              </Press>
              <Button label="길찾기" icon="walk-outline" variant="weak" onPress={() => walkDirections(nearest)} style={s.nearestBtn} />
            </View>
          ) : null}
          <View style={{ height: 48 }}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.cities}>
              {(kind?.cities ?? []).map((c) => (
                <Chip key={c} label={CITY_META[c].label.ko} on={c === city} onPress={() => onSelectCity(c)} />
              ))}
            </ScrollView>
          </View>
          <FlatList
            style={{ flex: 1 }}
            data={list}
            keyExtractor={(f) => String(f.id)}
            renderItem={({ item }) => (
              <ListRow
                left={<Asset icon={icon} color={tone.fg} />}
                title={item.name_ko || item.name}
                sub={koreanOnly(item.description) ?? koreanOnly(item.address)}
                right={
                  <View style={s.right}>
                    <Text style={t.sub}>{distance(item.distance_m)}</Text>
                    <Press
                      onPress={() =>
                        toggleFavorite({
                          id: item.id,
                          name: item.name_ko || item.name,
                          address: item.address,
                          thumbnail_url: "",
                          latitude: item.latitude,
                          longitude: item.longitude,
                          category: kind?.key ?? null,
                        }).catch(() => {})
                      }
                      style={s.save}
                      scaleTo={0.85}
                      accessibilityLabel="저장"
                    >
                      <Ionicons name={isFavorite(item.id) ? "heart" : "heart-outline"} size={iconSize.m} color={isFavorite(item.id) ? ui.red : ui.sub} />
                    </Press>
                  </View>
                }
                onPress={() => onPressItem(item.id)}
              />
            )}
            // 내려간 시트의 아랫부분은 화면 밖이라 그만큼 더 스크롤되게 함
            contentContainerStyle={{ paddingBottom: h * 0.4 + 24 }}
            ListEmptyComponent={
              error ? (
                <EmptyState icon="alert-circle-outline" title="불러오지 못했어요" description="네트워크를 확인하고 다시 시도해주세요." actionLabel="다시 시도" onAction={onRetry} />
              ) : loading || nearest ? null : (
                <Text style={s.empty}>이 근처에는 없어요. 지도를 옮겨 보세요.</Text>
              )
            }
          />
        </SnapSheet>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  top: { position: "absolute", left: mix.gutter, right: mix.gutter, flexDirection: "row", alignItems: "center", gap: 8 },
  round: { width: 40, height: 40, borderRadius: corner.full, backgroundColor: mix.bg, alignItems: "center", justifyContent: "center", ...float },
  kind: { height: 40, paddingHorizontal: 16, borderRadius: corner.full, backgroundColor: mix.bg, justifyContent: "center", ...float },
  kindOn: { backgroundColor: ui.ink },
  pin: { width: 26, height: 26, borderRadius: corner.full, borderWidth: 2, borderColor: "#FFFFFF", alignItems: "center", justifyContent: "center" },
  right: { flexDirection: "row", alignItems: "center" },
  save: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: mix.gutter, paddingBottom: 8 },
  cities: { gap: 8, paddingHorizontal: mix.gutter, alignItems: "center" },
  nearest: { marginHorizontal: mix.gutter, marginBottom: 8, padding: 16, borderRadius: corner.card, backgroundColor: ui.tint, gap: 12 },
  nearestBody: { flexDirection: "row", alignItems: "center", gap: 12 },
  nearestBtn: { height: 44 },
  empty: { ...t.body, textAlign: "center", paddingVertical: 32, color: ui.sub },
});
