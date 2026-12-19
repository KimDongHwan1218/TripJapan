import React from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Text from "@/components/ui/Text";
import { Button, FadeUp, IconBtn, kit, Press, Section, Top, type } from "@/components/kit";
import { mix, PhotoCard } from "@/components/mix";
import { CITY_META, getCityLabel } from "@/constants/cities";
import { getWeatherInfo } from "@/domain/weather";
import { seasonalCities } from "@/domain/seasonalCities";
import { scheduleItemStates } from "@/domain/scheduleStatus";
import { corner, figure, iconSize, rhythm, tabular, ui } from "@/styles/foundation";
import { spacing } from "@/styles/spacing";
import { colors } from "@/styles/colors";
import { tones } from "@/styles/tones";
import { HomeProps, daysUntil, fmtTripRange, scheduleTime } from "./homeShared";
import { useLatestTalk, useTaviPick } from "./components/sections/shared";
import { PhotoStrip, PhotoTile, PhotoTileRow } from "@/components/express";
import { photoUrl } from "@/utils/photoUrl";
import { hasJapanese } from "@/utils/korean";
import { PLACE_CATEGORY_LABEL } from "@/constants/placeCategories";

// 홈(오늘) — 와이어프레임 v1 「① 오늘」(2026-12-17).
// 위에서 아래로: 큰 제목 → 강조 카드 하나 → 첫날(오늘) 일정 → 작은 칸 2×2(여행 중엔 번역·긴급 연락처가 위) → (56) 표현 층(여행자 사진 → 가볼 곳).
// - 여행 단계(없음/떠나기 전/여행 중/끝남)에 따라 바뀌는 건 강조 카드 한 칸뿐 — 예전엔 단계마다 제목·카드·버튼이 따로 바뀌어
//   화면 뼈대가 흔들렸음. 단계 판정은 domain/tripPhase 그대로.
// - "어디로 떠나볼까요?" 같은 인사·설명 문구는 뺌 — 카드의 숫자(D-12)와 버튼이 할 말을 대신함.
// - 간격은 세 층만: 2~4(한 덩어리 안) / 8~16(제목–내용, 카드 안) / 32·56(구역 사이, rhythm).

function hhmm(time?: string | null) {
  if (!time || time.startsWith("00:00")) return "";
  return time.slice(0, 5);
}

// 강조 카드 — 단계별 내용만 받아 모양은 하나
function FocusCard({ big, line, meta, action, onPress }: { big?: string; line?: string; meta?: string; action: string; onPress: () => void }) {
  return (
    <View style={s.focus}>
      {big ? <Text style={figure.hero} numberOfLines={1} adjustsFontSizeToFit>{big}</Text> : null}
      {line ? <Text style={[type.t5, tabular, big ? s.focusLine : null]} numberOfLines={1}>{line}</Text> : null}
      {meta ? <Text style={[type.t7, s.focusMeta]} numberOfLines={1}>{meta}</Text> : null}
      <Button label={action} onPress={onPress} style={s.focusBtn} />
    </View>
  );
}

// 2열 작은 칸 — 라벨(12) + 값(18). 누르면 상세
// failed: 불러오기 실패 — 49회차 오프라인 CI 사진에서 "불러오지 못함"이 18 검정 숫자 자리에 들어가 숫자처럼 보였고
// 명사형이라 해요체 규칙(DESIGN.md)에도 어긋남 → 값 자리를 작은 회색 "불러오지 못했어요"로 낮춰 의도한 오류 상태로 보이게
function StatCell({ label, value, icon, iconColor, onPress, failed = false }: { label: string; value: string; icon: keyof typeof Ionicons.glyphMap; iconColor: string; onPress: () => void; failed?: boolean }) {
  return (
    <Press onPress={onPress} outerStyle={{ flex: 1 }} style={s.cell} scaleTo={0.97} accessibilityLabel={label}>
      <View style={s.cellHead}>
        <Text style={type.t8} numberOfLines={1}>{label}</Text>
        <Ionicons name={icon} size={iconSize.s} color={iconColor} />
      </View>
      {failed ? (
        <Text style={[type.t7, s.failed]} numberOfLines={1}>불러오지 못했어요</Text>
      ) : (
        <Text style={[type.t4, tabular]} numberOfLines={1}>{value}</Text>
      )}
    </Press>
  );
}

export default function HomeScreenView(p: HomeProps) {
  const { places, openPlace, openMore } = useTaviPick(p.activeTrip?.city ?? "");
  const { posts } = useLatestTalk(40);
  const photos = posts.filter((x) => x.image_urls?.length);
  const tiles = places
    .filter((pl) => !hasJapanese(pl.name_ko || pl.name))
    .sort((a, b) => Number(!!photoUrl(b.thumbnail_url)) - Number(!!photoUrl(a.thumbnail_url))) // 더미 주소(dummy.image)는 사진 없음으로
    .slice(0, 8);
  const weather = getWeatherInfo(p.weatherCode);
  const trip = p.activeTrip;
  const phase = p.tripPhase?.status ?? null;
  const cityLabel = trip ? getCityLabel(trip.city) : "";
  const totalDays = p.tripPhase?.totalDays ?? 0;
  const states = p.dayDate ? scheduleItemStates(p.dayDate, p.todaySchedules) : [];
  const nextIdx = states.findIndex((st) => st === "now" || st === "later");
  const next = nextIdx >= 0 ? p.todaySchedules[nextIdx] : undefined;
  // 작은 칸 중 단계와 상관없이 쓰는 셋 — 여행 중엔 자리만 바뀜
  const weatherCell = (
    <StatCell
      label={`${getCityLabel(p.city)} 날씨`}
      value={p.temperature !== null ? `${Math.round(p.temperature)}°` : "—"}
      failed={p.temperature === null && !!p.weatherFailed}
      // 실패면 날씨 그림(해·구름)이 "맑음"처럼 읽혀서 오프라인 그림으로(50회차 오프라인 CI 사진)
      icon={p.temperature === null && p.weatherFailed ? "cloud-offline-outline" : weather.icon}
      iconColor={kit.text3}
      onPress={p.onPressWeather}
    />
  );
  const translateCell = <StatCell label="번역" value="말·글·사진" icon="language-outline" iconColor={ui.body} onPress={p.onPressTranslation} />;
  const alertCell = <StatCell label="여행 경보" value="확인하기" icon="shield-checkmark-outline" iconColor={tones.orange.fg} onPress={p.onPressTravelAlert} />;
  const season = seasonalCities(new Date().getMonth() + 1);

  // 단계별 제목 + 카드 내용(모양은 FocusCard 하나)
  let title = "";
  let card: React.ReactNode = null;
  if (trip && phase === "PRE") {
    const d = daysUntil(trip.start_date);
    title = `${cityLabel} 여행까지`;
    card = (
      <FocusCard
        big={d > 0 ? `D-${d}` : "D-DAY"}
        line={`${cityLabel} · ${fmtTripRange(trip)}`}
        meta={`${totalDays}일 중 ${p.filledDays}일 채움`}
        action="일정 채우기"
        onPress={p.onPressMyTrip}
      />
    );
  } else if (trip && phase === "ONGOING") {
    title = `${cityLabel} 여행 중`;
    card = (
      <FocusCard
        big={`${p.tripPhase?.dayNumber ?? 1}일차`}
        line={next ? `다음 · ${next.activity || next.place_name}` : `${cityLabel} · ${fmtTripRange(trip)}`}
        meta={next ? `${scheduleTime(next) ?? "시간 미정"} · 오늘 ${p.todaySchedules.length}곳 중 ${nextIdx + 1}번째` : "오늘 남은 일정이 없어요"}
        action="오늘 일정 보기"
        onPress={p.onPressMyTrip}
      />
    );
  } else if (trip && phase === "POST") {
    title = `${cityLabel} 여행 끝`;
    card = (
      <FocusCard
        big={`${totalDays}일`}
        line={`${cityLabel} · ${fmtTripRange(trip)}`}
        meta={p.plannedCount ? `${p.plannedCount}곳을 다녀왔어요` : undefined}
        action="후기 남기기"
        onPress={p.onPressReview}
      />
    );
  } else if (p.tripLoadFailed) {
    title = "내 여행";
    card = <FocusCard line="여행을 불러오지 못했어요" meta="잠시 후 다시 시도해 주세요" action="다시 시도" onPress={p.onRetryTrip} />;
  } else if (!p.tripLoading) {
    // 여행이 없을 때도 같은 자리·같은 모양 — 할 일은 "만들기" 하나
    title = "다음 여행";
    card = <FocusCard line="아직 만든 여행이 없어요" meta="도시와 날짜만 고르면 시작돼요" action="새 여행 만들기" onPress={p.onPressMyTrip} />;
  }

  // 담은 곳이 없으면 일정 구역은 숨김 — 위 카드가 이미 "오늘 남은 일정이 없어요"·버튼으로 말해서, 아래 빈 구역에
  // "담은 곳이 순서대로 보여요" 설명만 한 번 더 나왔음(38회차 CI ci_t3c_home_trip, ux-diagnosis H절 '설명은 구조가 대신')
  const showPlan = !!trip && phase !== "POST" && p.todaySchedules.length > 0;

  return (
    <View style={{ flex: 1, backgroundColor: mix.bg }}>
      <Top background={mix.bg} right={<IconBtn icon="search-outline" label="둘러보기" onPress={p.onPressSearch} />} />
      <ScrollView contentContainerStyle={{ paddingBottom: rhythm.block }} showsVerticalScrollIndicator={false}>
        <FadeUp index={0} style={s.gutter}>
          {p.tripLoading && !trip ? (
            // 저장한 여행을 읽는 중 — 카드 자리만 비워 둬서 뜬 뒤에 아래가 밀리지 않게
            <View style={s.focusSkeleton} />
          ) : (
            <>
              <Text style={type.t2}>{title}</Text>
              {card}
            </>
          )}
        </FadeUp>

        {/* 첫날(여행 중엔 오늘) 일정 — 시간 칸 폭 고정, 지난 곳은 흐리게, 다음 갈 곳만 빨강 */}
        {showPlan ? (
          <FadeUp index={1}>
            <Section title={phase === "PRE" ? "첫날 일정" : "오늘 일정"} onPress={p.onPressMyTrip}>
              <View style={s.plans}>
                {p.todaySchedules.slice(0, 4).map((it, i) => {
                    const st = states[i] ?? "later";
                    const now = st === "now";
                    return (
                      <View key={it.id} style={s.plan}>
                        <Text style={[type.t7, tabular, s.planTime, now ? s.red : null]}>{hhmm(it.time) || `${i + 1}`}</Text>
                        <Text style={[type.t5, s.planName, st === "done" ? s.done : now ? s.red : null]} numberOfLines={1}>
                          {it.activity || it.place_name}
                        </Text>
                        {now ? <Text style={[type.t7, s.red]}>다음</Text> : null}
                      </View>
                    );
                })}
                {p.todaySchedules.length > 4 ? <Text style={type.t7}>외 {p.todaySchedules.length - 4}곳</Text> : null}
              </View>
            </Section>
          </FadeUp>
        ) : null}

        {/* 작은 칸 2×2(여행 도시 기준). 떠나기 전·여행 없음: 환율·날씨 / 번역·여행 경보.
            여행 중: 번역·긴급 연락처 / 날씨·여행 경보 — 와이어프레임 메모(2026-12-19): 여행 중에 환율을 보면 돈 생각이 나서,
            그 자리엔 현지에서 바로 쓰는 번역·긴급 연락처를 올림(환율 상세는 홈 칸에서만 빠짐) */}
        <FadeUp index={2} style={[s.gutter, s.tools]}>
          {phase === "ONGOING" && trip ? (
            <>
              <View style={s.row}>
                {translateCell}
                <StatCell label="긴급 연락처" value="전화하기" icon="call-outline" iconColor={colors.danger} onPress={p.onPressEmergency} />
              </View>
              <View style={s.row}>
                {weatherCell}
                {alertCell}
              </View>
            </>
          ) : (
            <>
              <View style={s.row}>
                <StatCell
                  label="환율 100엔"
                  value={p.exchangeRate !== null ? `${Math.round(p.exchangeRate)}원` : "—"}
                  failed={p.exchangeRate === null && !!p.exchangeRateFailed}
                  icon="cash-outline"
                  iconColor={tones.green.fg}
                  onPress={p.onPressExchange}
                />
                {weatherCell}
              </View>
              <View style={s.row}>
                {translateCell}
                {alertCell}
              </View>
            </>
          )}
        </FadeUp>

        {/* 여기부터 표현 층(56) — 여행자 사진 → 가볼 곳 */}
        {photos.length ? (
          <FadeUp index={3}>
            <Section space="chapter" large title="여행자들의 사진" onPress={p.onPressTaviTalk}>
              <PhotoStrip
                items={photos.slice(0, 12).map((post) => ({ key: String(post.id), uri: post.image_urls![0], onPress: () => p.onPressTaviTalkPost(post.id) }))}
              />
            </Section>
          </FadeUp>
        ) : null}

        {trip ? (
          <FadeUp index={4}>
            <Section space={photos.length ? "block" : "chapter"} large title={`${cityLabel}에서 가볼 곳`} onPress={openMore}>
              <PhotoTileRow>
                {tiles.map((pl) => (
                  <PhotoTile
                    key={pl.id}
                    uri={pl.thumbnail_url}
                    category={pl.category}
                    title={pl.name_ko || pl.name}
                    sub={PLACE_CATEGORY_LABEL[pl.category ?? ""] ?? undefined}
                    onPress={() => openPlace(pl)}
                  />
                ))}
              </PhotoTileRow>
            </Section>
          </FadeUp>
        ) : !p.tripLoading && !p.tripLoadFailed ? (
          // 여행이 없으면 가볼 곳 대신 도시 사진 — 누르면 그 도시로 여행 만들기
          <FadeUp index={4}>
            <Section space={photos.length ? "block" : "chapter"} large title="이맘때 가기 좋은 도시">
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.cities}>
                {season.map(({ city, title: cityTitle }) => (
                  <PhotoCard key={city} style={s.cityCard} ratio={4 / 5} image={CITY_META[city].image} title={cityTitle} onPress={() => p.onPressCity(city)} />
                ))}
              </ScrollView>
            </Section>
          </FadeUp>
        ) : null}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  gutter: { paddingHorizontal: kit.gutter },
  // 강조 카드: 2px 레드 테두리 — 화면에서 단 하나뿐인 테두리 칸이라 다른 칸(회색 면)과 섞이지 않음
  focus: { marginTop: spacing.sm, padding: spacing.lg, borderWidth: 2, borderColor: colors.primary, borderRadius: corner.card },
  focusLine: { marginTop: spacing.xs },
  focusMeta: { marginTop: spacing.xs },
  focusBtn: { marginTop: spacing.md },
  focusSkeleton: { height: 220, borderRadius: corner.card, backgroundColor: ui.tint },
  plans: { paddingHorizontal: kit.gutter, gap: spacing.md },
  plan: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  planTime: { width: 48 },
  planName: { flex: 1 },
  red: { color: colors.primary },
  done: { color: kit.text3 },
  // 숫자 줄(t4) 높이를 그대로 차지 — 한 칸만 실패해도 옆 칸·아래 줄과 높이가 같게
  failed: { color: kit.text3, minHeight: type.t4.lineHeight, textAlignVertical: "center" },
  tools: { marginTop: rhythm.block, gap: spacing.sm },
  row: { flexDirection: "row", gap: spacing.sm },
  cell: { padding: spacing.md, gap: spacing.xs, borderWidth: 1, borderColor: ui.line, borderRadius: corner.card },
  cellHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  cityCard: { width: 200 }, // 예전 홈과 같은 폭(4:5 도시 사진)
  cities: { gap: spacing.md, paddingHorizontal: kit.gutter },
});
