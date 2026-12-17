import React, { useState } from "react";
import { Alert, ScrollView, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import Text from "@/components/ui/Text";
import Spinner from "@/components/ui/Spinner";
import EmptyState from "@/components/ui/EmptyState";
import { BottomCTA, Button, CTA_HEIGHT, kit, Asset, ListRow, Press, SubTop, type } from "@/components/kit";
import { mix, PhotoCard } from "@/components/mix";
import { CITY_META } from "@/constants/cities";
import { useTrip, type Trip } from "@/contexts/TripContext";
import { getTripPhase } from "@/domain/tripPhase";
import { corner, iconSize, ui } from "@/styles/foundation";
import AddTripModal from "./components/AddTripModal";

// 여행기록 — 정보 구조(2026-12-03, docs/research/ia-audit.md 여행기록).
// 예전: 서버 순서 그대로, 예정 여행을 눌러도 읽기 전용 지난 여행 화면으로 감(편집 대상인데 막힘), 카드마다 사진 위 휴지통이
// 가장 눈에 띄는 동작, 다녀온 여행도 큰 사진 카드라 3~4개만 보임, 날짜에 연도 없음.
// 지금: 앞으로 갈 여행(가까운 순, 사진 카드, 누르면 그 여행으로 바꿔 일정 화면) → 다녀온 여행(최근 순, 작은 줄, 누르면 지난 여행 보기).
// 지우기는 ⋯ 안으로.
function dateRange(trip: Trip) {
  const thisYear = new Date().getFullYear();
  const f = (v: string, withYear: boolean) => {
    const d = new Date(v);
    return `${withYear ? `${d.getFullYear()}.` : ""}${d.getMonth() + 1}.${d.getDate()}`;
  };
  const y = new Date(trip.start_date).getFullYear() !== thisYear;
  const diff = Math.round((new Date(trip.end_date).getTime() - new Date(trip.start_date).getTime()) / 86400000);
  return `${f(trip.start_date, y)} - ${f(trip.end_date, false)} · ${diff > 0 ? `${diff}박${diff + 1}일` : "당일치기"}`;
}

export default function TripHistoryScreen() {
  const navigation = useNavigation<any>();
  const [creating, setCreating] = useState(false);
  const { trips, tripsState, deleteTrip, loadTrips, setActiveTripById } = useTrip();

  const open = (trip: Trip) =>
    navigation.navigate("PastTripScreen", { tripId: trip.id, city: trip.city, start_date: trip.start_date, end_date: trip.end_date });
  // 예정·진행 중 여행은 고칠 대상 → 그 여행으로 바꾸고 일정 화면으로
  const openUpcoming = (trip: Trip) => {
    setActiveTripById(trip.id).catch(() => {});
    navigation.navigate("SchedulingScreen");
  };

  const confirmDelete = (trip: Trip) =>
    Alert.alert("여행을 지울까요?", `${CITY_META[trip.city]?.label.ko ?? trip.city} 여행의 일정도 함께 지워져요.`, [
      { text: "닫기", style: "cancel" },
      {
        text: "지우기",
        style: "destructive",
        onPress: () => {
          deleteTrip(trip.id).catch(() => Alert.alert("지우지 못했어요", "잠시 후 다시 해주세요."));
        },
      },
    ]);

  const byStart = (a: Trip, b: Trip) => Date.parse(a.start_date) - Date.parse(b.start_date);
  const upcoming = trips.filter((x) => getTripPhase(x).status !== "POST").sort(byStart);
  // 지금 여행 중인 것도 위 묶음에 들어가는데 제목이 '앞으로 갈 여행'뿐이었음(39회차 CI ci_t5_history — 오사카 여행 중 1일차)
  const ongoingN = upcoming.filter((x) => getTripPhase(x).status === "ONGOING").length;
  const upcomingLabel = ongoingN === 0 ? "앞으로 갈 여행" : ongoingN === upcoming.length ? "여행 중" : "여행 중 · 앞으로 갈 여행";
  const past = trips.filter((x) => getTripPhase(x).status === "POST").sort((a, b) => Date.parse(b.end_date) - Date.parse(a.end_date));

  const badge = (trip: Trip) => {
    const ph = getTripPhase(trip);
    if (ph.status === "ONGOING") return ` · 여행 중 ${ph.dayNumber}일차`;
    const d = Math.round((new Date(trip.start_date).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 86400000);
    return ` · D-${d}`;
  };

  // 이름 "여행 지우기"는 CI(maestro ci_trip)가 찾는 글자 — 바꾸면 흐름도 같이
  const moreBtn = (trip: Trip, onPhoto: boolean) => (
    <Press onPress={() => confirmDelete(trip)} style={onPhoto ? s.more : s.moreRow} scaleTo={0.9} accessibilityLabel="여행 지우기">
      <Ionicons name="ellipsis-horizontal" size={iconSize.s} color={onPhoto ? ui.ink : kit.text3} />
    </Press>
  );

  const card = (trip: Trip) => (
    <PhotoCard
      key={trip.id}
      ratio={2.2}
      image={CITY_META[trip.city]?.image}
      title={`${CITY_META[trip.city]?.label.ko ?? trip.city}${badge(trip)}`}
      sub={dateRange(trip)}
      onPress={() => openUpcoming(trip)}
      overlay={moreBtn(trip, true)}
    />
  );

  const row = (trip: Trip) => (
    <ListRow
      key={trip.id}
      left={<Asset image={CITY_META[trip.city]?.image} icon="airplane" size={48} />}
      title={CITY_META[trip.city]?.label.ko ?? trip.city}
      sub={dateRange(trip)}
      right={moreBtn(trip, false)}
      onPress={() => open(trip)}
    />
  );

  return (
    <View style={{ flex: 1, backgroundColor: mix.bg }}>
      <SubTop onBack={() => navigation.goBack()} title="여행기록" background={mix.bg} />
      {tripsState.status === "loading" && trips.length === 0 ? (
        <View style={s.center}>
          <Spinner onRetry={loadTrips} />
        </View>
      ) : tripsState.status === "error" && trips.length === 0 ? (
        // 목록을 못 받았을 때도 "아직 여행이 없어요"가 떠서 여행이 지워진 줄 알게 했음(2026-12-02 오토파일럿 리뷰) → 실패와 0건을 나눔
        <View style={s.center}>
          <EmptyState
            icon="cloud-offline-outline"
            title="여행을 불러오지 못했어요"
            description="잠시 후 다시 해주세요"
            actionLabel="다시 시도"
            onAction={() => loadTrips()}
          />
        </View>
      ) : trips.length === 0 ? (
        <View style={s.center}>
          <EmptyState icon="airplane-outline" title="아직 여행이 없어요" description="첫 여행을 만들어보세요" />
        </View>
      ) : (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: CTA_HEIGHT + 24 }}>
          {upcoming.length > 0 && (
            <View style={s.section}>
              <Text style={s.label}>{upcomingLabel}</Text>
              {upcoming.map(card)}
            </View>
          )}
          {past.length > 0 && (
            <View style={s.pastSection}>
              <Text style={[s.label, { paddingHorizontal: kit.gutter }]}>다녀온 여행 {past.length}</Text>
              {past.map(row)}
            </View>
          )}
        </ScrollView>
      )}
      <BottomCTA background={mix.bg}>
        <View style={{ flex: 1 }}>
          <Button label="새 여행 만들기" onPress={() => setCreating(true)} />
        </View>
      </BottomCTA>
      <AddTripModal visible={creating} onClose={() => setCreating(false)} />
    </View>
  );
}

const s = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  section: { paddingHorizontal: kit.gutter, paddingTop: 12, paddingBottom: 12, gap: 20 },
  pastSection: { paddingTop: 12, paddingBottom: 12, gap: 4 },
  label: { ...type.t7, fontWeight: "600" },
  moreRow: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  more: { width: 36, height: 36, margin: 4, borderRadius: corner.full, backgroundColor: ui.page, alignItems: "center", justifyContent: "center" },
});
