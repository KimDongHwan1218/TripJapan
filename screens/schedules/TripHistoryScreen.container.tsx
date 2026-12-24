import React, { useState } from "react";
import { Alert } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { CITY_META } from "@/constants/cities";
import { useTrip, type Trip } from "@/contexts/TripContext";
import { getTripPhase, localDay } from "@/domain/tripPhase";
import { useReturnToTab } from "@/hooks/useReturnToTab";
import TripHistoryView, { type HistoryItem } from "./TripHistoryScreen.view";

// 여행 기록 — 데이터는 여기, 배치는 view(와이어프레임 ⑭ 「여행 기록 L2」, 2026-12-18).
// 이전(2026-12-03 ia-audit 여행기록): 서버 순서 그대로, 예정 여행을 눌러도 읽기 전용 지난 여행 화면으로 감(편집 대상인데 막힘),
// 카드마다 사진 위 휴지통이 가장 눈에 띄는 동작, 다녀온 여행도 큰 사진 카드라 3~4개만 보임, 날짜에 연도 없음.
// 지금: 여행 중(사진 카드 하나, 빨간 테두리 = 지금 위치) → 앞으로(가까운 순 줄, D-숫자) → 다녀온 여행(최근 순 줄).
// 상태 배지·"여행 중 1일차" 같은 제목 꼬리 대신 묶음 라벨 한 단어 + 오른쪽 숫자. 지우기는 ⋯ 안으로(그대로).

const dot = (v: string, withYear: boolean) => {
  const d = localDay(v);
  // 날짜가 비거나 깨진 여행(getTripPhase가 '시작 전'으로 분류)은 "NaN.NaN.NaN"으로 보였음(2026-12-20 버그 찾기)
  if (Number.isNaN(d.getTime())) return "날짜 없음";
  return `${withYear ? `${d.getFullYear()}.` : ""}${d.getMonth() + 1}.${d.getDate()}`;
};

// "4박 5일" / "당일치기" — 날짜가 깨지면 null(줄에 "NaN박"이 붙지 않게)
function nights(trip: Trip) {
  const diff = Math.round((localDay(trip.end_date).getTime() - localDay(trip.start_date).getTime()) / 86400000);
  if (!Number.isFinite(diff)) return null;
  return diff > 0 ? `${diff}박 ${diff + 1}일` : "당일치기";
}
const withNights = (base: string, trip: Trip) => [base, nights(trip)].filter(Boolean).join(" · ");

// 여행 중 카드: "12.29 – 1.2 · 4박 5일"(올해·내년 걸친 짧은 기간이라 연도 없이)
const rangeWithNights = (trip: Trip) => withNights(`${dot(trip.start_date, false)} – ${dot(trip.end_date, false)}`, trip);

// 줄 목록: "2027.2.13 – 2.15 · 2박 3일" — 해가 섞이는 목록이라 시작일엔 연도를 늘 붙임(예전엔 올해가 아니면만 붙여 줄마다 모양이 달랐음).
// 박·일은 2026-12-24(사용자 #284 국내 앱다움, list-dense)에 붙임 — 여기어때·NOL 예약 목록처럼 날짜 옆에 기간을 한 줄로
const range = (trip: Trip) => withNights(`${dot(trip.start_date, true)} – ${dot(trip.end_date, false)}`, trip);

export default function TripHistoryContainer() {
  const navigation = useNavigation<any>();
  const [creating, setCreating] = useState(false);
  const { trips, tripsState, deleteTrip, loadTrips, setActiveTripById } = useTrip();
  // 내 정보에서 왔으면 뒤로 = 내 정보 탭(예전엔 일정 탭 스택에 깔려 일정 화면으로 감, 2026-12-20 버그 찾기).
  // 새 여행 시트가 열려 있을 땐 폰 뒤로를 시트가 먼저 받게 끔
  const backToTab = useReturnToTab(!creating);

  const cityName = (trip: Trip) => CITY_META[trip.city]?.label.ko ?? trip.city;

  const openPast = (trip: Trip) =>
    navigation.navigate("PastTripScreen", { tripId: trip.id, city: trip.city, start_date: trip.start_date, end_date: trip.end_date });
  // 예정·진행 중 여행은 고칠 대상 → 그 여행으로 바꾸고 일정 화면으로
  const openUpcoming = (trip: Trip) => {
    setActiveTripById(trip.id).catch(() => {});
    navigation.navigate("SchedulingScreen");
  };

  const confirmDelete = (trip: Trip) =>
    Alert.alert("여행을 지울까요?", `${cityName(trip)} 여행의 일정도 함께 지워져요.`, [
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
  const item = (trip: Trip, sub: string, value: string | null, onPress: () => void): HistoryItem => ({
    key: String(trip.id),
    title: cityName(trip),
    sub,
    value,
    image: CITY_META[trip.city]?.image,
    onPress,
    onDelete: () => confirmDelete(trip),
  });

  const ongoing = trips
    .filter((x) => getTripPhase(x).status === "ONGOING")
    .sort(byStart)
    .map((x) => item(x, rangeWithNights(x), `${getTripPhase(x).dayNumber}일째`, () => openUpcoming(x)));

  const today = new Date().setHours(0, 0, 0, 0);
  const upcoming = trips
    .filter((x) => getTripPhase(x).status === "PRE")
    .sort(byStart)
    .map((x) => {
      const d = Math.round((localDay(x.start_date).getTime() - today) / 86400000);
      return item(x, range(x), !Number.isFinite(d) ? null : d > 0 ? `D-${d}` : "D-DAY", () => openUpcoming(x));
    });

  // 와이어프레임은 오른쪽에 "리뷰 N"(남긴 리뷰 수)인데 여행별 리뷰 수를 주는 API가 없어 비움 — 지어내지 않음
  const past = trips
    .filter((x) => getTripPhase(x).status === "POST")
    .sort((a, b) => Date.parse(b.end_date) - Date.parse(a.end_date))
    .map((x) => item(x, range(x), null, () => openPast(x)));

  const status =
    tripsState.status === "loading" && trips.length === 0
      ? "loading"
      : tripsState.status === "error" && trips.length === 0
        ? "error"
        : trips.length === 0
          ? "empty"
          : "ready";

  return (
    <TripHistoryView
      status={status}
      ongoing={ongoing}
      upcoming={upcoming}
      past={past}
      creating={creating}
      onBack={backToTab ?? (() => navigation.goBack())}
      onRetry={() => loadTrips()}
      onCreate={() => setCreating(true)}
      onCloseCreate={() => setCreating(false)}
    />
  );
}
