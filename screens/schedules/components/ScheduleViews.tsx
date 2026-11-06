import React, { useEffect, useRef, useState } from "react";
import { Animated, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Text from "@/components/ui/Text";
import { Button, FadeUp, kit, ListRow, PlaceAsset, Press, TextLink, Top, type } from "@/components/kit";
import Spinner from "@/components/ui/Spinner";
import { SnapSheet } from "@/components/mix/SnapSheet";
import { mix, PhotoCard, t } from "@/components/mix";
import { corner, float } from "@/styles/foundation";
import { CITY_META, getCityLabel, type TripCity } from "@/constants/cities";
import { getScheduleSubtitle } from "@/domain/schedule";
import type { Schedule, Trip, TripDay } from "@/contexts/TripContext";
import type { RouteInfo } from "../hooks/useRouteInfo";
import { koreanOnly } from "@/utils/korean";
import ScheduleMap from "./ScheduleMap";

// 일정 — 지도가 화면 전체, 일정은 끌어올리는 시트.
// 시트는 두 단계(45% / 85%). 손잡이를 끌거나 눌러서 전환. 일정 번호 = 지도 핀 번호.
const WEEK = ["일", "월", "화", "수", "목", "금", "토"];
const time = (s: Schedule) => (s.time && !s.time.startsWith("00:00") ? s.time.slice(0, 5) : null);

// 여행기록 버튼: 지도가 뜨면 잠깐 펼쳐져 있다가 점으로 접힘. 점을 누르면 펼쳐지고, 펼친 걸 누르면 이동.
// 일정을 볼 땐 거의 안 쓰는 버튼이라 지도를 가리지 않게 함(2026-11-07 사용자)
const SHOW_MS = 2000;
const DOT = 14;
function RecordButton({ onPress }: { onPress: () => void }) {
  const [open, setOpen] = useState(true);
  const v = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    Animated.timing(v, { toValue: open ? 1 : 0, duration: 220, useNativeDriver: false }).start();
    if (!open) return;
    const timer = setTimeout(() => setOpen(false), SHOW_MS);
    return () => clearTimeout(timer);
  }, [open, v]);
  return (
    <Pressable onPress={() => (open ? onPress() : setOpen(true))} hitSlop={20} accessibilityRole="button" accessibilityLabel="여행기록">
      <Animated.View
        style={[
          s.record,
          {
            width: v.interpolate({ inputRange: [0, 1], outputRange: [DOT, 88] }),
            height: v.interpolate({ inputRange: [0, 1], outputRange: [DOT, 40] }),
          },
        ]}
      >
        <Animated.View style={{ opacity: v }}>
          <Text style={t.name} numberOfLines={1}>여행기록</Text>
        </Animated.View>
      </Animated.View>
    </Pressable>
  );
}

export type VisitedPlace = {
  id: number;
  name: string;
  address: string;
  category: string | null;
  thumbnail_url: string | null;
  reviewed: boolean;
};

type TripMapProps = {
  activeTrip: Trip;
  schedulesByDay: { day: TripDay; schedules: Schedule[] }[];
  currentDayIndex: number;
  onSelectDay: (idx: number) => void;
  mapRef: React.RefObject<any>;
  mapSchedules: Schedule[];
  routeInfo: RouteInfo | null;
  onEditDay: (tripDayId: number, date: string) => void;
  onPressViewHistory: () => void;
};

export function TripMap(p: TripMapProps) {
  const insets = useSafeAreaInsets();
  const [h, setH] = useState(0);
  const cur = p.schedulesByDay[p.currentDayIndex];
  const list = cur?.schedules ?? [];
  const today = new Date().toDateString();

  return (
    <View style={{ flex: 1, backgroundColor: mix.bg }} onLayout={(e) => setH(e.nativeEvent.layout.height)}>
      {h > 0 && (
        <View style={StyleSheet.absoluteFill}>
          <ScheduleMap ref={p.mapRef} schedules={p.mapSchedules} routePoints={p.routeInfo?.polylinePoints} city={p.activeTrip.city} height={h} fitPadding={{ top: 110, right: 50, bottom: Math.round(h * 0.45) + 30, left: 50 }} />
        </View>
      )}
      <View style={[s.top, { top: insets.top + 8 }]} pointerEvents="box-none">
        <RecordButton onPress={p.onPressViewHistory} />
      </View>

      {h > 0 && (
        <SnapSheet h={h}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={s.days}>
            {p.schedulesByDay.map((ds, i) => {
              const d = new Date(ds.day.date);
              const on = i === p.currentDayIndex;
              return (
                <Press key={ds.day.id} onPress={() => p.onSelectDay(i)} style={[s.day, on && s.dayOn]}>
                  <Text style={[s.dayTop, on && s.dayTextOn]}>{d.toDateString() === today ? "오늘" : WEEK[d.getDay()]}</Text>
                  <Text style={[s.dayNum, on && s.dayTextOn]}>{d.getDate()}</Text>
                </Press>
              );
            })}
          </ScrollView>
          <ScrollView contentContainerStyle={{ paddingBottom: 32 }} showsVerticalScrollIndicator={false}>
            {list.map((item, i) => (
              <View key={item.id} style={s.item}>
                <View style={s.rail}>
                  <View style={s.pin}>
                    <Text style={s.pinText}>{i + 1}</Text>
                  </View>
                  {i < list.length - 1 && <View style={s.line} />}
                </View>
                <View style={s.itemBody}>
                  <Text style={t.name} numberOfLines={2}>{item.activity}</Text>
                  {getScheduleSubtitle(item) ? <Text style={t.sub} numberOfLines={1}>{getScheduleSubtitle(item)}</Text> : null}
                </View>
                {time(item) ? <Text style={t.sub}>{time(item)}</Text> : null}
              </View>
            ))}
            {cur && (
              <Button variant="line" label={list.length ? "장소 추가·고치기" : "이 날 장소 추가"} onPress={() => p.onEditDay(cur.day.id, cur.day.date)} style={s.add} />
            )}
          </ScrollView>
        </SnapSheet>
      )}
    </View>
  );
}

const CITIES: TripCity[] = ["Tokyo", "Osaka", "Kyoto", "Fukuoka", "Sapporo", "Okinawa"];

// 여행이 없을 때 — 큰 제목과 도시 사진. 여행이 끝난 지 7일 안이면 다녀온 곳 리뷰를 먼저 권함
export function EmptyTrip({
  onPressCity,
  onPressViewHistory,
  recentlyEndedTrip,
  visitedPlaces,
  visitedPlacesLoading,
  onWriteVisitedReview,
}: {
  onPressCity: (c: TripCity) => void;
  onPressViewHistory: () => void;
  recentlyEndedTrip: Trip | null;
  visitedPlaces: VisitedPlace[];
  visitedPlacesLoading: boolean;
  onWriteVisitedReview: (place: VisitedPlace) => void;
}) {
  return (
    <View style={{ flex: 1, backgroundColor: mix.bg }}>
      <Top background={mix.bg} />
      <ScrollView contentContainerStyle={{ paddingBottom: 32 }} showsVerticalScrollIndicator={false}>
        <FadeUp index={0}>
          <Text style={[type.t2, { paddingHorizontal: kit.gutter, paddingBottom: 8 }]}>{"어디로\n떠날까요?"}</Text>
          <ListRow title="여행기록" arrow onPress={onPressViewHistory} />
        </FadeUp>
        {recentlyEndedTrip && (
          <FadeUp index={1} style={{ paddingTop: 12 }}>
            <Text style={[type.t4, { paddingHorizontal: kit.gutter }]}>{getCityLabel(recentlyEndedTrip.city)} 여행은 어떠셨나요?</Text>
            {visitedPlacesLoading ? (
              <Spinner size="small" style={{ paddingVertical: 16 }} />
            ) : (
              visitedPlaces.map((place) => (
                <ListRow
                  key={place.id}
                  left={<PlaceAsset uri={place.thumbnail_url} category={place.category} />}
                  title={place.name}
                  sub={koreanOnly(place.address)}
                  right={place.reviewed ? <Text style={t.sub}>작성 완료</Text> : <TextLink label="리뷰 쓰기" onPress={() => onWriteVisitedReview(place)} />}
                />
              ))
            )}
          </FadeUp>
        )}
        <FadeUp index={2} style={[s.grid, { paddingTop: 16 }]}>
          {CITIES.map((c) => (
            <PhotoCard key={c} style={s.gridItem} image={CITY_META[c].image} title={CITY_META[c].label.ko} onPress={() => onPressCity(c)} />
          ))}
        </FadeUp>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  top: { position: "absolute", left: mix.gutter, right: mix.gutter, flexDirection: "row", justifyContent: "flex-end" },
  record: { borderRadius: corner.full, backgroundColor: mix.bg, alignItems: "center", justifyContent: "center", overflow: "hidden", ...float },
  days: { gap: 8, paddingHorizontal: mix.gutter, paddingBottom: 12 },
  day: { width: 52, height: 60, borderRadius: corner.control, borderWidth: 1, borderColor: mix.line, alignItems: "center", justifyContent: "center" },
  dayOn: { backgroundColor: mix.ink, borderColor: mix.ink },
  dayTop: t.cap,
  dayNum: { ...t.name, fontWeight: "700" },
  dayTextOn: { color: "#FFFFFF" },
  item: { flexDirection: "row", gap: 12, paddingHorizontal: mix.gutter },
  rail: { width: 26, alignItems: "center" },
  pin: { width: 26, height: 26, borderRadius: corner.full, backgroundColor: mix.red, alignItems: "center", justifyContent: "center" },
  pinText: { ...t.sub, fontWeight: "700", color: "#FFFFFF" },
  line: { flex: 1, width: 2, backgroundColor: mix.line, marginVertical: 4 },
  itemBody: { flex: 1, paddingBottom: 20 },
  add: { marginHorizontal: mix.gutter, marginTop: 4 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 16, paddingHorizontal: mix.gutter },
  gridItem: { width: "47%", flexGrow: 1 },
});
