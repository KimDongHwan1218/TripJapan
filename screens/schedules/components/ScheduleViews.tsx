import React from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import Text from "@/components/ui/Text";
import { Button, FadeUp, IconBtn, kit, ListRow, PlaceAsset, Press, TextLink, Top, type } from "@/components/kit";
import Spinner from "@/components/ui/Spinner";
import { mix, PhotoCard, t } from "@/components/mix";
import { corner, rhythm, tabular, text, ui } from "@/styles/foundation";
import { colors } from "@/styles/colors";
import { CITY_META, getCityLabel, type TripCity } from "@/constants/cities";
import { getScheduleSubtitle } from "@/domain/schedule";
import { scheduleItemStates } from "@/domain/scheduleStatus";
import type { Schedule, Trip, TripDay } from "@/contexts/TripContext";
import type { RouteInfo } from "@/hooks/useRouteInfo";
import { koreanOnly } from "@/utils/korean";
import ScheduleMap from "./ScheduleMap";

// 일정 Day(와이어프레임 v1 「⑤ 일정 Day」) — 로고 줄 → 제목(도시 + 기간) → Day 칩 한 줄 → 작은 지도 → 장소 목록 → 장소 추가.
// 예전엔 지도가 화면 전체 + 끌어올리는 시트(45%/85%)라 시트를 올리기 전엔 목록이 반만 보였고, 여행 머리줄·다음 갈 곳 카드·
// 핀 번호 레일이 겹쳐 한 날의 순서가 한눈에 안 들어왔음 → 위에서 아래로 한 번에 읽히는 목록으로. 지도는 위치 확인용 120.
const MAP_H = 120;
const time = (s: Schedule) => (s.time && !s.time.startsWith("00:00") ? s.time.slice(0, 5) : null);
const md = (x: string) => { const d = new Date(x); return `${d.getMonth() + 1}.${d.getDate()}`; };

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
  const cur = p.schedulesByDay[p.currentDayIndex];
  const list = cur?.schedules ?? [];
  // 지난 곳 흐리게, 다음 갈 곳은 시간만 빨강(domain/scheduleStatus) — 예전 '다음 갈 곳' 카드는 목록과 같은 내용을 두 번 보여 줬음
  const states = cur ? scheduleItemStates(cur.day.date, list) : [];
  // 구간: routeInfo.segments는 좌표 있는 일정(mapSchedules) 사이 — 목록 칸을 지도 순서로 바꿔 찾음.
  // 경로는 도보로만 받으므로(container useRouteInfo "walking") 앞에 "도보"를 붙임. 요금 데이터는 없어 시간·거리만
  const seg = (i: number) => {
    const m = p.mapSchedules.findIndex((x) => x.id === list[i]?.id);
    const sg = m >= 0 ? p.routeInfo?.segments?.[m] : undefined;
    return sg && p.mapSchedules[m + 1]?.id === list[i + 1]?.id ? `도보 ${sg.duration} · ${sg.distance}` : null;
  };

  return (
    <View style={{ flex: 1, backgroundColor: mix.bg }}>
      {/* 다른 탭 첫 화면과 같은 로고 줄. '여행기록'은 지도 위 알약이었는데 지도가 작아져 오른쪽 아이콘으로(CI가 이 이름으로 누름) */}
      <Top background={mix.bg} right={<IconBtn icon="time-outline" label="여행기록" onPress={p.onPressViewHistory} />} />
      <ScrollView contentContainerStyle={{ paddingBottom: rhythm.block }} showsVerticalScrollIndicator={false}>
        <Text style={[text.t2, s.gutter]}>
          {getCityLabel(p.activeTrip.city)} <Text style={[text.t2, tabular]}>{md(p.activeTrip.start_date)} – {md(p.activeTrip.end_date)}</Text>
        </Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.daysWrap} contentContainerStyle={s.days}>
          {p.schedulesByDay.map((ds, i) => {
            const on = i === p.currentDayIndex;
            return (
              <Press key={ds.day.id} onPress={() => p.onSelectDay(i)} style={[s.day, on && s.dayOn]}>
                <Text style={[text.t7, tabular, s.dayText, on && s.dayTextOn]}>{i + 1}일 {md(ds.day.date)}</Text>
              </Press>
            );
          })}
        </ScrollView>
        <View style={s.map}>
          <ScheduleMap ref={p.mapRef} schedules={p.mapSchedules} routePoints={p.routeInfo?.polylinePoints} city={p.activeTrip.city} height={MAP_H} fitPadding={{ top: 24, right: 24, bottom: 24, left: 24 }} />
        </View>
        <View style={s.list}>
          {list.map((item, i) => {
            const st = states[i];
            const sub = getScheduleSubtitle(item);
            const before = i > 0 ? seg(i - 1) : null;
            return (
              <React.Fragment key={item.id}>
                {/* 구간 줄은 두 장소를 묶는 것이라 위아래 2만 띄움. 구간이 없으면 장소끼리 16 */}
                {before ? <Text style={[text.t7, tabular, s.seg]}>{before}</Text> : null}
                <View style={[s.row, i > 0 && { marginTop: before ? 2 : 16 }]}>
                  <Text style={[text.t6, tabular, s.time, st === "now" && { color: mix.red }, st === "done" && { color: ui.sub }]}>{time(item) ?? ""}</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={[text.t5, st === "done" && { color: ui.sub }]} numberOfLines={1}>{item.activity}</Text>
                    {sub ? <Text style={text.t7} numberOfLines={1}>{sub}</Text> : null}
                  </View>
                </View>
              </React.Fragment>
            );
          })}
        </View>
        {/* 점선 버튼 — 목록 끝에 붙는 '빈 칸' 느낌. 장소를 고치는 것도 같은 편집 화면이라 이름은 하나로 */}
        {cur && (
          <Press onPress={() => p.onEditDay(cur.day.id, cur.day.date)} style={s.add}>
            <Text style={text.t5}>+ 장소 추가</Text>
          </Press>
        )}
      </ScrollView>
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
            {reviewed > 0 && <Button variant="line" label="리뷰 모아 여행후기로 올리기" onPress={onPublishTripReview} style={s.reviewBtn} />}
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
  gutter: { paddingHorizontal: mix.gutter },
  // 와이어프레임 간격: 제목 → 12 → 칩 → 12 → 지도 → 12 → 목록 → 12 → 추가 버튼
  daysWrap: { flexGrow: 0, marginTop: 12 },
  days: { gap: 8, paddingHorizontal: mix.gutter },
  // 칩 = 모서리 full(§05). 고른 날만 잉크로 채움
  day: { height: 36, paddingHorizontal: 14, borderRadius: corner.full, borderWidth: 1, borderColor: mix.line, alignItems: "center", justifyContent: "center" },
  dayOn: { backgroundColor: mix.ink, borderColor: mix.ink },
  dayText: { color: ui.body },
  dayTextOn: { color: colors.textWhite },
  map: { marginTop: 12, marginHorizontal: mix.gutter, height: MAP_H, borderRadius: corner.card, overflow: "hidden", backgroundColor: ui.tint },
  list: { marginTop: 12, paddingHorizontal: mix.gutter },
  row: { flexDirection: "row", gap: 12 },
  // 시간 칸 48 고정 + 자릿수 폭 고정 — 09:00·13:30이 섞여도 이름 시작점이 한 줄로 맞음
  time: { width: 48, color: ui.ink, paddingTop: 1 },
  // 구간 줄은 이름 시작점(시간 48 + 간격 12)에 맞춰 들여 씀
  seg: { marginTop: 2, paddingLeft: 60 },
  add: { marginTop: 12, marginHorizontal: mix.gutter, height: 48, borderRadius: corner.control, borderWidth: 1, borderStyle: "dashed", borderColor: ui.lineStrong, alignItems: "center", justifyContent: "center" },
  reviewBtn: { marginHorizontal: mix.gutter, marginTop: 4 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 16, paddingHorizontal: mix.gutter },
  gridItem: { width: "47%", flexGrow: 1 },
});
