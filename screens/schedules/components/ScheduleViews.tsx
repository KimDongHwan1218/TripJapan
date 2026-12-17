import React, { useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Text from "@/components/ui/Text";
import { Button, FadeUp, kit, ListRow, PlaceAsset, Press, TextLink, Top, type } from "@/components/kit";
import Spinner from "@/components/ui/Spinner";
import { SnapSheet } from "@/components/mix/SnapSheet";
import { mix, PhotoCard, t } from "@/components/mix";
import { corner, float, iconSize, ui } from "@/styles/foundation";
import { colors } from "@/styles/colors";
import { Ionicons } from "@expo/vector-icons";
import { CITY_META, getCityLabel, type TripCity } from "@/constants/cities";
import { getScheduleSubtitle } from "@/domain/schedule";
import { scheduleItemStates } from "@/domain/scheduleStatus";
import { getTripPhase } from "@/domain/tripPhase";
import type { Schedule, Trip, TripDay } from "@/contexts/TripContext";
import type { RouteInfo } from "@/hooks/useRouteInfo";
import { koreanOnly } from "@/utils/korean";
import ScheduleMap from "./ScheduleMap";
import { useTaviPick } from "@/screens/home/components/sections/shared";
import { PhotoTile, PhotoTileRow } from "@/components/express";
import { hasJapanese } from "@/utils/korean";

// 일정 — 지도가 화면 전체, 일정은 끌어올리는 시트.
// 시트는 두 단계(45% / 85%). 손잡이를 끌거나 눌러서 전환. 일정 번호 = 지도 핀 번호.
const WEEK = ["일", "월", "화", "수", "목", "금", "토"];
const time = (s: Schedule) => (s.time && !s.time.startsWith("00:00") ? s.time.slice(0, 5) : null);

// 여행기록 버튼: 반투명 흰 알약 + 글자, 항상 그대로 둔다.
// 2026-11-07엔 2초 뒤 점으로 접었는데 지난 여행을 찾기 어렵다는 피드백으로 취소, 글자만 두니 티가 안 나서
// 반투명 배경을 다시 깔았음(2026-11-14 사용자).
function RecordButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable onPress={onPress} hitSlop={16} accessibilityRole="button" accessibilityLabel="여행기록" style={({ pressed }) => [s.record, pressed && { opacity: 0.5 }]}>
      <Ionicons name="time-outline" size={iconSize.s} color={mix.ink} />
      <Text style={t.name}>여행기록</Text>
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
  // 지난 곳 흐리게, 다음 갈 곳 하나만 빨강(domain/scheduleStatus)
  const states = cur ? scheduleItemStates(cur.day.date, list) : [];
  const today = new Date().toDateString();
  // 정보 구조 공통(2026-12-03 사용자 #50): 이 화면엔 어느 여행인지·며칠차인지가 어디에도 없었음 → 시트 맨 위 여행 머리줄
  const phase = getTripPhase(p.activeTrip);
  // B 발견 중심: 일정 아래에 그 도시에서 가볼 곳 사진 줄 — 둘러보다가 이 날에 담는 흐름(빈 날일수록 중요)
  const { places, openPlace } = useTaviPick(p.activeTrip.city);
  const ideas = places.filter((pl) => !hasJapanese(pl.name_ko || pl.name)).sort((a, b) => Number(!!b.thumbnail_url) - Number(!!a.thumbnail_url)).slice(0, 8);
  const nextIdx = states.indexOf("now");
  // 구간 시간: routeInfo.segments는 좌표 있는 일정(mapSchedules) 사이 — 목록 칸을 지도 순서로 바꿔 찾음
  const seg = (i: number) => {
    const m = p.mapSchedules.findIndex((x) => x.id === list[i]?.id);
    const sg = m >= 0 ? p.routeInfo?.segments?.[m] : undefined;
    return sg && p.mapSchedules[m + 1]?.id === list[i + 1]?.id ? `${sg.duration} · ${sg.distance}` : null;
  };
  const segTo = (i: number) => (i > 0 ? seg(i - 1) : null);
  const md = (x: string) => { const d = new Date(x); return `${d.getMonth() + 1}.${d.getDate()}`; };
  const phaseLabel = phase.status === "PRE"
    ? `D-${Math.max(1, Math.ceil((new Date(p.activeTrip.start_date).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 86400000))}`
    : phase.status === "ONGOING" ? `${phase.dayNumber}일차 / ${phase.totalDays}일` : "다녀온 여행";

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
          <View style={s.head}>
            <Text style={type.t4}>{getCityLabel(p.activeTrip.city)} 여행 · {phaseLabel}</Text>
            <Text style={t.sub}>{md(p.activeTrip.start_date)} – {md(p.activeTrip.end_date)} · {phase.totalDays}일</Text>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={s.days}>
            {p.schedulesByDay.map((ds, i) => {
              const d = new Date(ds.day.date);
              const on = i === p.currentDayIndex;
              return (
                <Press key={ds.day.id} onPress={() => p.onSelectDay(i)} style={[s.day, on && s.dayOn]}>
                  <Text style={[s.dayTop, on && s.dayTextOn]}>{d.toDateString() === today ? "오늘" : `${i + 1}일차`}</Text>
                  <Text style={[s.dayNum, on && s.dayTextOn]}>{d.getDate()}<Text style={[t.cap, on && s.dayTextOn]}>{WEEK[d.getDay()]}</Text></Text>
                </Press>
              );
            })}
          </ScrollView>
          <ScrollView contentContainerStyle={{ paddingBottom: 32 }} showsVerticalScrollIndicator={false}>
            {/* A 여행 중심: 여행 중 1순위 = 다음 갈 곳과 가는 데 걸리는 시간. 예전엔 핀 색·작은 "다음" 글자에 묻혀 있었음 */}
            {nextIdx >= 0 ? (
              <View style={s.next}>
                <Text style={[t.sub, { color: mix.red, fontWeight: "700" }]}>다음 갈 곳{time(list[nextIdx]) ? ` · ${time(list[nextIdx])}` : ""}</Text>
                <Text style={type.t4} numberOfLines={2}>{list[nextIdx].activity}</Text>
                {segTo(nextIdx) ? <Text style={t.sub}>앞 장소에서 {segTo(nextIdx)}</Text> : null}
              </View>
            ) : null}
            {list.map((item, i) => {
              const st = states[i];
              return (
                <View key={item.id} style={s.item}>
                  <View style={s.rail}>
                    <View style={[s.pin, st === "now" ? s.pinNow : st === "done" ? s.pinDone : null]}>
                      <Text style={s.pinText}>{i + 1}</Text>
                    </View>
                    {i < list.length - 1 && <View style={s.line} />}
                  </View>
                  <View style={s.itemBody}>
                    <Text style={[t.name, st === "done" && { color: ui.sub }]} numberOfLines={2}>{item.activity}</Text>
                    {/* 이름 아래엔 시간만 — 오른쪽 끝 시간은 어색했고, 주소는 필요 없다(2026-11-14 사용자) */}
                    {time(item) || st === "now" ? (
                      <Text style={t.sub}>
                        {st === "now" ? <Text style={[t.sub, { color: mix.red, fontWeight: "700" }]}>{time(item) ? "다음 " : "다음"}</Text> : null}
                        {time(item)}
                      </Text>
                    ) : null}
                    {i < list.length - 1 && seg(i) ? <Text style={[t.cap, { marginTop: 6 }]}>↓ 도보 {seg(i)}</Text> : null}
                  </View>
                </View>
              );
            })}
            {cur && (
              <Button variant="line" label={list.length ? "장소 추가·고치기" : "이 날 장소 추가"} onPress={() => p.onEditDay(cur.day.id, cur.day.date)} style={s.add} />
            )}
            {ideas.length ? (
              <View style={{ marginTop: 32, gap: 12 }}>
                <Text style={[type.t5, { paddingHorizontal: mix.gutter, fontWeight: "700" }]}>{getCityLabel(p.activeTrip.city)}에서 가볼 곳</Text>
                <PhotoTileRow>
                  {ideas.map((pl) => (
                    <PhotoTile key={pl.id} uri={pl.thumbnail_url} category={pl.category} title={pl.name_ko || pl.name} onPress={() => openPlace(pl)} />
                  ))}
                </PhotoTileRow>
              </View>
            ) : null}
          </ScrollView>
        </SnapSheet>
      )}
    </View>
  );
}

const CITIES: TripCity[] = ["Tokyo", "Osaka", "Kyoto", "Fukuoka", "Sapporo", "Okinawa"];

// 여행이 없을 때 — 다녀온 여행 정리(끝난 지 7일 안) → 큰 제목과 도시 사진 → 다른 도시 → 여행기록(여행이 있을 때만).
// 정보 구조(ia-audit 일정 탭): 여행기록이 제목 바로 밑이라 처음 쓰는 사람에겐 빈 화면으로 가는 링크가 1순위 자리였고,
// 사진 6개 밖의 9개 도시는 여행기록 → 새 여행으로 돌아가야만 고를 수 있었음. 리뷰를 써도 여행후기 글로 가는 길이 없었음
export function EmptyTrip({
  onPressCity,
  onPressOtherCity,
  onPressViewHistory,
  hasTrips,
  recentlyEndedTrip,
  visitedPlaces,
  visitedPlacesLoading,
  visitedPlacesError,
  onRetryVisitedPlaces,
  onWriteVisitedReview,
  onPublishTripReview,
}: {
  onPressCity: (c: TripCity) => void;
  onPressOtherCity: () => void;
  onPressViewHistory: () => void;
  hasTrips: boolean;
  recentlyEndedTrip: Trip | null;
  visitedPlaces: VisitedPlace[];
  visitedPlacesLoading: boolean;
  visitedPlacesError: boolean;
  onRetryVisitedPlaces: () => void;
  onWriteVisitedReview: (place: VisitedPlace) => void;
  onPublishTripReview: () => void;
}) {
  const reviewed = visitedPlaces.filter((v) => v.reviewed).length;
  const others = Object.keys(CITY_META).length - CITIES.length;
  return (
    <View style={{ flex: 1, backgroundColor: mix.bg }}>
      <Top background={mix.bg} />
      <ScrollView contentContainerStyle={{ paddingBottom: 32 }} showsVerticalScrollIndicator={false}>
        {/* 다녀온 곳이 0곳이면 제목만 남지 않게 통째로 숨김. 돌아올 때마다 다시 받으므로 목록이 있으면 로딩 표시 없이 그대로 둠(#99) */}
        {recentlyEndedTrip && (visitedPlaces.length > 0 || visitedPlacesLoading || visitedPlacesError) && (
          <FadeUp index={0} style={{ paddingBottom: 24 }}>
            <Text style={[type.t4, { paddingHorizontal: kit.gutter }]}>{getCityLabel(recentlyEndedTrip.city)} 여행은 어떠셨나요?</Text>
            {visitedPlaces.length > 0 && (
              <Text style={[t.sub, { paddingHorizontal: kit.gutter, paddingTop: 4 }]}>리뷰 {reviewed}/{visitedPlaces.length}곳</Text>
            )}
            {visitedPlacesLoading && visitedPlaces.length === 0 ? (
              <Spinner size="small" style={{ paddingVertical: 16 }} />
            ) : visitedPlacesError ? (
              <ListRow title="다녀온 곳을 불러오지 못했어요" right={<TextLink label="다시 시도" onPress={onRetryVisitedPlaces} />} />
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
            {/* 리뷰가 하나라도 있으면 다음 단계 — 모아서 타비톡 여행후기로 */}
            {reviewed > 0 && <Button variant="line" label="리뷰 모아 여행후기로 올리기" onPress={onPublishTripReview} style={s.add} />}
          </FadeUp>
        )}
        <FadeUp index={1}>
          <Text style={[type.t2, { paddingHorizontal: kit.gutter, paddingBottom: 16 }]}>{recentlyEndedTrip ? "다음엔 어디로\n떠날까요?" : "어디로\n떠날까요?"}</Text>
        </FadeUp>
        <FadeUp index={2} style={s.grid}>
          {CITIES.map((c) => (
            <PhotoCard key={c} style={s.gridItem} image={CITY_META[c].image} title={CITY_META[c].label.ko} onPress={() => onPressCity(c)} />
          ))}
        </FadeUp>
        <FadeUp index={3} style={{ paddingTop: 8 }}>
          <ListRow title="다른 도시" sub={`나고야·나라·요코하마 등 ${others}곳`} arrow onPress={onPressOtherCity} />
          {hasTrips && <ListRow title="여행기록" arrow onPress={onPressViewHistory} />}
        </FadeUp>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  top: { position: "absolute", left: mix.gutter, right: mix.gutter, flexDirection: "row", justifyContent: "flex-end" },
  record: { flexDirection: "row", alignItems: "center", gap: 6, height: 40, paddingHorizontal: 14, borderRadius: corner.full, backgroundColor: "rgba(255,255,255,0.85)", ...float },
  next: { marginHorizontal: mix.gutter, marginBottom: 16, padding: 16, gap: 4, borderRadius: corner.card, backgroundColor: ui.tint },
  head: { paddingHorizontal: mix.gutter, paddingBottom: 12, gap: 2 },
  days: { gap: 8, paddingHorizontal: mix.gutter, paddingBottom: 12 },
  day: { width: 52, height: 60, borderRadius: corner.control, borderWidth: 1, borderColor: mix.line, alignItems: "center", justifyContent: "center" },
  dayOn: { backgroundColor: mix.ink, borderColor: mix.ink },
  dayTop: t.cap,
  dayNum: { ...t.name, fontWeight: "700" },
  dayTextOn: { color: colors.textWhite },
  item: { flexDirection: "row", gap: 12, paddingHorizontal: mix.gutter },
  rail: { width: 26, alignItems: "center" },
  // 핀: 기본 잉크, 다음 갈 곳만 빨강, 지난 곳은 연회색(예전엔 전부 빨강이라 지금 어디인지 안 보였음)
  pin: { width: 26, height: 26, borderRadius: corner.full, backgroundColor: mix.ink, alignItems: "center", justifyContent: "center" },
  pinNow: { backgroundColor: mix.red },
  pinDone: { backgroundColor: ui.lineStrong },
  pinText: { ...t.sub, fontWeight: "700", color: colors.textWhite },
  line: { flex: 1, width: 2, backgroundColor: mix.line, marginVertical: 4 },
  itemBody: { flex: 1, paddingBottom: 20 },
  add: { marginHorizontal: mix.gutter, marginTop: 4 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 16, paddingHorizontal: mix.gutter },
  gridItem: { width: "47%", flexGrow: 1 },
});
