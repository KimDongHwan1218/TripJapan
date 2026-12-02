import React, { useCallback, useEffect, useState } from "react";
import { SubTop } from "@/components/kit";
import { View, ScrollView, StyleSheet } from "react-native";
import Text from "@/components/ui/Text";
import { useRoute, useNavigation } from "@react-navigation/native";
import { colors, spacing, radius } from "@/styles";
import { getCityLabel } from "@/constants/cities";
import { ENV } from "@/config/env";
import { useAuth } from "@/contexts/AuthContext";
import { getScheduleSubtitle, groupSchedulesByDay, type DaySchedule } from "@/domain/schedule";
import Spinner from "@/components/ui/Spinner";
import EmptyState from "@/components/ui/EmptyState";

type RouteParams = { tripId: number; city: string; start_date: string; end_date: string };

export default function PastTripScreen() {
  const navigation = useNavigation<any>();
  const { tripId, city, start_date, end_date } = useRoute<any>().params as RouteParams;
  const { accessToken } = useAuth();

  const [schedulesByDay, setSchedulesByDay] = useState<DaySchedule[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const loadTrip = useCallback(async () => {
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
      // 하루 안 순서는 domain 정렬 하나로(끌어서 정한 순서) — 예전엔 여기서만 따로 묶고 정렬을 안 해서
      // 서버 응답 순서에 기대고 있었음(2026-12-02 오토파일럿)
      setSchedulesByDay(groupSchedulesByDay(data.trip_days ?? [], data.schedules ?? []));
    } catch (e) {
      console.error("PastTripScreen 로딩 실패", e);
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [tripId, accessToken]);

  useEffect(() => {
    loadTrip();
  }, [loadTrip]);

  const nights = (() => {
    try {
      const diff = Math.round(
        (new Date(end_date).getTime() - new Date(start_date).getTime()) / (1000 * 60 * 60 * 24)
      );
      return diff > 0 ? `${diff}박${diff + 1}일` : "당일치기";
    } catch { return ""; }
  })();

  return (
    <View style={styles.container}>
      {/* 옛 헤더(흰 바탕 + 밑줄 + 작은 두 줄)였던 것을 다른 화면과 같은 SubTop으로 — 날짜는 본문 첫 줄 */}
      <SubTop onBack={() => navigation.goBack()} title={`${getCityLabel(city)} 여행`} background={colors.background} />
      <Text style={styles.headerDate}>{start_date} · {nights}</Text>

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
          {schedulesByDay.map((ds, idx) => (
            <View key={ds.day.id} style={styles.daySection}>
              <Text style={styles.dayTitle}>
                Day {idx + 1} | {formatDate(ds.day.date)}
              </Text>
              {ds.schedules.length === 0 ? (
                <Text style={styles.empty}>일정이 없어요</Text>
              ) : (
                ds.schedules.map((s, i) => (
                  <View key={s.id} style={styles.item}>
                    <View style={styles.numBadge}>
                      <Text style={styles.numText}>{i + 1}</Text>
                    </View>
                    <View style={styles.info}>
                      <Text style={styles.activity}>{s.activity}</Text>
                      {getScheduleSubtitle(s) ? <Text style={styles.place}>{getScheduleSubtitle(s)}</Text> : null}
                    </View>
                  </View>
                ))
              )}
            </View>
          ))}
          <View style={{ height: 32 }} />
        </ScrollView>
      )}
    </View>
  );
}

function formatDate(dateStr: string) {
  try {
    return new Date(dateStr).toLocaleDateString("ko-KR", { month: "numeric", day: "numeric", weekday: "short" });
  } catch { return dateStr; }
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  headerDate: { fontSize: 12, color: colors.textTertiary, paddingHorizontal: spacing.md, paddingBottom: 8 },

  daySection: {
    backgroundColor: colors.surface,
    marginTop: 8,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.sm,
  },
  dayTitle: {
    fontSize: 14, fontWeight: "700", color: colors.textPrimary,
    paddingVertical: 16,
    borderBottomWidth: 1, borderBottomColor: colors.borderSubtle,
  },
  empty: { fontSize: 12, color: colors.textTertiary, paddingVertical: 20, textAlign: "center" },
  item: {
    flexDirection: "row", alignItems: "flex-start",
    gap: 12, paddingVertical: 16,
    borderBottomWidth: 1, borderBottomColor: colors.borderSubtle,
  },
  numBadge: {
    width: 26, height: 26, borderRadius: radius.md, borderCurve: "continuous",
    backgroundColor: colors.primary, alignItems: "center", justifyContent: "center",
    marginTop: 1,
  },
  numText: { fontSize: 14, fontWeight: "700", color: colors.textWhite },
  info: { flex: 1 },
  activity: { fontSize: 14, fontWeight: "600", color: colors.textPrimary },
  place: { fontSize: 12, color: colors.textTertiary, marginTop: 2 },
});
