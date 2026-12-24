import React, { useCallback, useEffect, useRef, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { openLink } from "@/utils/openLink";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import Text from "@/components/ui/Text";
import Spinner from "@/components/ui/Spinner";
import EmptyState from "@/components/ui/EmptyState";
import { kit, ListRow, Press, Section, SubTop, type } from "@/components/kit";
import { colors } from "@/styles";
import { spacing } from "@/styles/spacing";
import { corner, iconSize, rhythm, ui } from "@/styles/foundation";
import { ENV } from "@/config/env";
import { useTrip } from "@/contexts/TripContext";
import { getCityLabel } from "@/constants/cities";
import { cityInAlerts, josa } from "@/domain/travelAlert";

// 여행 경보 — 정보 구조(2026-12-03, docs/research/ia-audit.md 여행 경보 목록·상세).
// 예전: 목록(제목에 단계·지역이 묻힌 문자열) → 눌러서 상세(본문) 2단. 항목은 보통 0~1개라 한 번 더 누르는 게 낭비였고,
// 비어 있으면 "발령 중인 일본 여행경보가 없습니다." 한 줄뿐 — 정작 알고 싶은 "가도 되나"에 답하지 않았음.
// 지금: ① 상태 한 줄(가장 큼) ② 경보마다 본문을 같은 화면에서 펼침 ③ 위급할 때 영사콜센터 전화.
// TravelAlertItem 화면(본문만 따로 보던 상세)은 이 화면에 흡수해 삭제.

export type AlertItem = { id: string; title: string; date: string; content: string };

const CONSULAR = { label: "외교부 영사콜센터", number: "+82-2-3210-0404" }; // EmergencyContactsScreen과 같은 번호

export default function TravelAlertDetailScreen() {
  const navigation = useNavigation();
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  // "내 여행 도시가 들어 있는지 아래에서 확인해 주세요" — 사용자에게 본문을 읽게 떠넘기던 것(49회차 디자인 루프, L5 도구는 답이 맨 위).
  // 경보 제목·본문에 내 도시 이름이 나오는지만 앱이 대신 봄. '안전하다'고 단정하지 않고 '본문에 나오지 않아요'까지만 말함
  // (경보 지역은 현·원전 반경처럼 적혀서 도시 이름으로 다 잡히지 않을 수 있음).
  const { activeTrip } = useTrip();
  const cityKo = getCityLabel(activeTrip?.city);
  // 판정은 domain/travelAlert — 50회차: 도시 '나라'가 '우리나라'에 걸리던 것, 본문 없는 경보로 '안 나와요' 안심시키던 것
  const cityCheck = cityKo ? cityInAlerts(alerts, cityKo) : "unknown";
  const cityHit = cityCheck === "hit";

  // 서버가 자고 있으면(콜드스타트 30~60초) 8초 뒤 스피너의 "다시 시도"를 누르게 돼 요청이 두 개 겹침.
  // 예전엔 늦게 끝난 쪽이 무조건 덮어써서, 새 요청이 경보를 받아 그린 뒤 먼저 보낸 요청이 실패로 끝나면
  // 화면이 "불러오지 못했어요"로 바뀌었음. 화면을 나간 뒤 끝난 요청도 상태를 건드렸음 → 마지막 요청만 반영(2026-12-20 버그 찾기 9차)
  const reqId = useRef(0);
  const load = useCallback(async () => {
    const id = ++reqId.current;
    setLoading(true);
    setError(false);
    try {
      const res = await fetch(`${ENV.API_BASE_URL}/travel-alerts/japan`);
      if (!res.ok) throw new Error(`여행경보 조회 실패: ${res.status}`);
      const data: AlertItem[] = await res.json();
      if (id !== reqId.current) return;
      setAlerts(data);
      if (data.length === 1) setOpen(data[0].id); // 하나뿐이면 바로 펼침
    } catch (err) {
      if (id !== reqId.current) return;
      console.error("[TravelAlertDetailScreen] 여행경보 조회 실패", err);
      setError(true);
    } finally {
      if (id === reqId.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    return () => {
      reqId.current++; // 나간 뒤 끝난 응답은 버림
    };
  }, [load]);

  const call = () => openLink(`tel:${CONSULAR.number}`, `이 기기에서는 전화를 걸 수 없어요. ${CONSULAR.number} 로 걸어 주세요.`);

  return (
    <View style={styles.screen}>
      <SubTop onBack={() => navigation.goBack()} title="여행 경보" background={colors.surface} />
      {error ? (
        <View style={styles.center}>
          <EmptyState icon="alert-circle-outline" title="여행 경보를 불러오지 못했어요" description="네트워크 상태를 확인하고 다시 시도해 주세요." actionLabel="다시 시도" onAction={load} />
        </View>
      ) : loading ? (
        <View style={styles.center}>
          <Spinner onRetry={load} />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          {/* ① 상태 한 줄 */}
          <View style={styles.head}>
            <View style={[styles.badge, { backgroundColor: alerts.length ? kit.redWeak : colors.neutral100 }]}>
              <Ionicons name={alerts.length ? "warning" : "shield-checkmark"} size={iconSize.l} color={alerts.length ? kit.red : kit.text2} />
            </View>
            <Text style={[type.t3, styles.headTitle]}>{alerts.length ? `일본에 여행 경보 ${alerts.length}건이 있어요` : "지금 일본엔 여행 경보가 없어요"}</Text>
            {/* 내 도시가 경보에 나오면 빨강 한 줄(이 화면의 유일한 빨강 글자), 아니면 회색 설명 */}
            <Text style={[type.t6, styles.headSub, alerts.length && cityHit ? styles.hit : null]}>
              {!alerts.length
                ? "외교부 해외안전여행 기준이에요. 경보가 생기면 여기에 바로 보여요."
                : !cityKo || cityCheck === "unknown"
                  ? "대개 일부 지역만이에요. 아래에서 지역을 확인해 주세요."
                  : cityHit
                    ? `내 여행 도시 ${josa(cityKo, "이", "가")} 경보 내용에 있어요. 아래를 꼭 읽어 주세요.`
                    : `내 여행 도시 ${josa(cityKo, "은", "는")} 경보 내용에 나오지 않아요.`}
            </Text>
          </View>

          {/* ② 경보 — 같은 화면에서 펼쳐 읽기 */}
          {alerts.length ? (
            <Section title="발령 중인 경보" space="block">
              {alerts.map((a, i) => {
                const on = open === a.id;
                return (
                  // 경보가 둘 이상이면 줄 사이 구분선(목록 줄 모양) — 예전엔 펼친 본문과 다음 제목이 이어 붙어 어디서 끊기는지 몰랐음
                  <View key={a.id}>
                    {i > 0 ? <View style={styles.divider} /> : null}
                    <Press onPress={() => setOpen(on ? null : a.id)} scaleTo={0.985} pressedBg={kit.press} style={styles.alertRow} accessibilityLabel={`${a.title} ${on ? "접기" : "펼치기"}`}>
                      <View style={styles.alertMain}>
                        <Text style={type.t5}>{a.title}</Text>
                        {a.date ? <Text style={type.t7}>{a.date}</Text> : null}
                      </View>
                      <Ionicons name={on ? "chevron-up" : "chevron-down"} size={iconSize.s} color={kit.text3} />
                    </Press>
                    {/* 본문은 연한 면 위에 — 제목 줄(누르는 곳)과 읽을 글이 한눈에 갈림(토스 펼침 목록식) */}
                    {on ? (
                      <View style={styles.bodyBox}>
                        <Text style={[type.t6, styles.body]}>{a.content}</Text>
                      </View>
                    ) : null}
                  </View>
                );
              })}
            </Section>
          ) : null}

          {/* ③ 위급할 때 */}
          <Section title="위급할 때" space="chapter">
            <ListRow title={CONSULAR.label} sub={`${CONSULAR.number} · 24시간`} right={<Ionicons name="call" size={iconSize.m} color={kit.text1} />} onPress={call} />
          </Section>
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  center: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: kit.gutter },
  // 손으로 쓴 숫자(48·24·16·14·4)를 토큰으로 — 4 단위 간격(사용자 #284)
  content: { paddingBottom: spacing.xxxl },
  head: { paddingHorizontal: kit.gutter, paddingTop: rhythm.block },
  headTitle: { marginTop: spacing.lg },
  headSub: { marginTop: spacing.xs },
  badge: { width: spacing.xxxl, height: spacing.xxxl, borderRadius: corner.full, alignItems: "center", justifyContent: "center" },
  // kit ListRow와 같은 줄 높이(최소 64·위아래 12) — 예전 14 위아래라 아래 영사콜센터 줄과 높이가 달랐음
  alertRow: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingHorizontal: kit.gutter, paddingVertical: spacing.md, minHeight: 64 },
  alertMain: { flex: 1, gap: spacing.xxs },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: ui.line, marginHorizontal: kit.gutter },
  hit: { color: kit.red, fontWeight: type.t5.fontWeight },
  bodyBox: { marginHorizontal: kit.gutter, marginBottom: spacing.md, padding: spacing.lg, borderRadius: corner.card, backgroundColor: ui.tint },
  body: { color: kit.text2 },
});
