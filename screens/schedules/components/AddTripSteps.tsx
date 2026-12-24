import React from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { Calendar } from "react-native-calendars";
import Text from "@/components/ui/Text";
import { Asset, kit, ListRow, Press, SectionBand, TextLink, type } from "@/components/kit";
import { CITY_AREAS, CITY_META, type TripCity } from "@/constants/cities";
import { corner, rhythm, tabular, text, ui } from "@/styles/foundation";
import { spacing } from "@/styles/spacing";

// 여행 만들기: 한 화면에 질문 하나. 도시는 누르면 바로 다음 단계("다음" 버튼 없음 — Easy to Answer).
// 골격은 회색조 와이어프레임 ⑥(L4 만들기 흐름, 2026-12-17): 위 줄 '취소' + "n / 2" → 단계 막대 → 32 → 질문(t2) → 4 → 설명(t7).
// 예전엔 왼쪽 위 뒤로 화살표뿐이라 몇 단계 중 어디인지, 흐름을 통째로 닫는 길이 어디인지 안 보였음.

const TOTAL_STEPS = 2;

// 위 줄 + 단계 막대. 단계 수만큼 막대를 깔고 지금 단계까지 빨강
export function FlowHeader({ step, onCancel }: { step: number; onCancel: () => void }) {
  return (
    <View>
      <View style={s.topRow}>
        {/* 글자 버튼(t6 600) — kit TextLink가 같은 규격(높이 44) */}
        <TextLink label="취소" onPress={onCancel} />
        <Text style={[type.t8, tabular]}>
          {step} / {TOTAL_STEPS}
        </Text>
      </View>
      <View style={s.bars}>
        {Array.from({ length: TOTAL_STEPS }, (_, i) => (
          <View key={i} style={[s.bar, { backgroundColor: i < step ? kit.red : kit.line }]} />
        ))}
      </View>
    </View>
  );
}

// 질문 제목 + 설명 한 줄(와이어프레임 ⑥: 32 → t2 → 4 → t7). 설명은 같은 기간 여행 겹침 같은 경고로 바뀌기도 함
function Question({ title, sub }: { title: string; sub?: string | null }) {
  return (
    <View style={s.question}>
      <Text style={type.t2}>{title}</Text>
      {sub ? <Text style={[type.t7, { marginTop: spacing.xs }]}>{sub}</Text> : null}
    </View>
  );
}

export function CityStep({ onPick }: { onPick: (c: TripCity) => void }) {
  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: rhythm.block }}>
      <Question title="어디로 떠나세요?" sub="도시를 누르면 날짜를 고를 수 있어요" />
      {/* 권역 사이는 8 회색 띠로 끊음(사용자 #284 국내 앱다움 — 배민·여기어때식 구역 끊기). 예전엔 빈 간격 12뿐이라
          15개 도시가 한 목록처럼 이어져 권역 이름(t7 회색)이 잘 안 보였음. 첫 권역은 질문 바로 아래라 띠 없이 block 간격만 */}
      {CITY_AREAS.map((area, i) => (
        <View key={area.label} style={i === 0 ? s.areaFirst : null}>
          {i > 0 ? <SectionBand style={s.areaBand} /> : null}
          {/* 권역 이름 + 도시 수("간사이 4") — 국내 앱 목록 머리처럼 이름은 진하게, 개수는 회색 숫자 */}
          <View style={s.areaHead}>
            <Text style={[type.t6, s.areaLabel]}>{area.label}</Text>
            <Text style={[type.t7, tabular]}>{area.cities.length}</Text>
          </View>
          {area.cities.map((key) => (
            <ListRow
              key={key}
              left={<Asset image={CITY_META[key].image} size={40} />}
              title={CITY_META[key].label.ko}
              arrow
              onPress={() => onPick(key)}
            />
          ))}
        </View>
      ))}
    </ScrollView>
  );
}

export function DateStep({
  title,
  sub,
  cityLabel,
  onChangeCity,
  marks,
  minDate,
  onDayPress,
}: {
  title: string;
  sub?: string | null;
  cityLabel: string;
  /** 없으면 '변경'을 숨김(지난 여행 복사처럼 도시를 바꿀 수 없을 때) */
  onChangeCity?: () => void;
  marks: any;
  minDate: string;
  onDayPress: (d: string) => void;
}) {
  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: spacing.lg }}>
      <Question title={title} sub={sub} />
      {/* 고른 도시를 한 줄로 보여 줌 — 날짜 화면에서 어느 도시 여행인지 잊지 않게, '변경'으로 앞 단계로.
          테두리 입력칸(높이 약 52)처럼 보여 눌러서 고치는 칸으로 오해됐음 → 국내 앱 조건 요약 줄처럼 회색 면 + "여행지" 라벨(사용자 #284) */}
      <View style={s.cityField}>
        <Text style={type.t7}>여행지</Text>
        <Text style={[type.t5, { flex: 1, color: kit.text1 }]} numberOfLines={1}>
          {cityLabel}
        </Text>
        {onChangeCity ? (
          <Press onPress={onChangeCity} hitSlop={12} accessibilityLabel="도시 변경" testID="trip-create-change-city">
            <Text style={[type.t7, s.changeLink]}>변경</Text>
          </Press>
        ) : null}
      </View>
      <Calendar
        style={{ marginTop: spacing.sm }}
        markingType="period"
        markedDates={marks}
        minDate={minDate}
        monthFormat="yyyy년 M월"
        onDayPress={(day: { dateString: string }) => onDayPress(day.dateString)}
        theme={{
          // 와이어프레임 ⑥은 칸이 촘촘함. 기본 줄 간격(7)이면 낮은 화면(CI 에뮬레이터)에서 6줄짜리 달의 마지막 줄이
          // 아래 고정 영역에 가려졌음(CI 50140793287) → 줄 사이를 줄여 한 화면에 들어오게
          weekVerticalMargin: 2,
          arrowColor: kit.text1,
          todayTextColor: kit.red,
          textDayFontWeight: "500",
          textDayFontSize: 16,
          textMonthFontWeight: "700",
          textMonthFontSize: 17,
          textSectionTitleColor: kit.text3,
          monthTextColor: kit.text1,
          dayTextColor: kit.text1,
        }}
      />
    </ScrollView>
  );
}

// 아래 고정 영역 위의 요약 한 줄(가운데, 숫자 폭 고정) — "12.29(월) – 1.2(금) · 4박 5일"
// accent(기간 "4박 5일"·"당일치기")는 빨강 굵게 — 국내 여행 앱(여기어때·NOL)처럼 고른 결과의 핵심 숫자를 세움(사용자 #284).
// 예전엔 요약 전체가 회색 t7이라 날짜를 다 골랐는지 한눈에 안 보였음
export function DateSummary({ label, accent }: { label: string; accent?: string | null }) {
  return (
    <Text style={[type.t6, tabular, s.summary]}>
      {label}
      {accent ? <Text style={[type.t6, tabular, s.summaryAccent]}>{` · ${accent}`}</Text> : null}
    </Text>
  );
}

const s = StyleSheet.create({
  topRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: kit.gutter - 4, paddingRight: kit.gutter, height: 48 },
  bars: { flexDirection: "row", gap: 4, paddingHorizontal: kit.gutter },
  bar: { flex: 1, height: 4, borderRadius: 2 },
  question: { paddingHorizontal: kit.gutter, marginTop: rhythm.block },
  areaFirst: { marginTop: rhythm.block },
  // SectionBand 기본 위아래 20은 권역 머리(t6)와 합쳐 휑해서 4단위 한 칸 작게
  areaBand: { marginTop: spacing.md, marginBottom: spacing.lg },
  areaHead: { flexDirection: "row", alignItems: "baseline", gap: spacing.xs, paddingHorizontal: kit.gutter, paddingBottom: spacing.xs },
  areaLabel: { fontWeight: text.t5.fontWeight, color: kit.text1 },
  cityField: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    marginTop: spacing.lg,
    marginHorizontal: kit.gutter,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: ui.tint,
    borderRadius: corner.control,
    borderCurve: "continuous",
  },
  changeLink: { color: kit.text1, textDecorationLine: "underline" },
  summary: { textAlign: "center", marginBottom: spacing.sm, color: kit.text1 },
  summaryAccent: { color: kit.red, fontWeight: text.t5.fontWeight },
});
