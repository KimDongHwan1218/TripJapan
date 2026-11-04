import React, { useMemo, useRef, useState } from "react";
import { Animated, PanResponder, ScrollView, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Text from "@/components/ui/Text";
import { Press } from "@/components/kit";
import { mix, PhotoCard, SectionTitle, t } from "@/components/mix";
import { CITY_META, getCityLabel, type TripCity } from "@/constants/cities";
import { getScheduleSubtitle } from "@/domain/schedule";
import type { Schedule } from "@/contexts/TripContext";
import type { TripVariantProps } from "./SchedulingTrip.variants";
import ScheduleMap from "./ScheduleMap";

// 일정 "믹스형"(지도 앱 + Wanderlog 참고) — 지도가 화면 전체, 일정은 끌어올리는 시트.
// 시트는 두 단계(45% / 85%). 손잡이를 끌거나 눌러서 전환. 일정 번호 = 지도 핀 번호.
const WEEK = ["일", "월", "화", "수", "목", "금", "토"];
const time = (s: Schedule) => (s.time && !s.time.startsWith("00:00") ? s.time.slice(0, 5) : null);

export function TripMix(p: TripVariantProps) {
  const insets = useSafeAreaInsets();
  const [h, setH] = useState(0);
  const sheetH = h * 0.85;
  const low = h ? sheetH - h * 0.45 : 0; // 내려간 상태의 이동량
  const y = useRef(new Animated.Value(0)).current; // 0=올림, 1=내림
  const offset = useRef(1);
  const initialized = useRef(false);
  if (h && !initialized.current) {
    y.setValue(low);
    initialized.current = true;
  }

  // PanResponder는 처음 한 번만 만들어져 low를 직접 쓰면 화면 크기를 재기 전 값(0)에 묶임 → ref로 읽음(실기기에서 시트가 안 내려갔음)
  const lowRef = useRef(0);
  lowRef.current = low;
  const snapTo = (toLow: boolean) => {
    offset.current = toLow ? 1 : 0;
    Animated.spring(y, { toValue: toLow ? lowRef.current : 0, useNativeDriver: true, speed: 18, bounciness: 3 }).start();
  };
  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dy) > 4,
        onPanResponderMove: (_, g) => {
          const base = offset.current ? lowRef.current : 0;
          y.setValue(Math.max(0, Math.min(lowRef.current, base + g.dy)));
        },
        onPanResponderRelease: (_, g) => {
          if (Math.abs(g.dy) < 4) return snapTo(!offset.current);
          snapTo(g.vy > 0.2 || (g.vy > -0.2 && g.dy > 0 && g.dy > lowRef.current / 3));
        },
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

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
        <View style={s.titlePill}>
          <Text style={t.name}>{getCityLabel(p.activeTrip.city)} 여행</Text>
        </View>
        <Press onPress={p.onPressViewHistory} style={s.titlePill}>
          <Text style={t.name}>지난 여행</Text>
        </Press>
      </View>

      {h > 0 && (
        <Animated.View style={[s.sheet, { height: sheetH, transform: [{ translateY: y }] }]}>
          <View {...pan.panHandlers} style={s.handleArea}>
            <View style={s.handle} />
          </View>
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
                  <Text style={[t.name, { fontSize: 16 }]} numberOfLines={2}>{item.activity}</Text>
                  {getScheduleSubtitle(item) ? <Text style={t.sub} numberOfLines={1}>{getScheduleSubtitle(item)}</Text> : null}
                </View>
                {time(item) ? <Text style={t.sub}>{time(item)}</Text> : null}
              </View>
            ))}
            {cur && (
              <Press onPress={() => p.onEditDay(cur.day.id, cur.day.date)} style={s.add}>
                <Ionicons name="add" size={20} color={mix.ink} />
                <Text style={t.name}>{list.length ? "장소 추가·고치기" : "이 날 장소 추가"}</Text>
              </Press>
            )}
          </ScrollView>
        </Animated.View>
      )}
    </View>
  );
}

const CITIES: TripCity[] = ["Tokyo", "Osaka", "Kyoto", "Fukuoka", "Sapporo", "Okinawa"];

export function EmptyMix({ onPressCity, onPressViewHistory }: { onPressCity?: (c: TripCity) => void; onPressViewHistory: () => void }) {
  const insets = useSafeAreaInsets();
  return (
    <ScrollView style={{ flex: 1, backgroundColor: mix.bg }} contentContainerStyle={{ paddingTop: insets.top + 16, paddingBottom: 32 }} showsVerticalScrollIndicator={false}>
      <SectionTitle
        title="어디로 떠날까요?"
        right={
          <Press onPress={onPressViewHistory} style={{ height: 36, justifyContent: "center" }}>
            <Text style={[t.sub, { color: mix.ink, textDecorationLine: "underline" }]}>지난 여행</Text>
          </Press>
        }
      />
      <View style={s.grid}>
        {CITIES.map((c) => (
          <PhotoCard key={c} style={s.gridItem} ratio={1} image={CITY_META[c].image} title={CITY_META[c].label.ko} sub={CITY_META[c].label.ja} onPress={() => onPressCity?.(c)} />
        ))}
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  top: { position: "absolute", left: 16, right: 16, flexDirection: "row", justifyContent: "space-between" },
  titlePill: {
    height: 40,
    paddingHorizontal: 16,
    borderRadius: 20,
    backgroundColor: mix.bg,
    justifyContent: "center",
    shadowColor: "#000",
    shadowOpacity: 0.15,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
  sheet: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: mix.bg,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    shadowColor: "#000",
    shadowOpacity: 0.15,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: -2 },
    elevation: 12,
  },
  handleArea: { height: 36, alignItems: "center", justifyContent: "center" },
  handle: { width: 36, height: 4, borderRadius: 2, backgroundColor: "#D5D5D5" },
  days: { gap: 8, paddingHorizontal: mix.gutter, paddingBottom: 12 },
  day: { width: 52, height: 60, borderRadius: 12, borderWidth: 1, borderColor: mix.line, alignItems: "center", justifyContent: "center" },
  dayOn: { backgroundColor: mix.ink, borderColor: mix.ink },
  dayTop: { fontSize: 12, lineHeight: 16, fontWeight: "600", color: mix.sub },
  dayNum: { fontSize: 18, lineHeight: 24, fontWeight: "700", color: mix.ink },
  dayTextOn: { color: "#FFFFFF" },
  item: { flexDirection: "row", gap: 12, paddingHorizontal: mix.gutter },
  rail: { width: 28, alignItems: "center" },
  pin: { width: 28, height: 28, borderRadius: 14, backgroundColor: mix.red, alignItems: "center", justifyContent: "center" },
  pinText: { fontSize: 13, lineHeight: 18, fontWeight: "700", color: "#FFFFFF" },
  line: { flex: 1, width: 2, backgroundColor: mix.line, marginVertical: 4 },
  itemBody: { flex: 1, paddingBottom: 20 },
  add: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4, height: 48, marginHorizontal: mix.gutter, marginTop: 4, borderRadius: 12, borderWidth: 1, borderColor: mix.ink },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 16, paddingHorizontal: mix.gutter },
  gridItem: { width: "47%", flexGrow: 1 },
});
