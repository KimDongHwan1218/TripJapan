import React, { RefObject, useMemo, useState } from "react";
import { FlatList, ScrollView, StyleSheet, View } from "react-native";
import { openLink } from "@/utils/openLink";
import MapView, { Region } from "react-native-maps";
import { Ionicons } from "@expo/vector-icons";
import Text from "@/components/ui/Text";
import EmptyState from "@/components/ui/EmptyState";
import Spinner from "@/components/ui/Spinner";
import { Asset, Button, Chip, Press, SubTop, type } from "@/components/kit";
import { CountTitle, InfoCard, InfoLines, StatBanner, Tags } from "@/components/InfoCard";
import { facilityFilters, facilityLines, facilityTags } from "@/domain/facilityInfo";
import { mix, t } from "@/components/mix";
import { SnapSheet } from "@/components/mix/SnapSheet";
import { CountPin, SettledMarker, pinSize } from "@/components/NumberMarker";
import { clusterPoints, type Cluster } from "@/domain/mapCluster";
import { MAP_STYLE } from "@/config/mapStyle";
import { koreanOnly } from "@/utils/korean";
import { CITY_META, type TripCity } from "@/constants/cities";
import { distanceKm } from "@/domain/geo";
import { corner, float, iconSize, tabular, ui } from "@/styles/foundation";
import { colors } from "@/styles/colors";
import { spacing } from "@/styles/spacing";
import type { Facility, FacilityKind, MapCenter } from "./hooks/useFacilities";

// 편의시설 지도(코인락커·충전 등) — 일정 탭과 같은 지도 + 끌어올리는 시트.
// 핀은 가까운 것끼리 묶음(domain/mapCluster). 묶음을 누르면 확대하고, 한 건물처럼 더 안 풀리는 묶음은 목록으로 보여줌.
// 와이어프레임 ⑯ 「코인락커·충전 L2 · 지도 + 가장 가까운 곳」(2026-12-18 43회차):
// SubTop(뒤로 + 제목) → 지도 위 종류 칩 → 시트 맨 위 가장 가까운 한 곳(라벨 t8 빨강 · 이름 t3 + 오른쪽 길 찾기 빨강 · 도보·거리 t7 · 위치 t8) → 다음으로 가까운 줄.
// 2026-12-24 사용자 "웹사이트(niru-tools)가 훨씬 알차다" → 회색 시트 + 테두리 카드(InfoCard), 정보 줄·딱지·걸러 보기 칩, 전국 숫자 띠.
// 카드를 누르면 그 자리에서 펼쳐지고(길 찾기·상세·저장) 지도가 그곳으로 날아감. 빨강은 고른 것(카드 테두리·핀)과 개수, 없으면 가장 가까운 곳.
// 도시 칩은 시트에서 지도 위로 — 시트 첫 화면을 카드가 다 쓰게.
const ANCHOR = { x: 0.5, y: 0.5 };
const distance = (m: number) => (m < 1000 ? `${m}m` : `${(m / 1000).toFixed(1)}km`);
const WALK_M_PER_MIN = 80; // 도보 약 4.8km/h
const NEAREST_MAX_M = 3000; // 이보다 멀면 '가장 가까운 곳' 카드가 오히려 헷갈림(걸어갈 거리가 아님)
const walkMin = (m: number) => Math.max(1, Math.round(m / WALK_M_PER_MIN));
const walkDirections = (f: Facility) =>
  openLink(`https://www.google.com/maps/dir/?api=1&travelmode=walking&destination=${f.latitude},${f.longitude}`);

// 카드·핀 아이콘은 무색 선 모양으로(채운 모양 이름 + "-outline")
const outline = (n: keyof typeof Ionicons.glyphMap) => {
  const o = `${n}-outline` as keyof typeof Ionicons.glyphMap;
  return Ionicons.glyphMap && !(o in Ionicons.glyphMap) ? n : o;
};

export default function FacilityScreenView({
  kinds,
  kind,
  city,
  items,
  loading,
  error,
  selected,
  openId = null,
  me,
  mapRef,
  region,
  center,
  initialRegion,
  onBack,
  onSelectKind,
  onSelectCity,
  onSelectPin,
  onMapReady,
  onRegionChange,
  onRetry,
  onFocus,
  onPressItem,
  isFavorite,
  onToggleFavorite,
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
  /** 목록을 받은 기준점 — 카드를 눌러 지도만 움직인 동안 거리·순서가 바뀌지 않게 region 대신 씀 */
  center?: MapCenter;
  openId?: number | null;
  onFocus: (f: Facility) => void;
  initialRegion: Region;
  onBack: () => void;
  onSelectKind: (key: string) => void;
  onSelectCity: (c: TripCity) => void;
  onSelectPin: (ids: number[] | null) => void;
  onMapReady: () => void;
  onRegionChange: (r: Region, details?: { isGesture?: boolean }) => void;
  onRetry: () => void;
  onPressItem: (id: number) => void;
  isFavorite: (id: number) => boolean;
  onToggleFavorite: (item: Facility) => void;
}) {
  const [h, setH] = useState(0);
  const filters = useMemo(() => facilityFilters(kind?.key, items), [kind?.key, items]);
  const [filterKey, setFilterKey] = useState<string | null>(null);
  // 종류를 바꾸거나 지도를 옮겨 맞는 곳이 없어진 필터는 저절로 풀림(칩이 사라졌는데 0곳만 보이지 않게)
  const filter = filters.find((x) => x.key === filterKey) ?? null;
  const shownItems = useMemo(() => (filter ? items.filter(filter.test) : items), [items, filter]);
  const clusters = useMemo(() => clusterPoints(shownItems, region), [shownItems, region]);
  // 내 위치가 있으면(일본 안) 거리를 내 위치 기준으로 다시 재고 가까운 순 — 서버 distance_m은 지도 가운데 기준
  // 다른 도시 칩을 누르거나 멀리 끌어 간 지도면(가운데가 내 위치에서 5km 밖) 서버 거리(지도 가운데 기준) 그대로 —
  // 예전엔 오사카에서 '도쿄'를 누르면 목록이 전부 '400km'로 보였음(17회차 버그 찾기)
  const base = center ? { latitude: center.lat, longitude: center.lng } : { latitude: region.latitude, longitude: region.longitude };
  const near = !!me && distanceKm(me, base) <= 5;
  const ranked = useMemo(() => {
    if (!me || !near) return shownItems;
    return shownItems
      .map((f) => ({ ...f, distance_m: Math.round(distanceKm(me, f) * 1000) }))
      .sort((a, b) => a.distance_m - b.distance_m);
  }, [shownItems, me, near]);
  const nearest = me && near && !selected && ranked[0] && ranked[0].distance_m <= NEAREST_MAX_M ? ranked[0] : null;
  const list = selected ? ranked.filter((f) => selected.includes(f.id)) : nearest ? ranked.slice(1) : ranked;
  const handlePressCluster = (c: Cluster<Facility>) => {
    if (c.items.length === 1 || c.samePoint) return onSelectPin(c.items.map((f) => f.id));
    onSelectPin(null);
    mapRef.current?.fitToCoordinates(c.items, { edgePadding: { top: 120, right: 70, bottom: Math.round(h * 0.45) + 40, left: 70 }, animated: true });
  };
  const icon = (kind?.icon ?? "location") as keyof typeof Ionicons.glyphMap;
  const title = kinds.length ? kinds.map((k) => k.label).join("·") : "편의시설";
  const where = city ? CITY_META[city].label.ko : near ? "내 근처" : "이 지역";
  const total = selected ? list.length : shownItems.length;
  const dist = (f: Facility) => (me && near ? `도보 ${walkMin(f.distance_m)}분 · ${distance(f.distance_m)}` : `중심에서 ${distance(f.distance_m)}`);

  const card = (item: Facility, isNearest = false) => {
    const open = openId === item.id || (!!selected && selected.length === 1);
    // 일본어가 섞인 값은 줄째 뺌(화면에 일본어를 보이지 않음)
    const lines = facilityLines(item).filter((x) => koreanOnly(x.text));
    const saved = isFavorite(item.id);
    return (
      <InfoCard
        key={item.id}
        testID="facility-card"
        accessibilityLabel={item.name_ko || item.name}
        selected={open}
        onPress={() => onFocus(item)}
        left={<Asset icon={outline(icon)} />}
        right={
          <Press onPress={() => onToggleFavorite(item)} style={s.save} scaleTo={0.85} accessibilityLabel={saved ? "저장 취소" : "저장"} hitSlop={6}>
            <Ionicons name={saved ? "heart" : "heart-outline"} size={iconSize.m} color={saved ? ui.red : ui.sub} />
          </Press>
        }
        footer={
          open || isNearest ? (
            <View style={s.actions}>
              <Button label="길 찾기" icon="navigate-outline" size="s" variant="fill" outerStyle={s.grow} onPress={() => walkDirections(item)} />
              <Button label="상세 정보" size="s" variant="line" outerStyle={s.grow} onPress={() => onPressItem(item.id)} />
            </View>
          ) : null
        }
      >
        {isNearest ? <Text style={[type.t8, { color: ui.red }]}>가장 가까운 곳</Text> : null}
        <Text style={type.t5} numberOfLines={2}>{item.name_ko || item.name}</Text>
        <Text style={[type.t7, tabular]} numberOfLines={1}>{dist(item)}</Text>
        {/* 접힌 카드는 두 줄까지, 펼치면 전부 두 줄씩 */}
        <InfoLines lines={open ? lines : lines.slice(0, 2)} numberOfLines={open ? 3 : 1} />
        <Tags labels={facilityTags(kind?.key, item)} />
      </InfoCard>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: mix.bg }}>
      <SubTop onBack={onBack} title={title} />
      {kind ? <StatBanner sub={`일본 전국 ${kind.label}`} stats={[{ value: kind.cities?.length ?? 0, label: "도시" }, { value: kind.count, label: "곳" }]} /> : null}
      <View style={{ flex: 1 }} onLayout={(e) => setH(e.nativeEvent.layout.height)}>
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
            const on = c.items.some((f) => f.id === openId || !!selected?.includes(f.id));
            // 가장 가까운 곳 핀은 빨강 — 시트의 빨간 '길 찾기'와 짝(와이어프레임 ⑯)
            const isNearest = !!nearest && openId == null && c.items.length === 1 && c.items[0].id === nearest.id;
            const color = on || isNearest ? ui.red : ui.ink;
            return (
              <SettledMarker
                key={c.key}
                changeKey={`${c.items.length}:${on}:${isNearest}:${kind?.key}`}
                coordinate={{ latitude: c.latitude, longitude: c.longitude }}
                anchor={ANCHOR}
                onPress={() => handlePressCluster(c)}
              >
                {c.items.length > 1 ? (
                  <CountPin count={c.items.length} color={color} />
                ) : (
                  <View style={[s.pin, on && s.pinOn, { backgroundColor: color }]}>
                    <Ionicons name={outline(icon)} size={iconSize.s} color={colors.textInverse} />
                  </View>
                )}
              </SettledMarker>
            );
          })}
        </MapView>
      )}

      <View style={s.overlay} pointerEvents="box-none">
      <View style={s.top} pointerEvents="box-none">
        {kinds.map((k) => {
          const on = k.key === kind?.key;
          return (
            <Press key={k.key} onPress={() => onSelectKind(k.key)} style={[s.kind, on && s.kindOn]}>
              <Text style={[t.name, on && { color: "#FFFFFF" }]}>{k.label}</Text>
            </Press>
          );
        })}
      </View>
      {(kind?.cities ?? []).length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.cities} style={s.noGrow}>
          {(kind?.cities ?? []).map((c) => (
            <View key={c} style={s.chipBg}>
              <Chip size="s" label={CITY_META[c].label.ko} on={c === city} onPress={() => onSelectCity(c)} />
            </View>
          ))}
        </ScrollView>
      ) : null}
      </View>

      {h > 0 && (
        <SnapSheet
          background={ui.tint}
          h={h}
          header={
            <View style={s.head}>
              <CountTitle
                title={selected ? "여기" : `${where} ${kind?.label ?? ""}`.trim()}
                count={loading && !items.length ? null : total >= 300 ? "300+" : total}
                right={
                  loading ? (
                    <Spinner size="small" color={ui.sub} />
                  ) : selected ? (
                    <Press onPress={() => onSelectPin(null)} hitSlop={12}>
                      <Text style={[type.t7, s.strong]}>전체 보기</Text>
                    </Press>
                  ) : (
                    <Text style={type.t8}>가까운 순</Text>
                  )
                }
              />
              {filters.length && !selected ? (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.filters}>
                  {filters.map((x) => (
                    <Chip key={x.key} size="s" label={x.label} on={x.key === filter?.key} onPress={() => setFilterKey(x.key === filter?.key ? null : x.key)} />
                  ))}
                </ScrollView>
              ) : null}
            </View>
          }
        >
          <FlatList
            style={{ flex: 1 }}
            data={list}
            keyExtractor={(f) => String(f.id)}
            renderItem={({ item }) => card(item)}
            ListHeaderComponent={nearest ? card(nearest, true) : null}
            // 짐 크기·요금·빈자리는 원본에 없음 — 없는 값을 짐작하지 않고 어디서 확인하는지만(웹사이트 안내 상자)
            ListFooterComponent={
              kind?.key === "locker" && list.length ? (
                <Text style={[type.t8, s.note]}>칸 크기·요금·빈자리는 아직 정리 중이에요. 현장 안내를 확인해 주세요.</Text>
              ) : null
            }
            // 내려간 시트의 아랫부분은 화면 밖이라 그만큼 더 스크롤되게 함
            contentContainerStyle={{ paddingHorizontal: ui.gutter, gap: spacing.sm, paddingBottom: h * 0.4 + 24 }}
            ListEmptyComponent={
              error ? (
                <EmptyState icon="alert-circle-outline" title="불러오지 못했어요" description="네트워크를 확인하고 다시 시도해주세요." actionLabel="다시 시도" onAction={onRetry} />
              ) : loading || nearest ? null : (
                <EmptyState compact icon="map-outline" title="이 근처에는 없어요" description="지도를 옮겨 보세요" />
              )
            }
          />
        </SnapSheet>
      )}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  overlay: { position: "absolute", top: spacing.md, left: 0, right: 0, gap: spacing.sm },
  top: { flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingHorizontal: ui.gutter },
  noGrow: { flexGrow: 0 },
  kind: { height: 40, paddingHorizontal: spacing.lg, borderRadius: corner.full, backgroundColor: mix.bg, justifyContent: "center", ...float },
  kindOn: { backgroundColor: ui.ink },
  cities: { gap: spacing.xs, paddingHorizontal: ui.gutter, paddingBottom: spacing.xs },
  chipBg: { borderRadius: corner.full, backgroundColor: ui.page, ...float },
  pin: { width: pinSize(26), height: pinSize(26), borderRadius: corner.full, borderWidth: 2, borderColor: colors.surface, alignItems: "center", justifyContent: "center" },
  pinOn: { width: pinSize(34), height: pinSize(34) },
  save: { width: 32, height: 32, alignItems: "center", justifyContent: "center" },
  head: { paddingHorizontal: ui.gutter, paddingBottom: spacing.sm, gap: spacing.sm },
  filters: { gap: spacing.xs },
  actions: { flexDirection: "row", gap: spacing.sm },
  grow: { flex: 1, minWidth: 0 },
  strong: { color: ui.ink, fontWeight: type.t5.fontWeight },
  note: { textAlign: "center", paddingVertical: spacing.md, fontWeight: type.t6.fontWeight },
});
