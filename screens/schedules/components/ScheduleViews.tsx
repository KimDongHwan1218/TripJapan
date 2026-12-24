import React from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Text from "@/components/ui/Text";
import { Button, Chip, FadeUp, IconBtn, kit, ListRow, PlaceAsset, Press, Section, SectionBand, TextLink, Top, type } from "@/components/kit";
import Spinner from "@/components/ui/Spinner";
import { mix, PhotoCard, t } from "@/components/mix";
import { corner, iconSize, medium, rhythm, tabular, ui } from "@/styles/foundation";
import { spacing } from "@/styles/spacing";
import { radius } from "@/styles/radius";
import { CITY_META, getCityLabel, type TripCity } from "@/constants/cities";
import { scheduleItemStates } from "@/domain/scheduleStatus";
import { localDay } from "@/domain/tripPhase";
import type { Schedule, Trip, TripDay } from "@/contexts/TripContext";
import type { RouteInfo } from "@/hooks/useRouteInfo";
import { koreanOnly } from "@/utils/korean";
import ScheduleMap from "./ScheduleMap";
import { useTaviPick } from "@/screens/home/components/sections/shared";
import { photoUrl } from "@/utils/photoUrl";
import { PhotoTile, PhotoTileRow } from "@/components/express";
import { hasJapanese } from "@/utils/korean";

// 일정 Day 화면 — 와이어프레임 v1 「⑤ 일정 Day(L1)」(2026-12-17):
// 로고 줄 → 큰 제목 "도시 날짜범위" → Day 칩 한 줄 → 작은 지도(120) → 시간 열 + 장소명 줄, 줄 사이 이동 구간 → 점선 "+ 장소 추가".
// 예전엔 지도가 화면 전체 + 끌어올리는 시트라 어느 여행·며칠인지가 시트 안 작은 글자에 묻혔고, 다른 탭 첫 화면(로고 + 큰 제목)과도 달랐음.
// "길게 눌러 순서를 바꾸세요" 같은 상시 안내는 두지 않는다 — 순서 바꾸기는 편집 화면(SortableScheduleList)에서 그대로.
const time = (s: Schedule) => (s.time && !s.time.startsWith("00:00") ? s.time.slice(0, 5) : null);
// 당일치기는 "12.17 – 12.17"처럼 같은 날짜가 두 번 나와서(38회차 CI 437) 끝 날짜가 같으면 한 번만 보임
const md = (x: string) => { const d = localDay(x); return `${d.getMonth() + 1}.${d.getDate()}`; };
// Day 머리 한 줄 "1일째 · 12.29 (월)" — 칩엔 날짜만 있어 요일을 알려면 달력을 봐야 했음(사용자 #284 국내 앱처럼 촘촘하게)
const WEEKDAY = ["일", "월", "화", "수", "목", "금", "토"];
const wd = (x: string) => WEEKDAY[localDay(x).getDay()];
// 제목 옆 "3박 4일" — 국내 여행 앱(여기어때·마이리얼트립)은 날짜 범위 옆에 박·일을 같이 써서 길이를 바로 알게 함(사용자 #284 2차).
// 당일치기는 "당일". 날짜만 있을 땐 며칠짜리인지 칩 개수를 세야 했음
const nightsDays = (a: string, b?: string | null) => {
  const n = b ? Math.round((localDay(b).getTime() - localDay(a).getTime()) / 86400000) : 0;
  return n > 0 ? `${n}박 ${n + 1}일` : "당일";
};
// 구글 경로 거리 "1.2 km" → "1.2km" — 국내 앱 숫자 표기(utils/format formatDistance "350m"/"1.2km")와 같은 모양으로 붙여 씀
const tightUnit = (x: string) => x.replace(/(\d)\s+(k?m)\b/g, "$1$2");
// 시간 열 폭 48(와이어프레임 .time). 시간 열은 항상 두고, 시간 없는 줄엔 연회색 '–'(다음 갈 곳이면 빨강 '다음')를 넣어 세로 정렬을 지킴.
// 예전(46회차까지)엔 그날 시간이 하나도 없으면 열을 통째로 뺐는데, Day 칩을 바꿀 때마다 장소명 시작선·이동 구간 들여쓰기가
// 왔다 갔다 하고 '다음' 표시도 이름 아래로 옮겨 다녀서 날마다 모양이 달랐음(47회차). 빈 48 칸 문제는 '–'로 채워 해결.
// 시간 없는 줄은 '–' 대신 지도 핀과 같은 번호 원(2026-12-21 디자인 깎기 — 에뮬레이터에서 '–'만 세로로 서 있어 빈칸처럼 보였고,
// 바로 위 지도엔 1·2 핀이 있는데 목록과 이어 주는 표시가 없었음). 좌표 없는 일정이 섞여도 번호가 어긋나지 않게
// 지도에 numberOf로 '목록 순번'을 넘김(예전엔 지도가 좌표 있는 것만 1부터 세서 목록과 달라질 수 있어 번호를 안 썼음 — 17회차)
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
  categoryLabels: Record<number, string>;
  onEditDay: (tripDayId: number, date: string) => void;
  onPressViewHistory: () => void;
};

export function TripMap(p: TripMapProps) {
  const cur = p.schedulesByDay[p.currentDayIndex];
  const list = cur?.schedules ?? [];
  // 지난 곳 흐리게, 다음 갈 곳 하나만 빨강(domain/scheduleStatus) — 핀이 빠진 대신 시간 글자 색으로
  const states = cur ? scheduleItemStates(cur.day.date, list) : [];
  // 지도 핀 번호 = 목록 순번(시간 없는 줄의 번호 원과 같은 숫자)
  const pinNumber = (sc: Schedule) => list.findIndex((x) => x.id === sc.id) + 1;
  // 가볼 곳 사진 줄: 일정 아래에서 둘러보다 이 날에 담는 흐름(빈 날일수록 중요) — 와이어프레임 밖(첫 화면 아래)이라 그대로 둠
  const { places, openPlace } = useTaviPick(p.activeTrip.city);
  // 사진 있는 곳만(더미 dummy.image 주소는 photoUrl이 거름 — 39회차 회색 칸) — 사진 없는 곳까지 넣으면 큰 회색 칸에 아이콘만 줄지어 나왔음(38회차 CI ci_t3b_schedule_items).
  // 하나도 없으면 아래에서 구역째 숨김(장소 사진은 사용자가 구하는 중)
  const ideas = places.filter((pl) => !!photoUrl(pl.thumbnail_url) && !hasJapanese(pl.name_ko || pl.name)).slice(0, 8);
  // 구간 시간: routeInfo.segments는 좌표 있는 일정(mapSchedules) 사이 — 목록 칸을 지도 순서로 바꿔 찾음
  const seg = (i: number) => {
    const m = p.mapSchedules.findIndex((x) => x.id === list[i]?.id);
    const sg = m >= 0 ? p.routeInfo?.segments?.[m] : undefined;
    // 경로를 못 찾은 구간은 "-"로 들어옴 → "도보 - · -"가 보이지 않게 뺌
    return sg && sg.duration !== "-" && p.mapSchedules[m + 1]?.id === list[i + 1]?.id ? `${sg.duration} · ${sg.distance}` : null;
  };
  const edit = () => cur && p.onEditDay(cur.day.id, cur.day.date);

  return (
    <View style={{ flex: 1, backgroundColor: mix.bg }}>
      {/* 여행기록은 로고 줄 오른쪽 아이콘(와이어프레임 .top .ic). 접근성 이름 "여행기록"은 maestro ci_trip이 찾는 글자 */}
      <Top background={mix.bg} right={<IconBtn icon="time-outline" label="여행기록" onPress={p.onPressViewHistory} />} />
      <ScrollView contentContainerStyle={{ paddingBottom: rhythm.block }} showsVerticalScrollIndicator={false}>
        <View style={s.titleRow}>
          <Text style={[type.t2, s.titleText]} numberOfLines={1}>
            {getCityLabel(p.activeTrip.city)} <Text style={[type.t2, tabular]}>{md(p.activeTrip.start_date)}{p.activeTrip.end_date && md(p.activeTrip.end_date) !== md(p.activeTrip.start_date) ? ` – ${md(p.activeTrip.end_date)}` : ""}</Text>
          </Text>
          <Text style={[type.t6, medium, tabular, s.subText]}>{nightsDays(p.activeTrip.start_date, p.activeTrip.end_date)}</Text>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.chipsWrap} contentContainerStyle={s.chips}>
          {/* 날짜 칩은 날짜(12.29)만 — "1일 12.29"의 일차 표기는 날짜와 같은 말을 두 번 하는 셈(와이어프레임 메모 2026-12-19) */}
          {p.schedulesByDay.map((ds, i) => (
            <Chip key={ds.day.id} label={md(ds.day.date)} a11yLabel={`${i + 1}일째 ${md(ds.day.date)}`} on={i === p.currentDayIndex} onPress={() => p.onSelectDay(i)} />
          ))}
        </ScrollView>
        {/* 작은 지도: 스크롤 안이라 지도를 끌면 목록 스크롤과 다툼 → 손은 막고, 누르면 그날 편집 화면(큰 지도)으로 */}
        <Press onPress={edit} scaleTo={1} outerStyle={s.mapWrap} accessibilityLabel="지도 크게 보기">
          <View pointerEvents="none" style={s.map}>
            <ScheduleMap ref={p.mapRef} schedules={p.mapSchedules} routePoints={p.routeInfo?.polylinePoints} city={p.activeTrip.city} height={MAP_H} fitPadding={FIT} numberOf={pinNumber} />
          </View>
        </Press>
        {/* Day 머리: 날짜·요일·장소 수를 한 줄로(사용자 #284). 지도와 목록 사이, 이 날이 며칠째인지 칩을 다시 안 봐도 됨 */}
        {cur && (
          <View style={s.dayHead}>
            <Text style={[type.t5, tabular]} numberOfLines={1}>{p.currentDayIndex + 1}일째 · {md(cur.day.date)} ({wd(cur.day.date)})</Text>
            {list.length ? <Text style={[type.t7, tabular, s.subText]}>{list.length}곳</Text> : null}
          </View>
        )}
        <View>
          {list.map((item, i) => {
            const st = states[i];
            // 둘째 줄은 "종류"만(와이어프레임 "관광 · 메모 1"). 예전엔 notes에 저장된 주소(영어·우편번호)가 나와 한 줄을 차지했음 — 주소는 상세에서 봄.
            // 메모 개수는 아직 일정에 메모 칸이 없어(notes는 주소 저장용) 붙이지 않음
            const sub = p.categoryLabels[item.id];
            const move = i < list.length - 1 ? seg(i) : null;
            return (
              <React.Fragment key={item.id}>
                {/* 이동 구간은 예전엔 줄과 줄 사이 따로 한 줄(장소 하나에 세 줄)이었음 → 둘째 줄에 종류 칩과 함께 "↓ 도보 15분 · 1.2 km"로 합쳐
                    장소 하나 = 두 줄(사용자 #284 "한 화면에 정보가 적다"). 화살표는 '다음 장소까지'라는 뜻.
                    (그 전엔 구간 줄에 음수 여백(-10)을 줘서 다음 줄이 구간 글자를 덮어 반쯤 잘렸음 — 2026-12-17 에뮬레이터) */}
                <Press onPress={edit} scaleTo={0.99} pressedBg={ui.press} style={s.row}>
                  {time(item) || st === "now" ? (
                    <Text style={[s.time, st === "now" && s.timeNow, st === "done" && s.timeDone]}>{time(item) ?? "다음"}</Text>
                  ) : (
                    <View style={s.numCol}>
                      <View style={[s.num, st === "done" && s.numDone]}>
                        <Text style={[type.t8, tabular, s.numText]}>{i + 1}</Text>
                      </View>
                    </View>
                  )}
                  <View style={s.rowText}>
                    <Text style={[type.t5, st === "done" && s.timeDone]} numberOfLines={2}>{item.activity}</Text>
                    {sub || move ? (
                      <View style={s.meta}>
                        {/* 종류는 연한 면 칩(국내 앱 라벨) — 회색 글자 한 줄일 땐 이동 시간과 구분이 안 됐음 */}
                        {sub ? (
                          <View style={s.kind}>
                            <Text style={[type.t8, s.subText]} numberOfLines={1}>{sub}</Text>
                          </View>
                        ) : null}
                        {move ? (
                          <View style={s.moveWrap}>
                            <Ionicons name="arrow-down" size={iconSize.s} color={ui.sub} />
                            <Text style={[type.t7, tabular, s.subText]} numberOfLines={1}>도보 {tightUnit(move)}</Text>
                          </View>
                        ) : null}
                      </View>
                    ) : null}
                  </View>
                </Press>
              </React.Fragment>
            );
          })}
        </View>
        {/* 빈 날: 점선 버튼만 있으면 고장 난 화면처럼 보여서 한 줄 안내를 먼저(국내 앱 빈 목록은 "아직 ~이 없어요" + 버튼) */}
        {cur && !list.length ? <Text style={[type.t7, s.subText, s.emptyDay]}>아직 이 날 일정이 없어요</Text> : null}
        {cur && (
          <Press onPress={edit} style={[s.addDashed, !list.length && s.addAlone]}>
            <Text style={[type.t6, s.addLabel]}>+ 장소 추가</Text>
          </Press>
        )}
        {/* 내 일정 ↔ 추천은 성격이 다른 묶음 → 빈 여백 24 대신 8 회색 띠(Section chapter, 배민·여기어때식 구역 끊기).
            여백만 있을 땐 사진 줄이 '+ 장소 추가'에 딸린 내 일정처럼 보였음 */}
        {ideas.length ? (
          <Section space="chapter" title={`${getCityLabel(p.activeTrip.city)}에서 가볼 곳`}>
            <PhotoTileRow>
              {ideas.map((pl) => (
                <PhotoTile key={pl.id} uri={pl.thumbnail_url} category={pl.category} title={pl.name_ko || pl.name} onPress={() => openPlace(pl)} />
              ))}
            </PhotoTileRow>
          </Section>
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
      <ScrollView contentContainerStyle={{ paddingBottom: rhythm.block }} showsVerticalScrollIndicator={false}>
        {/* 다녀온 곳이 0곳이면 제목만 남지 않게 통째로 숨김. 돌아올 때마다 다시 받으므로 목록이 있으면 로딩 표시 없이 그대로 둠(#99) */}
        {recentlyEndedTrip && (visitedPlaces.length > 0 || visitedPlacesLoading || visitedPlacesError) && (
          <FadeUp index={0}>
            <Text style={[type.t4, { paddingHorizontal: kit.gutter }]}>{getCityLabel(recentlyEndedTrip.city)} 여행은 어떠셨나요?</Text>
            {visitedPlaces.length > 0 && (
              <Text style={[t.sub, { paddingHorizontal: kit.gutter, paddingTop: spacing.xs }]}>리뷰 {reviewed}/{visitedPlaces.length}곳</Text>
            )}
            {visitedPlacesLoading && visitedPlaces.length === 0 ? (
              <Spinner size="small" style={{ paddingVertical: spacing.lg }} />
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
            {/* 지난 여행 정리 ↔ 새 여행 고르기는 성격이 다른 묶음 → 빈 여백 24 대신 8 회색 띠(사용자 #284 2차) */}
            <SectionBand />
          </FadeUp>
        )}
        <FadeUp index={1}>
          <Text style={[type.t2, { paddingHorizontal: kit.gutter, paddingBottom: spacing.md }]}>{recentlyEndedTrip ? "다음엔 어디로\n떠날까요?" : "어디로\n떠날까요?"}</Text>
        </FadeUp>
        {/* 도시 사진 3열(2열 → 3열, 사용자 #284): 2열 큰 정사각일 땐 6개 중 4개만 보이고 "다른 도시"·"여행기록"이 첫 화면 밖이었음.
            국내 앱 첫 화면처럼 작은 덩어리를 여러 개 — 6개 + 다른 도시까지 한 화면에 */}
        <FadeUp index={2} style={s.grid}>
          {CITIES.map((c) => (
            <PhotoCard key={c} style={s.gridItem} image={CITY_META[c].image} title={CITY_META[c].label.ko} onPress={() => onPressCity(c)} />
          ))}
        </FadeUp>
        <FadeUp index={3} style={{ paddingTop: spacing.sm }}>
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
  // 제목 줄: "도쿄 12.29 – 1.2" + 오른쪽 옆 회색 "3박 4일"(글자 아래선 맞춤)
  titleRow: { flexDirection: "row", alignItems: "baseline", gap: spacing.sm, paddingHorizontal: mix.gutter },
  titleText: { flexShrink: 1 },
  // 와이어프레임 .g12: 제목·칩·지도·목록·버튼 사이 12
  chipsWrap: { flexGrow: 0, marginTop: spacing.md },
  chips: { gap: spacing.sm, paddingHorizontal: mix.gutter },
  mapWrap: { marginTop: spacing.md, marginHorizontal: mix.gutter },
  map: { height: MAP_H, borderRadius: corner.card, borderCurve: "continuous", overflow: "hidden", backgroundColor: ui.tint },
  // Day 머리 한 줄: 왼쪽 "1일째 · 12.29 (월)", 오른쪽 장소 수
  dayHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: mix.gutter, paddingTop: spacing.md, paddingBottom: spacing.xs },
  // 줄: 시간 열(48, 숫자 폭 고정) + 12 + 장소명. 구분선 없이(와이어프레임 border:0).
  // 세로 여백 12 → 8(사용자 #284): 국내 앱 목록처럼 첫 화면에 장소가 더 보이게(이동 구간 줄도 둘째 줄로 합침)
  // 위쪽 맞춤: 가운데 맞춤이면 이름 + 종류 두 줄일 때 시간이 두 줄 사이에 떠서 이름 줄과 어긋나 보였음
  row: { flexDirection: "row", alignItems: "flex-start", gap: spacing.md, paddingVertical: spacing.sm, paddingHorizontal: mix.gutter },
  rowText: { flex: 1, minWidth: 0 },
  // 둘째 줄: [종류 칩] ↓ 도보 15분 · 1.2 km
  meta: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginTop: spacing.xxs },
  // 종류 칩: 높이 20(글자 16 + 위아래 2), 좌우 6, 반경 4 — korean-app-feel.md 배지 규격(weak·neutral)
  kind: { backgroundColor: ui.tint, borderRadius: radius.xs, paddingHorizontal: spacing.xs + spacing.xxs, paddingVertical: spacing.xxs },
  moveWrap: { flexDirection: "row", alignItems: "center", gap: spacing.xxs, flexShrink: 1 },
  subText: { color: ui.sub },
  // 와이어프레임 시간 열: 14 · 500 · 고정폭 숫자
  // 줄 높이는 장소명(t5)과 같게 — 위쪽 맞춤에서 시간 글자가 이름 첫 줄과 같은 선에 앉도록
  time: { ...type.t6, ...tabular, ...medium, lineHeight: type.t5.lineHeight, width: TIME_W, color: ui.ink },
  timeNow: { color: ui.red },
  timeDone: { color: ui.sub },
  // 번호 원 — 시간 열(48) 안 왼쪽에 지도 핀과 같은 먹색 원, 장소명 첫 줄 높이에 맞춤
  numCol: { width: TIME_W, height: type.t5.lineHeight, justifyContent: "center" },
  num: { width: iconSize.m, height: iconSize.m, borderRadius: radius.full, backgroundColor: ui.ink, alignItems: "center", justifyContent: "center" },
  numDone: { backgroundColor: ui.sub },
  numText: { color: ui.page, lineHeight: 14 },
  // 줄이 없는 날만 Day 머리와 띄움(줄이 있으면 마지막 줄의 아래 여백이 간격)
  addDashed: { marginHorizontal: mix.gutter, paddingVertical: spacing.md - spacing.xxs, borderRadius: corner.control, borderCurve: "continuous", borderWidth: 1, borderStyle: "dashed", borderColor: ui.lineStrong, alignItems: "center" },
  addAlone: { marginTop: spacing.sm },
  emptyDay: { paddingHorizontal: mix.gutter, paddingTop: spacing.sm },
  addLabel: { color: ui.ink, fontWeight: type.t5.fontWeight },
  add: { marginHorizontal: mix.gutter, marginTop: spacing.xs },
  grid: { flexDirection: "row", flexWrap: "wrap", columnGap: spacing.sm, rowGap: spacing.md, paddingHorizontal: mix.gutter },
  gridItem: { width: "30%", flexGrow: 1 },
});
