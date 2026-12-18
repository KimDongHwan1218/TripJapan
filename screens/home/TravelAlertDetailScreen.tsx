import React, { useCallback, useEffect, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { openLink } from "@/utils/openLink";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import Text from "@/components/ui/Text";
import Spinner from "@/components/ui/Spinner";
import EmptyState from "@/components/ui/EmptyState";
import { kit, ListRow, Press, Section, SubTop, type } from "@/components/kit";
import { colors } from "@/styles";
import { ENV } from "@/config/env";
import { useTrip } from "@/contexts/TripContext";
import { getCityLabel } from "@/constants/cities";

// 여행 경보 — 정보 구조(2026-12-03, docs/research/ia-audit.md 여행 경보 목록·상세).
// 예전: 목록(제목에 단계·지역이 묻힌 문자열) → 눌러서 상세(본문) 2단. 항목은 보통 0~1개라 한 번 더 누르는 게 낭비였고,
// 비어 있으면 "발령 중인 일본 여행경보가 없습니다." 한 줄뿐 — 정작 알고 싶은 "가도 되나"에 답하지 않았음.
// 지금: ① 상태 한 줄(가장 큼) ② 경보마다 본문을 같은 화면에서 펼침 ③ 위급할 때 영사콜센터 전화.
// TravelAlertItem 화면(본문만 따로 보던 상세)은 이 화면에 흡수해 삭제.

export type AlertItem = { id: string; title: string; date: string; content: string };

// 받침 있으면 a, 없으면 b(유후인은 / 도쿄는) — 도시 이름 16개 중 받침 있는 곳이 있어서
const josa = (w: string, a: string, b: string) => {
  const c = w.charCodeAt(w.length - 1) - 0xac00;
  return w + (c >= 0 && c <= 11171 && c % 28 ? a : b);
};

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
  const cityHit = !!cityKo && alerts.some((a) => `${a.title} ${a.content}`.includes(cityKo));

  const load = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const res = await fetch(`${ENV.API_BASE_URL}/travel-alerts/japan`);
      if (!res.ok) throw new Error(`여행경보 조회 실패: ${res.status}`);
      const data: AlertItem[] = await res.json();
      setAlerts(data);
      if (data.length === 1) setOpen(data[0].id); // 하나뿐이면 바로 펼침
    } catch (err) {
      console.error("[TravelAlertDetailScreen] 여행경보 조회 실패", err);
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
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
              <Ionicons name={alerts.length ? "warning" : "shield-checkmark"} size={24} color={alerts.length ? kit.red : kit.text2} />
            </View>
            <Text style={[type.t3, { marginTop: 16 }]}>{alerts.length ? `일본에 여행 경보 ${alerts.length}건이 있어요` : "지금 일본엔 여행 경보가 없어요"}</Text>
            {/* 내 도시가 경보에 나오면 빨강 한 줄(이 화면의 유일한 빨강 글자), 아니면 회색 설명 */}
            <Text style={[type.t6, { marginTop: 4 }, alerts.length && cityHit ? styles.hit : null]}>
              {!alerts.length
                ? "외교부 해외안전여행 기준이에요. 경보가 생기면 여기에 바로 보여요."
                : !cityKo
                  ? "대개 일부 지역만이에요. 아래에서 지역을 확인해 주세요."
                  : cityHit
                    ? `내 여행 도시 ${josa(cityKo, "이", "가")} 경보 내용에 있어요. 아래를 꼭 읽어 주세요.`
                    : `내 여행 도시 ${josa(cityKo, "은", "는")} 경보 내용에 나오지 않아요.`}
            </Text>
          </View>

          {/* ② 경보 — 같은 화면에서 펼쳐 읽기 */}
          {alerts.length ? (
            <Section title="발령 중인 경보" space="block">
              {alerts.map((a) => {
                const on = open === a.id;
                return (
                  <View key={a.id}>
                    <Press onPress={() => setOpen(on ? null : a.id)} scaleTo={0.985} pressedBg={kit.press} style={styles.alertRow} accessibilityLabel={`${a.title} ${on ? "접기" : "펼치기"}`}>
                      <View style={{ flex: 1 }}>
                        <Text style={type.t5}>{a.title}</Text>
                        {a.date ? <Text style={type.t7}>{a.date}</Text> : null}
                      </View>
                      <Ionicons name={on ? "chevron-up" : "chevron-down"} size={18} color={kit.text3} />
                    </Press>
                    {on ? <Text style={[type.t6, styles.body]}>{a.content}</Text> : null}
                  </View>
                );
              })}
            </Section>
          ) : null}

          {/* ③ 위급할 때 */}
          <Section title="위급할 때" space="chapter">
            <ListRow title={CONSULAR.label} sub={`${CONSULAR.number} · 24시간`} right={<Ionicons name="call" size={20} color={kit.text1} />} onPress={call} />
          </Section>
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  center: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: kit.gutter },
  content: { paddingBottom: 48 },
  head: { paddingHorizontal: kit.gutter, paddingTop: 24 },
  badge: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center" },
  alertRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: kit.gutter, paddingVertical: 14 },
  hit: { color: kit.red, fontWeight: type.t5.fontWeight },
  body: { paddingHorizontal: kit.gutter, paddingBottom: 16, color: kit.text2 },
});
