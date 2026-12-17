import React from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import Text from "@/components/ui/Text";
import { ListRow, Asset } from "@/components/kit";
import { PhotoCard } from "@/components/mix";
import { CITY_META, getCityLabel } from "@/constants/cities";
import { useTrip, type Trip } from "@/contexts/TripContext";
import { getTripPhase } from "@/domain/tripPhase";
import { daysUntil } from "@/screens/home/homeShared";
import { text, ui } from "@/styles/foundation";
import { tones } from "@/styles/tones";

// 내 정보 선택지 3 "여행 기록형"(2026-12-03 사용자 #53~#55, docs/research/ia-pages.md 내 정보 3, 시안 D에 얹음).
// 의심: 내 정보 첫 화면이 설정 목록이면 열 이유가 없음. 타비톡 글이 적어도 비지 않는 "나의 것"은 여행(일정 데이터는 이미 있음).
// 그래서 다녀온·갈 여행을 사진 카드로 맨 위에 — 누르면 지난 여행 보기(일정 탭 PastTripScreen, 읽기 전용).
const dot = (d: string) => d.slice(0, 10).replace(/-/g, ".");

function stateLabel(trip: Trip): string {
  const p = getTripPhase(trip);
  if (p.status === "ONGOING") return `여행 중 · ${p.dayNumber}일차`;
  if (p.status === "PRE") {
    // 홈 D-day와 같은 계산(예전 식은 한국 아침 9시 전엔 하루 많게 — 17회차)
    const days = daysUntil(trip.start_date);
    return days > 0 ? `D-${days}` : "곧 출발";
  }
  return `${p.totalDays}일 다녀옴`;
}

export default function TripAlbum() {
  const navigation = useNavigation<any>();
  const { trips, setActiveTripById } = useTrip();
  // 지난 여행만 '지난 여행 보기'(리뷰 쓰기·새 여행으로 복사) — 갈 여행·여행 중은 그 여행 일정으로(예전엔 D-7 여행에도 리뷰 쓰기가 떴음, 17회차)
  const open = (trip: Trip) => {
    if (getTripPhase(trip).status !== "POST") {
      setActiveTripById(trip.id).catch(() => {});
      navigation.navigate("일정", { screen: "SchedulingScreen" });
      return;
    }
    navigation.navigate("일정", {
      screen: "PastTripScreen",
      params: { tripId: trip.id, city: trip.city, start_date: trip.start_date, end_date: trip.end_date },
      initial: false,
    });
  };
  // 최근 것 먼저 — 갈 여행·지난 여행 구분 없이 날짜 순(앨범처럼)
  const list = [...trips].sort((a, b) => b.start_date.localeCompare(a.start_date));

  if (list.length === 0) {
    return (
      <ListRow
        left={<Asset icon="airplane" color={tones.blue.fg} />}
        title="첫 여행을 만들어 보세요"
        sub="다녀온 여행이 여기에 앨범처럼 쌓여요"
        arrow
        onPress={() => navigation.navigate("일정")}
      />
    );
  }

  return (
    <View>
      <Text style={[text.t4, s.title]}>내 여행 {list.length}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.row}>
        {list.map((trip) => (
          <PhotoCard
            key={trip.id}
            image={CITY_META[trip.city]?.image}
            title={getCityLabel(trip.city)}
            sub={`${dot(trip.start_date)} · ${stateLabel(trip)}`}
            ratio={3 / 4}
            style={s.card}
            onPress={() => open(trip)}
          />
        ))}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  title: { paddingHorizontal: ui.gutter, marginBottom: 12 },
  row: { paddingHorizontal: ui.gutter, gap: 12 },
  card: { width: 148 },
});
