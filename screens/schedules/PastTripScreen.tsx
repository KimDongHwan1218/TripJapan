import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BottomCTA, Button, kit, Press, SubTop, type } from "@/components/kit";
import { View, ScrollView, StyleSheet } from "react-native";
import Text from "@/components/ui/Text";
import { useRoute, useNavigation, useFocusEffect } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { colors, spacing, radius } from "@/styles";
import { rhythm, tabular } from "@/styles/foundation";
import { formatCount } from "@/utils/format";
import { getCityLabel } from "@/constants/cities";
import { ENV } from "@/config/env";
import { useAuth } from "@/contexts/AuthContext";
import { getScheduleSubtitle, groupSchedulesByDay, type DaySchedule } from "@/domain/schedule";
import { localDay } from "@/domain/tripPhase";
import type { Trip, Schedule } from "@/contexts/TripContext";
import Spinner from "@/components/ui/Spinner";
import EmptyState from "@/components/ui/EmptyState";
import ScheduleMap from "./components/ScheduleMap";
import AddTripModal from "./components/AddTripModal";
import type { TripCity } from "@/constants/cities";

type RouteParams = { tripId: number; city: string; start_date: string; end_date: string };

// 지난 여행 보기 — 정보 구조(2026-12-03, docs/research/ia-audit.md 지난 여행 보기).
// 예전: 자체 헤더에 ISO 날짜("2026-11-14 · 3박4일"), Day별 글자 목록뿐, 정렬이 서버 순서(메인 일정과 다를 수 있음).
// 다녀온 여행에서 하고 싶은 건 ① 어디 갔었나 ② 내가 다녀온 곳 리뷰 → 요약 머리(기간·장소 수) + 장소마다 '리뷰 쓰기'.
// 16회차: 요약 머리 아래 지도(일정 메인과 같은 ScheduleMap) — '전체'는 모든 장소, 일차를 고르면 그날 순서 번호가 목록과 같음.
// 2026-12-24(사용자 #284 국내 앱다움, list-dense): 손 숫자 글자(14·12·700)를 단계 토큰으로, 장소 줄 위아래 16→12로 촘촘히,
// 일차 머리 오른쪽에 "N곳", 날짜는 "11.14 (금)"(예전 toLocaleDateString은 "11. 14. (금)"), 일차 사이는 8 회색 띠(rhythm.band).
// 맨 아래 고정 "이 일정으로 새 여행"(장소가 있을 때) — 같은 도시·일수로 가는 날만 고르면 일정이 그대로 복사됨(서버 /trips/:id/copy).
export default function PastTripScreen() {
  const navigation = useNavigation<any>();
  const { tripId, city, start_date, end_date } = useRoute<any>().params as RouteParams;
  const { accessToken } = useAuth();

  const [trip, setTrip] = useState<Trip | null>(null);
  const [schedulesByDay, setSchedulesByDay] = useState<DaySchedule[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  // 시작 때 저장된 토큰이 만료됐으면 첫 요청(401)이 백그라운드 갱신 뒤 새 토큰 요청보다 늦게 돌아와
  // 받아 온 일정을 '불러오지 못했어요'로 덮고, 새 요청이 끝나기 전에 로딩도 꺼 버렸음 → 마지막 요청만 반영
  const reqId = useRef(0);
  const loadTrip = useCallback(async () => {
    const my = ++reqId.current;
    setLoading(true);
    setError(false);
    try {
      // 이 엔드포인트는 requireAuth가 걸려있는데 헤더 없이 호출하고 있어서
      // 항상 401로 실패하던 버그였음 — 다른 화면들처럼 Authorization을 붙임
      const res = await fetch(`${ENV.API_BASE_URL}/trips/${tripId}/full`, {
        headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : undefined,
      });
      if (!res.ok) throw new Error(`지난 여행 조회 실패: ${res.status}`);
      const data = await res.json();
      if (my !== reqId.current) return;
      setTrip(data.trip);
      setSchedulesByDay(groupSchedulesByDay(data.trip_days ?? [], data.schedules ?? []));
    } catch (e) {
      if (my !== reqId.current) return;
      console.error("PastTripScreen 로딩 실패", e);
      setError(true);
    } finally {
      if (my === reqId.current) setLoading(false);
    }
  }, [tripId, accessToken]);

  useEffect(() => {
    loadTrip();
  }, [loadTrip]);

  // 이미 리뷰를 쓴 장소 — 예전엔 모든 장소에 '리뷰 쓰기'가 보여 이미 쓴 곳을 누르면 서버 409
  // "이미 이 장소에 리뷰를 작성하셨습니다"만 떴음(2026-12-20 버그 찾기). 서버 /visited-places의 reviewed를 씀.
  // 리뷰를 쓰고 돌아오면 바로 '작성 완료'가 되게 화면에 올 때마다 다시 받음. 실패하면 예전처럼 버튼만 보임
  const [reviewedIds, setReviewedIds] = useState<Set<number>>(new Set());
  const reviewedReq = useRef(0);
  const loadReviewed = useCallback(() => {
    const my = ++reviewedReq.current;
    if (!accessToken) return;
    fetch(`${ENV.API_BASE_URL}/trips/${tripId}/visited-places`, { headers: { Authorization: `Bearer ${accessToken}` } })
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        if (my !== reviewedReq.current || !Array.isArray(data)) return;
        setReviewedIds(new Set(data.filter((p: { reviewed?: boolean }) => p.reviewed).map((p: { id: number }) => Number(p.id))));
      })
      .catch(() => {});
  }, [tripId, accessToken]);
  useFocusEffect(loadReviewed);

  const nights = (() => {
    try {
      const diff = Math.round(
        (localDay(end_date).getTime() - localDay(start_date).getTime()) / (1000 * 60 * 60 * 24)
      );
      return diff > 0 ? `${diff}박 ${diff + 1}일` : "당일치기";
    } catch { return ""; }
  })();

  // 지도: null = 여행 전체, 숫자 = 그 일차(목록 번호와 같은 순서)
  const [mapDay, setMapDay] = useState<number | null>(null);
  const mapSchedules = useMemo(
    () => (mapDay === null ? schedulesByDay.flatMap((d) => d.schedules) : schedulesByDay[mapDay]?.schedules ?? []),
    [schedulesByDay, mapDay]
  );
  // 일차 지도의 핀 번호 = 그날 목록 번호(좌표 없는 일정도 세는 목록과 같게)
  const dayNumber = useMemo(() => {
    if (mapDay === null) return undefined;
    const order = new Map((schedulesByDay[mapDay]?.schedules ?? []).map((x, i) => [x.id, i + 1]));
    return (x: Schedule, idx: number) => order.get(x.id) ?? idx + 1;
  }, [schedulesByDay, mapDay]);
  const hasCoords = schedulesByDay.some((d) => d.schedules.some((x) => x.latitude !== null && x.longitude !== null));

  const [copying, setCopying] = useState(false);
  const placeCount = schedulesByDay.reduce((n, d) => n + d.schedules.length, 0);
  const writeReview = (s: Schedule) => {
    const id = Number(s.place_id);
    if (!s.place_id || !Number.isFinite(id)) return;
    navigation.navigate("ReviewWrite", { placeId: id, placeName: s.place_name || s.activity });
  };

  return (
    <View style={styles.container}>
      <SubTop onBack={() => navigation.goBack()} background={colors.surface} />
      <View style={styles.head}>
        <Text style={type.t3}>{getCityLabel(city)} 여행</Text>
        <Text style={[type.t6, tabular, styles.headSub]}>
          {dotDate(start_date, true)} – {dotDate(end_date, false)} · {nights}
          {!loading && !error ? ` · 장소 ${formatCount(placeCount)}곳` : ""}
        </Text>
      </View>

      {loading ? (
        <View style={styles.center}>
          <Spinner onRetry={loadTrip} />
        </View>
      ) : error ? (
        <EmptyState
          icon="alert-circle-outline"
          title="여행 정보를 불러오지 못했어요"
          description="네트워크 상태를 확인하고 다시 시도해주세요."
          actionLabel="다시 시도"
          onAction={loadTrip}
        />
      ) : (
        <ScrollView showsVerticalScrollIndicator={false}>
          {hasCoords && (
            <View style={styles.mapWrap}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pills}>
                {[null, ...schedulesByDay.map((_, i) => i)].map((d) => {
                  const on = mapDay === d;
                  return (
                    <Press key={String(d)} onPress={() => setMapDay(d)} style={[styles.pill, on && styles.pillOn]} scaleTo={0.95}>
                      <Text style={[type.t7, styles.pillText, on && styles.pillTextOn]}>{d === null ? "전체" : `${d + 1}일차`}</Text>
                    </Press>
                  );
                })}
              </ScrollView>
              <ScheduleMap schedules={mapSchedules} city={city} height={200} numberOf={dayNumber} />
            </View>
          )}
          {schedulesByDay.map((ds, idx) => (
            <View key={ds.day.id} style={styles.daySection}>
              <View style={styles.dayHead}>
                <Text style={[styles.dayTitle, tabular]}>
                  {idx + 1}일차 · {formatDate(ds.day.date)}
                </Text>
                {ds.schedules.length > 0 ? <Text style={[type.t7, tabular]}>{formatCount(ds.schedules.length)}곳</Text> : null}
              </View>
              {ds.schedules.length === 0 ? (
                <Text style={styles.empty}>이날은 일정이 없어요</Text>
              ) : (
                ds.schedules.map((s, i) => (
                  <View key={s.id} style={styles.item}>
                    <View style={styles.numBadge}>
                      <Text style={[styles.numText, tabular]}>{i + 1}</Text>
                    </View>
                    <View style={styles.info}>
                      <Text style={styles.activity} numberOfLines={2}>{s.activity}</Text>
                      {getScheduleSubtitle(s) ? <Text style={styles.place} numberOfLines={1}>{getScheduleSubtitle(s)}</Text> : null}
                    </View>
                    {s.place_id && reviewedIds.has(Number(s.place_id)) ? (
                      <Text style={[type.t8, styles.reviewed]}>작성 완료</Text>
                    ) : s.place_id && Number.isFinite(Number(s.place_id)) ? (
                      <Press onPress={() => writeReview(s)} style={styles.reviewBtn} scaleTo={0.95} accessibilityLabel={`${s.activity} 리뷰 쓰기`}>
                        <Text style={[type.t8, { color: kit.text1 }]}>리뷰 쓰기</Text>
                      </Press>
                    ) : null}
                  </View>
                ))
              )}
            </View>
          ))}
          <View style={styles.bottomGap} />
        </ScrollView>
      )}
      {/* 이 화면은 탭바가 보여서 safe(아래 여백)를 안 씀 — 탭바 위에 바로 */}
      {!loading && !error && placeCount > 0 && (
        <BottomCTA background={colors.surface}>
          <View style={{ flex: 1 }}>
            <Button label="이 일정으로 새 여행" onPress={() => setCopying(true)} />
          </View>
        </BottomCTA>
      )}
      <AddTripModal
        visible={copying}
        onClose={() => setCopying(false)}
        copyFrom={{ id: tripId, city: (trip?.city ?? city) as TripCity, start_date, end_date, placeCount }}
      />
    </View>
  );
}

// "2026.11.14" / 끝 날짜는 "11.17"(같은 해면 연도 생략)
function dotDate(v: string, withYear: boolean) {
  const d = localDay(v);
  if (Number.isNaN(d.getTime())) return v;
  return `${withYear ? `${d.getFullYear()}.` : ""}${d.getMonth() + 1}.${d.getDate()}`;
}

// "11.14 (금)" — 머리 줄 날짜(dotDate)와 같은 점 표기. toLocaleDateString("ko-KR")은 "11. 14. (금)"으로 점·공백이 섞였음
const WEEKDAY = ["일", "월", "화", "수", "목", "금", "토"];
function formatDate(dateStr: string) {
  const d = localDay(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return `${d.getMonth() + 1}.${d.getDate()} (${WEEKDAY[d.getDay()]})`;
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  head: { paddingHorizontal: kit.gutter, paddingTop: spacing.sm, paddingBottom: spacing.gutter, backgroundColor: colors.surface },
  headSub: { marginTop: spacing.xs },
  mapWrap: { backgroundColor: colors.surface, paddingBottom: spacing.md },
  pills: { gap: spacing.sm, paddingHorizontal: kit.gutter, paddingBottom: spacing.md },
  pill: { height: 32, paddingHorizontal: 14, borderRadius: radius.full, backgroundColor: kit.weak, justifyContent: "center" },
  pillOn: { backgroundColor: colors.textPrimary },
  pillText: { fontWeight: type.t5.fontWeight, color: kit.text1 },
  pillTextOn: { color: colors.textWhite },
  reviewed: { color: kit.text3, alignSelf: "center" },
  reviewBtn: { height: 32, paddingHorizontal: spacing.md, borderRadius: radius.sm, backgroundColor: kit.weak, justifyContent: "center", alignSelf: "center" },

  // 일차 사이 = 8 회색 띠(배민·여기어때식 구역 끊기, korean-app-feel.md '섹션 간격'). 좌우는 머리 줄과 같은 화면 여백(예전 12라 머리와 어긋났음)
  daySection: {
    backgroundColor: colors.surface,
    marginTop: rhythm.band,
    paddingHorizontal: kit.gutter,
    paddingBottom: spacing.xs,
  },
  dayHead: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingVertical: spacing.md,
    borderBottomWidth: 1, borderBottomColor: colors.borderSubtle,
  },
  // 14·700 — 단계 t6 크기에 t1 굵기(숫자를 직접 쓰지 않게)
  dayTitle: { ...type.t6, fontWeight: type.t1.fontWeight, color: kit.text1 },
  empty: { ...type.t7, paddingVertical: spacing.gutter, textAlign: "center" },
  item: {
    flexDirection: "row", alignItems: "flex-start",
    gap: spacing.md, paddingVertical: spacing.md,
    borderBottomWidth: 1, borderBottomColor: colors.borderSubtle,
  },
  numBadge: {
    width: 26, height: 26, borderRadius: radius.md, borderCurve: "continuous",
    backgroundColor: colors.primary, alignItems: "center", justifyContent: "center",
    marginTop: 1,
  },
  numText: { ...type.t6, fontWeight: type.t1.fontWeight, color: colors.textWhite },
  info: { flex: 1, minWidth: 0 },
  activity: { ...type.t6, fontWeight: type.t5.fontWeight, color: kit.text1 },
  place: { ...type.t7, marginTop: spacing.xxs },
  bottomGap: { height: spacing.xxl },
});
