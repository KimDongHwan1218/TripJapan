import React from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import Text from "@/components/ui/Text";
import { Button, Chip, FadeUp, IconBtn, kit, ListRow, PlaceAsset, Press, TextLink, Top, type } from "@/components/kit";
import Spinner from "@/components/ui/Spinner";
import { mix, PhotoCard, t } from "@/components/mix";
import { corner, rhythm, tabular, ui } from "@/styles/foundation";
import { spacing } from "@/styles/spacing";
import { CITY_META, getCityLabel, type TripCity } from "@/constants/cities";
import { getScheduleSubtitle } from "@/domain/schedule";
import { scheduleItemStates } from "@/domain/scheduleStatus";
import type { Schedule, Trip, TripDay } from "@/contexts/TripContext";
import type { RouteInfo } from "@/hooks/useRouteInfo";
import { koreanOnly } from "@/utils/korean";
import ScheduleMap from "./ScheduleMap";
import { useTaviPick } from "@/screens/home/components/sections/shared";
import { PhotoTile, PhotoTileRow } from "@/components/express";
import { hasJapanese } from "@/utils/korean";

// 일정 Day 화면 — 와이어프레임 v1 「⑤ 일정 Day(L1)」(2026-12-17):
// 로고 줄 → 큰 제목 "도시 날짜범위" → Day 칩 한 줄 → 작은 지도(120) → 시간 열 + 장소명 줄, 줄 사이 이동 구간 → 점선 "+ 장소 추가".
// 예전엔 지도가 화면 전체 + 끌어올리는 시트라 어느 여행·며칠인지가 시트 안 작은 글자에 묻혔고, 다른 탭 첫 화면(로고 + 큰 제목)과도 달랐음.
// "길게 눌러 순서를 바꾸세요" 같은 상시 안내는 두지 않는다 — 순서 바꾸기는 편집 화면(SortableScheduleList)에서 그대로.
const time = (s: Schedule) => (s.time && !s.time.startsWith("00:00") ? s.time.slice(0, 5) : null);
const md = (x: string) => { const d = new Date(x); return `${d.getMonth() + 1}.${d.getDate()}`; };
// 시간 열 폭 48(와이어프레임 .time) — 시간이 없는 줄도 같은 폭을 비워 장소명이 한 줄로 세로 정렬됨
const TIME_W = spacing.xxxl;
// 작은 지도 높이 — 목록이 첫 화면에 4줄은 보이게(와이어프레임 120)
const MAP_H = 120;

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
  // 지난 곳 흐리게, 다음 갈 곳 하나만 빨강(domain/scheduleStatus) — 핀이 빠진 대신 시간 글자 색으로
  const states = cur ? scheduleItemStates(cur.day.date, list) : [];
  // 가볼 곳 사진 줄: 일정 아래에서 둘러보다 이 날에 담는 흐름(빈 날일수록 중요) — 와이어프레임 밖(첫 화면 아래)이라 그대로 둠
  const { places, openPlace } = useTaviPick(p.activeTrip.city);
  const ideas = places.filter((pl) => !hasJapanese(pl.name_ko || pl.name)).sort((a, b) => Number(!!b.thumbnail_url) - Number(!!a.thumbnail_url)).slice(0, 8);
  // 구간 시간: routeInfo.segments는 좌표 있는 일정(mapSchedules) 사이 — 목록 칸을 지도 순서로 바꿔 찾음
  const seg = (i: number) => {
    const m = p.mapSchedules.findIndex((x) => x.id === list[i]?.id);
    const sg = m >= 0 ? p.routeInfo?.segments?.[m] : undefined;
    return sg && p.mapSchedules[m + 1]?.id === list[i + 1]?.id ? `${sg.duration} · ${sg.distance}` : null;
  };
  const edit = () => cur && p.onEditDay(cur.day.id, cur.day.date);

  return (
    <View style={{ flex: 1, backgroundColor: mix.bg }}>
      {/* 여행기록은 로고 줄 오른쪽 아이콘(와이어프레임 .top .ic). 접근성 이름 "여행기록"은 maestro ci_trip이 찾는 글자 */}
      <Top background={mix.bg} right={<IconBtn icon="time-outline" label="여행기록" onPress={p.onPressViewHistory} />} />
      <ScrollView contentContainerStyle={{ paddingBottom: rhythm.block }} showsVerticalScrollIndicator={false}>
        <Text style={[type.t2, s.pad]} numberOfLines={1}>
          {getCityLabel(p.activeTrip.city)} <Text style={[type.t2, tabular]}>{md(p.activeTrip.start_date)} – {md(p.activeTrip.end_date)}</Text>
        </Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.chipsWrap} contentContainerStyle={s.chips}>
          {p.schedulesByDay.map((ds, i) => (
            <Chip key={ds.day.id} label={`${i + 1}일 ${md(ds.day.date)}`} on={i === p.currentDayIndex} onPress={() => p.onSelectDay(i)} />
          ))}
        </ScrollView>
        {/* 작은 지도: 스크롤 안이라 지도를 끌면 목록 스크롤과 다툼 → 손은 막고, 누르면 그날 편집 화면(큰 지도)으로 */}
        <Press onPress={edit} scaleTo={1} outerStyle={s.mapWrap} accessibilityLabel="지도 크게 보기">
          <View pointerEvents="none" style={s.map}>
            <ScheduleMap ref={p.mapRef} schedules={p.mapSchedules} routePoints={p.routeInfo?.polylinePoints} city={p.activeTrip.city} height={MAP_H} fitPadding={FIT} />
          </View>
        </Press>
        <View>
          {list.map((item, i) => {
            const st = states[i];
            const sub = getScheduleSubtitle(item);
            const move = i < list.length - 1 ? seg(i) : null;
            return (
              <React.Fragment key={item.id}>
                <Press onPress={edit} scaleTo={0.99} pressedBg={ui.press} style={s.row}>
                  <Text style={[s.time, st === "now" && s.timeNow, st === "done" && s.timeDone]}>{time(item) ?? (st === "now" ? "다음" : "")}</Text>
                  <View style={s.rowText}>
                    <Text style={[type.t5, st === "done" && s.timeDone]} numberOfLines={2}>{item.activity}</Text>
                    {sub ? <Text style={type.t7} numberOfLines={1}>{sub}</Text> : null}
                  </View>
                </Press>
                {move ? <Text style={[type.t7, tabular, s.move]}>도보 {move}</Text> : null}
              </React.Fragment>
            );
          })}
        </View>
        {cur && (
          <Press onPress={edit} style={[s.addDashed, !list.length && s.addAlone]}>
            <Text style={[type.t6, s.addLabel]}>+ 장소 추가</Text>
          </Press>
        )}
        {ideas.length ? (
          <View style={s.ideas}>
            <Text style={[type.t4, s.pad]}>{getCityLabel(p.activeTrip.city)}에서 가볼 곳</Text>
            <PhotoTileRow>
              {ideas.map((pl) => (
                <PhotoTile key={pl.id} uri={pl.thumbnail_url} category={pl.category} title={pl.name_ko || pl.name} onPress={() => openPlace(pl)} />
              ))}
            </PhotoTileRow>
          </View>
        ) : null}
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

// 지도 안 핀 여백 — 120 높이라 예전 시트용(아래 45%) 여백이면 핀이 한 점으로 몰림
const FIT = { top: spacing.xl, right: spacing.xl, bottom: spacing.xl, left: spacing.xl };

const s = StyleSheet.create({
  pad: { paddingHorizontal: mix.gutter },
  // 와이어프레임 .g12: 제목·칩·지도·목록·버튼 사이 12
  chipsWrap: { flexGrow: 0, marginTop: spacing.md },
  chips: { gap: spacing.sm, paddingHorizontal: mix.gutter },
  mapWrap: { marginTop: spacing.md, marginHorizontal: mix.gutter },
  map: { height: MAP_H, borderRadius: corner.card, borderCurve: "continuous", overflow: "hidden", backgroundColor: ui.tint },
  // 줄: 시간 열(48, 숫자 폭 고정) + 12 + 장소명. 구분선 없이(와이어프레임 border:0) 세로 12
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingVertical: spacing.md, paddingHorizontal: mix.gutter },
  rowText: { flex: 1, minWidth: 0 },
  time: { ...type.t6, ...tabular, width: TIME_W, color: ui.ink },
  timeNow: { color: ui.red },
  timeDone: { color: ui.sub },
  // 이동 구간: 장소명 시작선(48 + 12)에 맞추고 위아래 줄에 2로 붙여 두 장소를 잇는 묶음으로 읽히게
  move: { paddingLeft: mix.gutter + TIME_W + spacing.md, paddingRight: mix.gutter, marginTop: -spacing.md + spacing.xxs, marginBottom: -spacing.md + spacing.xxs },
  // 위 줄의 세로 패딩 12가 곧 와이어프레임의 g12 — 줄이 없는 날만 지도와 12 띄움
  addDashed: { marginHorizontal: mix.gutter, paddingVertical: spacing.md - spacing.xxs, borderRadius: corner.control, borderCurve: "continuous", borderWidth: 1, borderStyle: "dashed", borderColor: ui.lineStrong, alignItems: "center" },
  addAlone: { marginTop: spacing.md },
  addLabel: { color: ui.ink, fontWeight: type.t5.fontWeight },
  ideas: { marginTop: rhythm.block, gap: spacing.md },
  add: { marginHorizontal: mix.gutter, marginTop: 4 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 16, paddingHorizontal: mix.gutter },
  gridItem: { width: "47%", flexGrow: 1 },
});
