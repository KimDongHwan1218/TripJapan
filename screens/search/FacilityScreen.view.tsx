import React, { RefObject, useMemo, useState } from "react";
import { FlatList, ScrollView, StyleSheet, View } from "react-native";
import { openLink } from "@/utils/openLink";
import MapView, { Region } from "react-native-maps";
import { Ionicons } from "@expo/vector-icons";
import Text from "@/components/ui/Text";
import EmptyState from "@/components/ui/EmptyState";
import Spinner from "@/components/ui/Spinner";
import { Asset, Button, Chip, ListRow, Press, SubTop, type } from "@/components/kit";
import { mix } from "@/components/mix";
import { SnapSheet } from "@/components/mix/SnapSheet";
import { CountPin, SettledMarker, pinSize } from "@/components/NumberMarker";
import { clusterPoints, type Cluster } from "@/domain/mapCluster";
import { MAP_STYLE } from "@/config/mapStyle";
import { koreanOnly } from "@/utils/korean";
import { CITY_META, type TripCity } from "@/constants/cities";
import { distanceKm } from "@/domain/geo";
import { chipSize, corner, float, iconSize, medium, rhythm, tabular, text, ui } from "@/styles/foundation";
import { colors } from "@/styles/colors";
import { spacing } from "@/styles/spacing";
import { formatCount } from "@/utils/format";
import { tones } from "@/styles/tones";
import type { Facility, FacilityKind } from "./hooks/useFacilities";

// 편의시설 지도(코인락커·충전 등) — 일정 탭과 같은 지도 + 끌어올리는 시트.
// 핀은 가까운 것끼리 묶음(domain/mapCluster). 묶음을 누르면 확대하고, 한 건물처럼 더 안 풀리는 묶음은 목록으로 보여줌.
// 와이어프레임 ⑯ 「코인락커·충전 L2 · 지도 + 가장 가까운 곳」(2026-12-18 43회차):
// SubTop(뒤로 + 제목) → 지도 위 종류 칩 → 시트 맨 위 가장 가까운 한 곳(라벨 t8 빨강 · 이름 t3 + 오른쪽 길 찾기 빨강 · 도보·거리 t7 · 위치 t8) → 다음으로 가까운 줄.
// 빨강은 가장 가까운 핀·라벨·길 찾기 세 곳만 짝으로. "N곳" 개수 머리는 뺌(가까운 순 정렬과 맨 위 강조가 대신) — 핀을 눌렀을 때만 "여기 N곳".
const ANCHOR = { x: 0.5, y: 0.5 };
const distance = (m: number) => (m < 1000 ? `${m}m` : `${(m / 1000).toFixed(1)}km`);
const WALK_M_PER_MIN = 80; // 도보 약 4.8km/h
const NEAREST_MAX_M = 3000; // 이보다 멀면 '가장 가까운 곳' 카드가 오히려 헷갈림(걸어갈 거리가 아님)
const walkMin = (m: number) => Math.max(1, Math.round(m / WALK_M_PER_MIN));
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
  const title = kinds.length ? kinds.map((k) => k.label).join("·") : "편의시설";
  // 도시 칩: 가장 가까운 곳이 있으면(내 근처) 목록 맨 아래 '다른 도시'로 내림 — 44회차 CI 사진에서 칩 줄이
  // 가장 가까운 곳과 다음 줄 사이를 끊고 있었음(와이어프레임 ⑯은 가장 가까운 곳 → 다음 줄이 한 덩어리). 근처가 아니면 예전처럼 맨 위.
  const cityChips = (
    <View style={{ height: 48 }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.cities}>
        {(kind?.cities ?? []).map((c) => (
          <Chip key={c} label={CITY_META[c].label.ko} on={c === city} onPress={() => onSelectCity(c)} />
        ))}
      </ScrollView>
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: mix.bg }}>
      <SubTop onBack={onBack} title={title} />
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
            const on = !!selected && c.items.some((f) => selected.includes(f.id));
            // 가장 가까운 곳 핀은 빨강 — 시트의 빨간 '길 찾기'와 짝(와이어프레임 ⑯)
            const isNearest = !!nearest && c.items.length === 1 && c.items[0].id === nearest.id;
            const color = on ? ui.ink : isNearest ? ui.red : tone.fg;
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
                  <View style={[s.pin, { backgroundColor: color }]}>
                    <Ionicons name={icon} size={iconSize.s} color={colors.surface} />
                  </View>
                )}
              </SettledMarker>
            );
          })}
        </MapView>
      )}

      <View style={s.top} pointerEvents="box-none">
        {kinds.map((k) => {
          const on = k.key === kind?.key;
          return (
            // 지도 위 종류 칩 — 40·16·글자 16(손 숫자)이라 지도를 가리고 버튼처럼 보였음. 목록 칩과 같은 32·12·t7(korean-app-feel '칩 필터'),
            // 누르는 범위는 hitSlop으로 40 유지
            <Press key={k.key} onPress={() => onSelectKind(k.key)} style={[s.kind, on && s.kindOn]} hitSlop={4} selected={on}>
              <Text style={[type.t7, on ? s.kindTextOn : s.kindText]}>{k.label}</Text>
            </Press>
          );
        })}
      </View>

      {h > 0 && (
        <SnapSheet
          h={h}
          header={
            <View style={s.head}>
              {selected ? <Text style={[type.t8, tabular]}>여기 {formatCount(list.length)}곳</Text> : <View />}
              {loading ? <Spinner size="small" color={ui.sub} /> : null}
            </View>
          }
        >
          {/* 정보 구조(ia-audit 편의시설, 2026-12-03 15회차): 1순위는 '지금 나한테 가장 가까운 한 곳' — 목록 맨 위 고정 카드 + 걸어서 길찾기 */}
          {nearest ? (
            <View style={s.nearest}>
              <Text style={[type.t8, { color: ui.red }]}>가장 가까운 곳</Text>
              {/* 와이어프레임 메모(2026-12-19) "길찾기가 가운데에 있는 것도 이상해" → 길 찾기를 이름·거리 줄 오른쪽에 붙여
                  제목과 한 덩어리로(예전엔 카드 아래 전체 폭 버튼이라 이름과 떨어져 가운데 떠 있었음) */}
              <View style={s.nearestRow}>
                <Press onPress={() => onPressItem(nearest.id)} outerStyle={s.grow}>
                  <Text style={type.t3} numberOfLines={2}>{nearest.name_ko || nearest.name}</Text>
                  <Text style={[type.t7, tabular]} numberOfLines={1}>
                    {[`도보 ${walkMin(nearest.distance_m)}분`, distance(nearest.distance_m)].join(" · ")}
                  </Text>
                </Press>
                <Button label="길 찾기" icon="navigate" size="s" variant="fill" onPress={() => walkDirections(nearest)} />
              </View>
              {/* 위치 설명은 보조 글자(t8) 한 줄로 아래에. 메모의 '소·중·대 라벨·운영 시간은 작게, 요금 숫자는 크게' 계층은
                  지도 목록 API(/places/facilities)가 요금·크기·운영 시간을 내려주지 않아 여기선 적용할 값이 없음 — 데이터가 생기면
                  요금 숫자 t4 + 위 줄 t8(소·중·대 · 운영 시간)로 */}
              {koreanOnly(nearest.description) ? (
                <Text style={type.t8} numberOfLines={1}>{koreanOnly(nearest.description)}</Text>
              ) : null}
            </View>
          ) : null}
          {/* 가장 가까운 곳과 나머지 줄 사이는 끝까지 그은 구분선 하나 — 예전엔 아래 여백 12만 있어 강조 덩어리와 목록이 붙어 보였음 */}
          {nearest ? <View style={s.nearestLine} /> : null}
          {nearest ? null : cityChips}
          <FlatList
            style={{ flex: 1 }}
            data={list}
            keyExtractor={(f) => String(f.id)}
            // 줄 사이 얇은 선(아이콘 오른쪽부터) — 흰 바탕에 64 줄이 여백만으로 이어져 어디서 끊기는지 흐렸음(배민·여기어때 목록식)
            ItemSeparatorComponent={Separator}
            renderItem={({ item }) => (
              <ListRow
                left={<Asset icon={icon} color={tone.fg} />}
                title={item.name_ko || item.name}
                // 줄 = 이름 t5 + 도보·거리 t7(와이어프레임 ⑯ 2순위). 요금은 데이터에 없어 오른쪽은 저장 하트만
                // '도보 N분'은 내 위치 기준일 때만(me && near). 아니면 distance_m은 지도 가운데 기준이라 거리만 —
                // 오사카역에서 잰 거리를 내 도보 시간처럼 보여 주던 문제(47회차 코드 리뷰). 위 '가장 가까운 곳'은 원래 me && near일 때만 나옴
                sub={me && near ? `도보 ${walkMin(item.distance_m)}분 · ${distance(item.distance_m)}` : `중심에서 ${distance(item.distance_m)}`}
                right={
                  <View style={s.right}>
                    <Press
                      onPress={() => onToggleFavorite(item)}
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
            ListFooterComponent={
              nearest && (kind?.cities ?? []).length ? (
                <View style={s.footer}>
                  <Text style={[type.t8, s.footerLabel]}>다른 도시</Text>
                  {cityChips}
                </View>
              ) : null
            }
            // 내려간 시트의 아랫부분은 화면 밖이라 그만큼 더 스크롤되게 함
            contentContainerStyle={{ paddingBottom: h * 0.4 + 24 }}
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

// 줄 구분선: 왼쪽은 아이콘 칸(Asset 40) + 간격 14 뒤 글자 시작에 맞춤(ListRow와 같은 값)
const Separator = () => <View style={s.sep} />;

const s = StyleSheet.create({
  top: { position: "absolute", top: spacing.md, left: mix.gutter, right: mix.gutter, flexDirection: "row", alignItems: "center", gap: spacing.sm },
  round: { width: 40, height: 40, borderRadius: corner.full, backgroundColor: mix.bg, alignItems: "center", justifyContent: "center", ...float },
  kind: { ...chipSize.m, borderRadius: corner.full, backgroundColor: mix.bg, justifyContent: "center", ...float },
  kindOn: { backgroundColor: ui.ink },
  kindText: { ...medium, color: ui.ink },
  kindTextOn: { fontWeight: text.t1.fontWeight, color: colors.textInverse },
  pin: { width: pinSize(26), height: pinSize(26), borderRadius: corner.full, borderWidth: 2, borderColor: colors.surface, alignItems: "center", justifyContent: "center" },
  right: { flexDirection: "row", alignItems: "center" },
  save: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: mix.gutter, paddingBottom: spacing.sm },
  cities: { gap: spacing.sm, paddingHorizontal: mix.gutter, alignItems: "center" },
  // 라벨·이름·거리 사이 4 하나로(예전 거리 줄은 gap 4 + marginTop 4 = 8이라 이름과 떨어져 보였음)
  nearest: { paddingHorizontal: mix.gutter, paddingBottom: spacing.lg, gap: spacing.xs },
  nearestRow: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  nearestLine: { height: StyleSheet.hairlineWidth, backgroundColor: ui.line },
  sep: { height: StyleSheet.hairlineWidth, backgroundColor: ui.line, marginLeft: mix.gutter + 40 + 14, marginRight: mix.gutter },
  grow: { flex: 1, minWidth: 0 },
  // 다른 도시 묶음 위 32 → 구역 간격 block(24, rhythm 토큰 — 12-24 정보 밀도로 줄인 값)
  footer: { marginTop: rhythm.block },
  footerLabel: { paddingHorizontal: mix.gutter, marginBottom: rhythm.inner },
});
