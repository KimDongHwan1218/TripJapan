import React, { RefObject, useMemo, useState } from "react";
import { ActivityIndicator, FlatList, ScrollView, StyleSheet, View } from "react-native";
import MapView, { Region } from "react-native-maps";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Text from "@/components/ui/Text";
import EmptyState from "@/components/ui/EmptyState";
import { Asset, Chip, ListRow, Press } from "@/components/kit";
import { mix, t } from "@/components/mix";
import { SnapSheet } from "@/components/mix/SnapSheet";
import { SettledMarker } from "@/components/NumberMarker";
import { CITY_META, type TripCity } from "@/constants/cities";
import { corner, float, iconSize, ui } from "@/styles/foundation";
import { tones } from "@/styles/tones";
import type { Facility, FacilityKind } from "./hooks/useFacilities";

// 편의시설 지도(코인락커·충전 등) — 일정 탭과 같은 지도 + 끌어올리는 시트.
// 한 건물에 여러 곳이 같은 좌표로 들어 있어(도쿄역 한 점에 22곳) 핀은 좌표별로 묶고, 누르면 그 묶음만 목록에 보여줌.
const CITIES = Object.keys(CITY_META) as TripCity[];
const ANCHOR = { x: 0.5, y: 0.5 };
const MAX_ITEMS = 100; // 서버가 한 번에 주는 상한 — 이 수에 닿으면 실제 개수가 아니라서 "가까운 100곳"으로 표시
const pinKey = (f: Facility) => `${f.latitude.toFixed(5)},${f.longitude.toFixed(5)}`;
const distance = (m: number) => (m < 1000 ? `${m}m` : `${(m / 1000).toFixed(1)}km`);

type Pin = { key: string; latitude: number; longitude: number; count: number };

export default function FacilityScreenView({
  kinds,
  kind,
  city,
  items,
  loading,
  error,
  selected,
  mapRef,
  initialRegion,
  onBack,
  onSelectKind,
  onSelectCity,
  onSelectPin,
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
  selected: string | null;
  mapRef: RefObject<MapView | null>;
  initialRegion: Region;
  onBack: () => void;
  onSelectKind: (key: string) => void;
  onSelectCity: (c: TripCity) => void;
  onSelectPin: (key: string | null) => void;
  onRegionChange: (r: Region, details?: { isGesture?: boolean }) => void;
  onRetry: () => void;
  onPressItem: (id: number) => void;
}) {
  const insets = useSafeAreaInsets();
  const [h, setH] = useState(0);
  const pins = useMemo(() => {
    const map = new Map<string, Pin>();
    items.forEach((f) => {
      const key = pinKey(f);
      const pin = map.get(key);
      if (pin) pin.count += 1;
      else map.set(key, { key, latitude: f.latitude, longitude: f.longitude, count: 1 });
    });
    return [...map.values()];
  }, [items]);
  const list = selected ? items.filter((f) => pinKey(f) === selected) : items;
  const tone = tones[kind?.tone ?? "blue"];
  const icon = (kind?.icon ?? "location") as keyof typeof Ionicons.glyphMap;

  return (
    <View style={{ flex: 1, backgroundColor: mix.bg }} onLayout={(e) => setH(e.nativeEvent.layout.height)}>
      {h > 0 && (
        <MapView
          ref={mapRef}
          style={StyleSheet.absoluteFill}
          initialRegion={initialRegion}
          mapPadding={{ top: 0, right: 0, left: 0, bottom: Math.round(h * 0.45) }}
          toolbarEnabled={false}
          showsUserLocation
          onRegionChangeComplete={onRegionChange}
          onPress={() => onSelectPin(null)}
        >
          {pins.map((p) => {
            const on = p.key === selected;
            return (
              <SettledMarker
                key={p.key}
                changeKey={`${p.count}:${on}:${kind?.key}`}
                coordinate={{ latitude: p.latitude, longitude: p.longitude }}
                anchor={ANCHOR}
                onPress={() => onSelectPin(p.key)}
              >
                <View style={[s.pin, { backgroundColor: on ? ui.ink : tone.fg }]}>
                  {p.count > 1 ? <Text style={s.pinText}>{p.count}</Text> : <Ionicons name={icon} size={iconSize.s} color="#FFFFFF" />}
                </View>
              </SettledMarker>
            );
          })}
        </MapView>
      )}

      <View style={[s.top, { top: insets.top + 8 }]} pointerEvents="box-none">
        <Press onPress={onBack} style={s.round} accessibilityLabel="뒤로" scaleTo={0.9}>
          <Ionicons name="chevron-back" size={iconSize.l} color={ui.ink} />
        </Press>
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
              {loading ? <ActivityIndicator size="small" color={ui.sub} /> : null}
            </View>
          }
        >
          <View style={{ height: 48 }}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.cities}>
              {CITIES.map((c) => (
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
                sub={item.description || item.address}
                right={<Text style={t.sub}>{distance(item.distance_m)}</Text>}
                onPress={() => onPressItem(item.id)}
              />
            )}
            // 내려간 시트의 아랫부분은 화면 밖이라 그만큼 더 스크롤되게 함
            contentContainerStyle={{ paddingBottom: h * 0.4 + 24 }}
            ListEmptyComponent={
              error ? (
                <EmptyState icon="alert-circle-outline" title="불러오지 못했어요" description="네트워크를 확인하고 다시 시도해주세요." actionLabel="다시 시도" onAction={onRetry} />
              ) : loading ? null : (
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
  pinText: { ...t.cap, color: "#FFFFFF" },
  head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: mix.gutter, paddingBottom: 8 },
  cities: { gap: 8, paddingHorizontal: mix.gutter, alignItems: "center" },
  empty: { ...t.body, textAlign: "center", paddingVertical: 32, color: ui.sub },
});
