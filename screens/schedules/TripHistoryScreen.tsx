import React, { useState } from "react";
import { Alert, ScrollView, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import Text from "@/components/ui/Text";
import Spinner from "@/components/ui/Spinner";
import EmptyState from "@/components/ui/EmptyState";
import { BottomCTA, Button, CTA_HEIGHT, kit, Press, SubTop, type } from "@/components/kit";
import { mix, PhotoCard } from "@/components/mix";
import { CITY_META } from "@/constants/cities";
import { useTrip, type Trip } from "@/contexts/TripContext";
import { getTripPhase } from "@/domain/tripPhase";
import { corner, iconSize, ui } from "@/styles/foundation";
import AddTripModal from "./components/AddTripModal";

// 여행기록 — 도시 사진이 주인공인 카드, 앞으로 갈 여행과 다녀온 여행을 나눔
function dateRange(trip: Trip) {
  const f = (v: string) => {
    const d = new Date(v);
    return `${d.getMonth() + 1}.${d.getDate()}`;
  };
  const diff = Math.round((new Date(trip.end_date).getTime() - new Date(trip.start_date).getTime()) / 86400000);
  return `${f(trip.start_date)} - ${f(trip.end_date)} · ${diff > 0 ? `${diff}박${diff + 1}일` : "당일치기"}`;
}

export default function TripHistoryScreen() {
  const navigation = useNavigation<any>();
  const [creating, setCreating] = useState(false);
  const { trips, tripsState, activeTrip, deleteTrip, loadTrips } = useTrip();

  const open = (trip: Trip) =>
    navigation.navigate("PastTripScreen", { tripId: trip.id, city: trip.city, start_date: trip.start_date, end_date: trip.end_date });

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

  const upcoming = trips.filter((x) => getTripPhase(x).status !== "POST");
  const past = trips.filter((x) => getTripPhase(x).status === "POST");

  const card = (trip: Trip) => (
    <PhotoCard
      key={trip.id}
      ratio={2.2}
      image={CITY_META[trip.city]?.image}
      title={`${CITY_META[trip.city]?.label.ko ?? trip.city}${activeTrip?.id === trip.id ? " · 진행 중" : ""}`}
      sub={dateRange(trip)}
      onPress={() => open(trip)}
      overlay={
        <Press onPress={() => confirmDelete(trip)} style={s.more} scaleTo={0.9} accessibilityLabel="여행 지우기">
          <Ionicons name="trash-outline" size={iconSize.s} color={ui.ink} />
        </Press>
      }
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
              <Text style={s.label}>앞으로 갈 여행</Text>
              {upcoming.map(card)}
            </View>
          )}
          {past.length > 0 && (
            <View style={s.section}>
              <Text style={s.label}>다녀온 여행</Text>
              {past.map(card)}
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
  label: { ...type.t7, fontWeight: "600" },
  more: { width: 36, height: 36, margin: 4, borderRadius: corner.full, backgroundColor: ui.page, alignItems: "center", justifyContent: "center" },
});
