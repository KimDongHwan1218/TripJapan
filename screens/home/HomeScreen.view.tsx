import React from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Text from "@/components/ui/Text";
import { FadeUp, kit, ListRow, MoreRow, PlaceAsset, Press, Top, type } from "@/components/kit";
import { mix, t } from "@/components/mix";
import { getCityLabel } from "@/constants/cities";
import { getWeatherInfo, weatherIconColor } from "@/domain/weather";
import { corner, iconSize, ui } from "@/styles/foundation";
import { colors } from "@/styles/colors";
import { tones } from "@/styles/tones";
import { HomeProps, daysUntil, fmtTripRange } from "./homeShared";
import { useTaviPick } from "./components/sections/shared";
import { hasJapanese } from "@/utils/korean";

// 홈 — 정보 구조 C「도구 중심」(2026-12-03 사용자 #50).
// 홈의 질문: "지금 필요한 걸 바로" → 위계 1. 여행 상태 한 줄 2. 값이 보이는 도구 6칸(날씨·환율은 숫자 그대로) 3. 오늘 일정 4. 가까운 후보 목록.
// - 사진 카드·여행자 사진은 뺌(타비톡·검색 탭 몫). 장소는 사진 대신 줄 목록 — 한 화면에 더 많이, 빨리 훑게.
// - 코인락커·충전, 긴급 연락처를 홈으로 올림: 여행 중에 급하게 찾는 것인데 지금은 검색·설정 탭 깊숙이 있음.
const CATEGORY_LABEL: Record<string, string> = { attraction: "관광", restaurant: "맛집", cafe: "카페", shopping: "쇼핑" };

function Tool({ icon, color, label, value, valueColor, onPress }: { icon: keyof typeof Ionicons.glyphMap; color: string; label: string; value?: string; valueColor?: string; onPress: () => void }) {
  return (
    <Press onPress={onPress} outerStyle={{ width: "31.8%" }} style={s.tool} scaleTo={0.96} accessibilityLabel={label}>
      <Ionicons name={icon} size={iconSize.m} color={color} />
      <Text style={s.toolLabel} numberOfLines={1}>{label}</Text>
      {value ? <Text style={[s.toolValue, valueColor ? { color: valueColor } : null]} numberOfLines={1}>{value}</Text> : null}
    </Press>
  );
}

function hhmm(time?: string | null) {
  if (!time || time.startsWith("00:00")) return "";
  return time.slice(0, 5);
}

export default function HomeScreenView(p: HomeProps) {
  const { places, openPlace, openMore } = useTaviPick(p.activeTrip?.city ?? "");
  const rows = places.filter((pl) => !hasJapanese(pl.name_ko || pl.name)).slice(0, 5);
  const weather = getWeatherInfo(p.weatherCode);
  const trip = p.activeTrip;
  const pre = p.tripPhase?.status === "PRE";
  const diff = p.exchangeRateDiff;
  const up = diff !== null && diff > 0;

  return (
    <View style={{ flex: 1, backgroundColor: mix.bg }}>
      <Top background={mix.bg} />
      <ScrollView contentContainerStyle={{ paddingBottom: 32 }} showsVerticalScrollIndicator={false}>
        {/* 1순위: 여행 상태 한 줄 — 크게 말하지 않고 사실만 */}
        <FadeUp index={0}>
          <Press onPress={p.onPressMyTrip} style={s.status} scaleTo={0.98} accessibilityLabel="내 여행 보기">
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={type.t4}>
                {trip ? `${getCityLabel(trip.city)} 여행 ${pre ? `D-${daysUntil(trip.start_date)}` : `${p.tripPhase?.dayNumber ?? 1}일차`}` : p.tripLoading ? " " : "예정된 여행이 없어요"}
              </Text>
              <Text style={t.sub}>{trip ? fmtTripRange(trip) : p.tripLoading ? " " : "도시와 날짜만 고르면 시작돼요"}</Text>
            </View>
            <Text style={s.statusLink}>{trip ? "일정" : "여행 만들기"}</Text>
            <Ionicons name="chevron-forward" size={iconSize.s} color={kit.text3} />
          </Press>
        </FadeUp>

        {/* 2순위: 값이 바로 보이는 도구 6칸 */}
        <FadeUp index={1} style={s.grid}>
          <Tool
            icon={weather.icon}
            color={weatherIconColor(weather.icon)}
            label={`${getCityLabel(p.city)} 날씨`}
            value={p.temperature !== null ? `${Math.round(p.temperature)}° ${weather.label}` : p.weatherFailed ? "불러오지 못했어요" : "—"}
            onPress={p.onPressWeather}
          />
          <Tool
            icon="cash"
            color={tones.green.fg}
            label="100엔"
            value={p.exchangeRate !== null ? `${Math.round(p.exchangeRate)}원${diff ? ` ${up ? "▲" : "▼"}${Math.abs(diff)}` : ""}` : p.exchangeRateFailed ? "불러오지 못했어요" : "—"}
            valueColor={diff ? (up ? colors.danger : colors.fall) : undefined}
            onPress={p.onPressExchange}
          />
          <Tool icon="language" color={ui.body} label="번역" value="글자·사진·음성" onPress={p.onPressTranslation} />
          <Tool icon="shield-checkmark" color={tones.orange.fg} label="여행 경보" value="외교부" onPress={p.onPressTravelAlert} />
          <Tool icon="briefcase" color={ui.body} label="코인락커·충전" value="가까운 곳" onPress={p.onPressFacility} />
          <Tool icon="call" color={colors.danger} label="긴급 연락처" value="대사관·병원" onPress={p.onPressEmergency} />
        </FadeUp>

        {/* 3순위: 오늘(떠나기 전엔 첫날) 일정 — 시간과 이름만 */}
        {trip ? (
          <FadeUp index={2} style={s.block}>
            <Text style={s.blockTitle}>{pre ? "첫날 일정" : "오늘 일정"}</Text>
            {p.todaySchedules.length ? (
              p.todaySchedules.slice(0, 5).map((it, i) => (
                <View key={it.id} style={s.plan}>
                  <Text style={s.planTime}>{hhmm(it.time) || `${i + 1}`}</Text>
                  <Text style={[type.t6, { flex: 1, color: ui.ink }]} numberOfLines={1}>{it.activity || it.place_name}</Text>
                </View>
              ))
            ) : (
              <Text style={t.sub}>아직 비어 있어요</Text>
            )}
          </FadeUp>
        ) : null}

        {/* 4순위: 가볼 곳 — 사진 대신 줄 목록 */}
        <FadeUp index={3} style={{ marginTop: 32 }}>
          <Text style={[s.blockTitle, { paddingHorizontal: kit.gutter, marginBottom: 4 }]}>{trip ? `${getCityLabel(trip.city)} 가볼 곳` : "많이 찾는 곳"}</Text>
          {rows.map((pl) => (
            <ListRow
              key={pl.id}
              left={<PlaceAsset uri={pl.thumbnail_url} category={pl.category} size={40} />}
              title={pl.name_ko || pl.name}
              sub={CATEGORY_LABEL[pl.category ?? ""] ?? null}
              arrow
              onPress={() => openPlace(pl)}
            />
          ))}
          <MoreRow label="더 보기" onPress={openMore} />
        </FadeUp>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  status: { flexDirection: "row", alignItems: "center", gap: 6, marginHorizontal: kit.gutter, padding: 16, borderRadius: corner.card, backgroundColor: ui.tint },
  statusLink: { ...t.sub, color: ui.ink, fontWeight: "600" },
  grid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 8, paddingHorizontal: kit.gutter, marginTop: 12 },
  tool: { height: 96, padding: 12, gap: 4, borderRadius: corner.card, backgroundColor: ui.tint },
  toolLabel: { ...t.sub, color: ui.ink, fontWeight: "600" },
  toolValue: { ...type.t8, fontVariant: ["tabular-nums"] },
  block: { paddingHorizontal: kit.gutter, marginTop: 32, gap: 8 },
  blockTitle: { ...type.t5, fontWeight: "700" },
  plan: { flexDirection: "row", alignItems: "center", gap: 12 },
  planTime: { ...t.sub, width: 44, fontVariant: ["tabular-nums"] },
});
