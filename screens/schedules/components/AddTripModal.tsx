import React, { useEffect, useRef, useState } from "react";
import { KeyboardAvoidingView, Modal, Platform, StyleSheet, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTrip } from "@/contexts/TripContext";
import { useToast } from "@/contexts/ToastContext";
import { CITY_META, type TripCity } from "@/constants/cities";
import { colors } from "@/styles";
import { spacing } from "@/styles/spacing";
import type { ScheduleStackParamList } from "@/navigation/ScheduleStackNavigator";
import { Button, kit } from "@/components/kit";
import { CityStep, DateStep, DateSummary, FlowHeader } from "./AddTripSteps";
import { ymd } from "@/domain/scheduleStatus";
import { localDay } from "@/domain/tripPhase";
import { errorText } from "@/utils/korean";

export interface AddTripModalProps {
  visible: boolean;
  /** created=true면 여행을 만들고 닫힘(취소·뒤로가 아님) */
  onClose: (created?: boolean) => void;
  initialCity?: TripCity | null;
  // 지난 여행 보기의 "이 일정으로 새 여행" — 도시·일수는 그대로, 가는 날 하나만 고름(서버 /trips/:id/copy)
  copyFrom?: { id: number; city: TripCity; start_date: string; end_date: string; placeCount: number } | null;
}

function buildPeriodMarks(start: string, end: string) {
  if (!start) return {};
  if (!end) {
    return { [start]: { startingDay: true, endingDay: true, color: colors.primary, textColor: colors.textInverse } };
  }
  const marks: Record<string, any> = {};
  // 날짜 문자열은 기기 시간대의 자정으로 읽고 키도 현지 날짜(ymd)로 — UTC 자정 + toISOString 섞으면 시간대 따라 하루 밀림
  const cur = localDay(start);
  const endDate = localDay(end);
  while (cur <= endDate) {
    const d = ymd(cur);
    const isStart = d === start;
    const isEnd = d === end;
    if (isStart && isEnd) marks[d] = { startingDay: true, endingDay: true, color: colors.primary, textColor: colors.textInverse };
    else if (isStart) marks[d] = { startingDay: true, color: colors.primary, textColor: colors.textInverse };
    else if (isEnd) marks[d] = { endingDay: true, color: colors.primary, textColor: colors.textInverse };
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

// "12.29(월)" — 아래 요약 줄용 짧은 꼴(와이어프레임 ⑥)
function dotDate(d: string) {
  const [y, m, day] = d.split("-").map(Number);
  return `${m}.${day}(${WEEK[new Date(y, m - 1, day).getDay()]})`;
}

// 두 날짜 사이 박수/일수 계산("4박 5일", 같은 날이면 "당일치기")
function calcNights(start: string, end: string): string {
  const diff = dayCount(start, end) - 1;
  return diff > 0 ? `${diff}박 ${diff + 1}일` : "당일치기";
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
  // 버튼의 loading(=disabled)은 다음 렌더부터라, 같은 순간 두 번 누르면 handleSubmit이 두 번 돌아 같은 여행이 두 개 생겼음
  // (잠든 서버 콜드스타트 동안 특히) → 보내는 중인지 ref로 바로 막음
  const submittingRef = useRef(false);

  // 이미 도시를 고르고 들어왔으면 같은 질문을 다시 하지 않음. initialCity는 모달이 마운트된 뒤에도 바뀔 수 있어 열릴 때마다 반영
  useEffect(() => {
    const city = copyFrom?.city ?? initialCity;
    if (visible && city) {
      setSelectedCity(city);
      setStep(2);
    }
  }, [visible, initialCity, copyFrom]);
  const copyDays = copyFrom ? dayCount(copyFrom.start_date, copyFrom.end_date) : 0;

  // 만드는 중(잠든 서버면 30~60초)에 '취소'·뒤로로 닫아도 요청은 그대로 가서 여행이 생겼고, 응답이 오면 resetAndClose(true)가
  // 다시 불려 그사이 새로 연 만들기 창이 저절로 닫히며 앞 여행으로 이동했음(홈에서 온 경우엔 홈으로 돌아간 뒤 몰래 생김, 20차 버그 찾기)
  // → 보내는 중엔 닫지 않고 기다려 달라고 알림(이미 보낸 요청은 되돌릴 수 없어 '취소'가 거짓말이 됨)
  const cancelFlow = (back: () => void) => {
    if (submittingRef.current) {
      showToast("여행을 만드는 중이에요. 잠시만 기다려 주세요.", "info");
      return;
    }
    back();
  };

  const resetAndClose = (created = false) => {
    setStep(1);
    setSelectedCity(null);
    setStart("");
    setEnd("");
    onClose(created);
  };

  // 도시 줄의 '변경': 도시 목록 단계로. 지난 여행 복사는 도시가 정해져 있어 '변경'을 숨김(DateStep onChangeCity 없음).
  // 앞 화면(일정 빈 화면 사진)에서 도시를 골라 왔어도 '변경'은 사용자가 직접 바꾸겠다는 뜻이라 목록을 보여 줌(뒤로와 다름)
  const handleChangeCity = () => setStep(1);

  // 앞 화면에서 도시를 골라 왔다면 뒤로는 그 화면으로. 도시 목록을 끼워 넣으면 온 적 없는 화면이 나옴(2026-11-07 사용자)
  const handleBack = () => {
    if (step === 2 && !initialCity && !copyFrom) setStep(1);
    else resetAndClose();
  };

  const handleSubmit = async () => {
    if (!selectedCity || !start || !end || submittingRef.current) return;
    submittingRef.current = true;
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
      submittingRef.current = false;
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
  // 와이어프레임 ⑥(2026-12-17): 제목은 질문 하나("언제 가나요?"), 지금 고른 기간은 아래 고정 영역의 요약 줄로 옮김.
  // 예전엔 제목이 '가는 날 → 오는 날 → 오사카 당일치기'로 계속 바뀌어 화면 맨 위 글자가 흔들렸음.
  // 같은 기간에 이미 여행이 있으면 설명 줄이 그걸 알려 줌(15회차 정보 구조 점검에서 넣은 경고 유지)
  const title = copyFrom ? "언제 다시 가나요?" : "언제 가나요?";
  const overlap = start ? trips.find((t) => t.start_date <= (end || start) && t.end_date >= start) : undefined;
  const sub = overlap
    ? `이 기간에 이미 ${CITY_META[overlap.city]?.label.ko ?? ""} 여행(${shortDate(overlap.start_date)}~${shortDate(overlap.end_date)})이 있어요`
    : copyFrom
      ? `지난 일정 그대로(장소 ${copyFrom.placeCount}곳) · 가는 날만 고르면 돼요`
      : "날짜는 나중에 바꿀 수 있어요";
  // 요약 = 날짜 부분 + 기간(빨강 굵게, DateSummary accent). 기간은 다 골랐을 때만
  const summary = !start
    ? "가는 날을 골라 주세요"
    : !end
      ? `${dotDate(start)} – 오는 날 고르기 · 당일치기면 한 번 더`
      : start === end
        ? dotDate(start)
        : `${dotDate(start)} – ${dotDate(end)}`;
  const summaryAccent = start && end ? calcNights(start, end) : null;

  return (
    <Modal visible={visible} animationType="slide" transparent={false} onRequestClose={() => cancelFlow(handleBack)}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
        <View style={[styles.container, { paddingTop: insets.top }]}>
          {/* '취소'는 단계와 상관없이 만들기 흐름 전체를 닫음. 하드웨어 뒤로(onRequestClose)만 한 단계씩 */}
          <FlowHeader step={step} onCancel={() => cancelFlow(() => resetAndClose())} />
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
                <DateStep
                  title={title}
                  sub={sub}
                  cityLabel={cityKo}
                  onChangeCity={copyFrom ? undefined : handleChangeCity}
                  marks={buildPeriodMarks(start, end)}
                  minDate={ymd(new Date())}
                  onDayPress={handleDayPress}
                />
              </View>
              {/* 요약 줄 → 6 → 주 버튼. CI(ci_trip.yaml)는 글자 대신 testID로 누름.
                  kit BottomCTA(absolute)를 쓰면 요약 줄만큼 높아진 아래 영역이 달력 마지막 줄을 덮었음(CI 50140793287, 낮은 화면) →
                  흐름 안에 두어 위 스크롤 영역이 그만큼 줄게 함(탭 바 없는 모달이라 아래 안전 영역까지 직접 띄움) */}
              <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.md }]}>
                <DateSummary label={summary} accent={summaryAccent} />
                <Button label="완료" testID="trip-create-submit" onPress={handleSubmit} disabled={!start || !end} loading={loading} />
              </View>
            </>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  footer: { paddingHorizontal: kit.gutter, paddingTop: spacing.md, backgroundColor: colors.surface },
});
