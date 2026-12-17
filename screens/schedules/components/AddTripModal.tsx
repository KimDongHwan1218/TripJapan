import React, { useEffect, useState } from "react";
import { KeyboardAvoidingView, Modal, Platform, StyleSheet, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTrip } from "@/contexts/TripContext";
import { useToast } from "@/contexts/ToastContext";
import { CITY_META, type TripCity } from "@/constants/cities";
import { colors } from "@/styles";
import type { ScheduleStackParamList } from "@/navigation/ScheduleStackNavigator";
import { BottomCTA, Button, BackButton } from "@/components/kit";
import { CityStep, DateStep } from "./AddTripSteps";
import { ymd } from "@/domain/scheduleStatus";
import { errorText } from "@/utils/korean";

export interface AddTripModalProps {
  visible: boolean;
  /** created=true면 여행을 만들고 닫힘(취소·뒤로가 아님) */
  onClose: (created?: boolean) => void;
  initialCity?: TripCity | null;
  // 지난 여행 보기의 "이 일정으로 새 여행" — 도시·일수는 그대로, 가는 날 하나만 고름(서버 /trips/:id/copy)
  copyFrom?: { id: number; city: TripCity; start_date: string; end_date: string; placeCount: number } | null;
}

// 도시명 + 방향 조사(받침이 있으면 으로)
function cityWithParticle(ko: string): string {
  const lastChar = ko.charCodeAt(ko.length - 1);
  const hasReceivingConsonant = (lastChar - 0xac00) % 28 !== 0;
  return ko + (hasReceivingConsonant ? "으로" : "로");
}

function buildPeriodMarks(start: string, end: string) {
  if (!start) return {};
  if (!end) {
    return { [start]: { startingDay: true, endingDay: true, color: colors.primary, textColor: "#fff" } };
  }
  const marks: Record<string, any> = {};
  const cur = new Date(start);
  const endDate = new Date(end);
  while (cur <= endDate) {
    const d = cur.toISOString().split("T")[0];
    const isStart = d === start;
    const isEnd = d === end;
    if (isStart && isEnd) marks[d] = { startingDay: true, endingDay: true, color: colors.primary, textColor: "#fff" };
    else if (isStart) marks[d] = { startingDay: true, color: colors.primary, textColor: "#fff" };
    else if (isEnd) marks[d] = { endingDay: true, color: colors.primary, textColor: "#fff" };
    else marks[d] = { color: colors.primarySoft, textColor: colors.textPrimary };
    cur.setDate(cur.getDate() + 1);
  }
  return marks;
}

// "12월 5일(금)" — 'YYYY-MM-DD'를 그 날짜 그대로(시간대 영향 없이)
const WEEK = ["일", "월", "화", "수", "목", "금", "토"];
function shortDate(d: string) {
  const [y, m, day] = d.split("-").map(Number);
  return `${m}월 ${day}일(${WEEK[new Date(y, m - 1, day).getDay()]})`;
}

// 두 날짜 사이 박수/일수 계산
function calcNights(start: string, end: string): string {
  const diff = Math.round((new Date(end).getTime() - new Date(start).getTime()) / (1000 * 60 * 60 * 24));
  return diff > 0 ? `${diff}박${diff + 1}일` : "당일치기";
}

// 'YYYY-MM-DD' + n일(시간대 영향 없이)
function addDays(d: string, n: number) {
  const [y, m, day] = d.split("-").map(Number);
  return ymd(new Date(y, m - 1, day + n));
}

// 두 'YYYY-MM-DD' 사이 일수(양 끝 포함)
function dayCount(a: string, b: string) {
  const [y1, m1, d1] = a.slice(0, 10).split("-").map(Number);
  const [y2, m2, d2] = b.slice(0, 10).split("-").map(Number);
  return Math.max(Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000) + 1, 1);
}

export default function AddTripModal({ visible, onClose, initialCity, copyFrom }: AddTripModalProps) {
  const { createTrip, copyTrip, trips } = useTrip();
  const { showToast } = useToast();
  const navigation = useNavigation<NativeStackNavigationProp<ScheduleStackParamList, "SchedulingScreen">>();
  const insets = useSafeAreaInsets();

  const [step, setStep] = useState<1 | 2>(1);
  const [selectedCity, setSelectedCity] = useState<TripCity | null>(initialCity ?? null);
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [loading, setLoading] = useState(false);

  // 이미 도시를 고르고 들어왔으면 같은 질문을 다시 하지 않음. initialCity는 모달이 마운트된 뒤에도 바뀔 수 있어 열릴 때마다 반영
  useEffect(() => {
    const city = copyFrom?.city ?? initialCity;
    if (visible && city) {
      setSelectedCity(city);
      setStep(2);
    }
  }, [visible, initialCity, copyFrom]);
  const copyDays = copyFrom ? dayCount(copyFrom.start_date, copyFrom.end_date) : 0;

  const resetAndClose = (created = false) => {
    setStep(1);
    setSelectedCity(null);
    setStart("");
    setEnd("");
    onClose(created);
  };

  // 앞 화면에서 도시를 골라 왔다면 뒤로는 그 화면으로. 도시 목록을 끼워 넣으면 온 적 없는 화면이 나옴(2026-11-07 사용자)
  const handleBack = () => {
    if (step === 2 && !initialCity && !copyFrom) setStep(1);
    else resetAndClose();
  };

  const handleSubmit = async () => {
    if (!selectedCity || !start || !end) return;
    setLoading(true);
    try {
      const trip = copyFrom ? await copyTrip(copyFrom.id, start) : await createTrip({ city: selectedCity, start_date: start, end_date: end });
      resetAndClose(true);
      navigation.navigate("SchedulingScreen", {
        id: trip.id,
        title: trip.city,
        start_date: trip.start_date,
        end_date: trip.end_date,
      });
    } catch (e: any) {
      console.error("여행 생성 오류:", e);
      // axios는 서버가 message 없이 실패하면 'Request failed with status code 404'(영어)를 던짐 → 한글 메시지만 보여 줌(30회차)
      const fallback = "여행 생성에 실패했어요. 잠시 후 다시 시도해주세요.";
      const serverMsg = e?.response?.data?.message;
      showToast(errorText(typeof serverMsg === "string" ? { message: serverMsg } : e, fallback), "error");
    } finally {
      setLoading(false);
    }
  };

  // 달력 날짜 고르기(시작 → 끝, 끝이 시작보다 앞이면 시작을 다시 고름)
  const handleDayPress = (d: string) => {
    // 복사: 일수가 정해져 있으니 가는 날 한 번이면 끝
    if (copyFrom) {
      setStart(d);
      setEnd(addDays(d, copyDays - 1));
      return;
    }
    if (!start || (start && end)) {
      setStart(d);
      setEnd("");
    } else if (d < start) {
      setStart(d);
    } else {
      setEnd(d);
    }
  };

  const cityKo = selectedCity ? CITY_META[selectedCity].label.ko : "";
  // 정보 구조(ia-audit 여행 만들기, 2026-12-03 15회차): 첫 탭 전 제목이 '떠나볼까요?'라 '가는 날을 고르라'는 게 안 드러났음 →
  // 제목이 지금 할 일(가는 날 → 오는 날 → 요약), 아래 한 줄이 고른 것. 같은 기간에 이미 여행이 있으면 그 줄이 알려 줌
  const title = copyFrom && !start ? `${cityWithParticle(cityKo)} 다시 가는 날을 골라 주세요` : !start ? `${cityWithParticle(cityKo)} 가는 날을 골라 주세요` : !end ? "오는 날을 골라 주세요" : `${cityKo} ${calcNights(start, end)}`;
  const overlap = start ? trips.find((t) => t.start_date <= (end || start) && t.end_date >= start) : undefined;
  const sub = copyFrom && !overlap
    ? `${start ? `${shortDate(start)} ~ ${shortDate(end)} · ` : ""}지난 일정 그대로(장소 ${copyFrom.placeCount}곳) · 날짜만 새로`
    : overlap
    ? `이 기간에 이미 ${CITY_META[overlap.city]?.label.ko ?? ""} 여행(${shortDate(overlap.start_date)}~${shortDate(overlap.end_date)})이 있어요`
    : !start
      ? "오는 날까지 고르면 여행을 만들 수 있어요"
      : !end
        ? `가는 날 ${shortDate(start)} · 당일치기면 같은 날을 한 번 더`
        : `${shortDate(start)} ~ ${shortDate(end)}`;

  return (
    <Modal visible={visible} animationType="slide" transparent={false} onRequestClose={handleBack}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
        <View style={[styles.container, { paddingTop: insets.top }]}>
          <BackButton onPress={handleBack} />
          {step === 1 ? (
            <CityStep
              onPick={(c) => {
                setSelectedCity(c);
                setStep(2);
              }}
            />
          ) : (
            <>
              <View style={{ flex: 1 }}>
                <DateStep title={title} sub={sub} marks={buildPeriodMarks(start, end)} minDate={ymd(new Date())} onDayPress={handleDayPress} />
              </View>
              <BottomCTA safe background={colors.surface}>
                <View style={{ flex: 1 }}>
                  <Button label={copyFrom ? "이 일정으로 만들기" : "여행 만들기"} onPress={handleSubmit} disabled={!start || !end} loading={loading} />
                </View>
              </BottomCTA>
            </>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  backBtn: { width: 44, height: 44, alignItems: "center", justifyContent: "center", marginLeft: 8, marginTop: 6 },
});
