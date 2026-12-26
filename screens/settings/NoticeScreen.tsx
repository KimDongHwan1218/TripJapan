import React, { useEffect, useRef, useState } from "react";
import { View, FlatList, StyleSheet, RefreshControl } from "react-native";
import Text from "@/components/ui/Text";
import { Ionicons } from "@expo/vector-icons";
import { SubTop, Press, kit, type } from "@/components/kit";
import { ui, iconSize, tabular } from "@/styles/foundation";
import { layout, spacing, colors, radius } from "@/styles";
import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { SettingsStackParamList } from "@/navigation/SettingsStackNavigator";
import { ENV } from "@/config/env";
import EmptyState from "@/components/ui/EmptyState";
import Spinner from "@/components/ui/Spinner";
import { useToast } from "@/contexts/ToastContext";

type NavigationProp = NativeStackNavigationProp<SettingsStackParamList, "NoticeScreen">;

type Notice = {
  id: string;
  title: string;
  createdAt: string;
  isNew?: boolean;
};

// 공지 날짜 → [연, 월, 일]. 예전엔 new Date(...).toLocaleDateString만 썼는데, Date가 못 읽는 값(빈 값·
// 서버 created_at 형식이 기기 JS 엔진과 안 맞을 때)은 throw 없이 Invalid Date가 돼 try/catch를 지나
// 화면에 'Invalid Date'가 그대로 찍혔음(2026-12-20 버그 찾기). Hermes Intl 출력 차이도 피하려고 직접 조립,
// 못 읽으면 문자열 앞 YYYY-MM-DD를 쓰고 그것도 없으면 날짜를 안 보여 줌
export function noticeDateParts(dateStr?: string | null): [number, number, number] | null {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  if (!Number.isNaN(d.getTime())) return [d.getFullYear(), d.getMonth() + 1, d.getDate()];
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateStr);
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}

function formatDate(dateStr: string) {
  const p = noticeDateParts(dateStr);
  if (!p) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${p[0]}.${pad(p[1])}.${pad(p[2])}`;
}

export default function NoticeScreen() {
  const navigation = useNavigation<NavigationProp>();
  const [notices, setNotices] = useState<Notice[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [error, setError] = useState(false);
  const { showToast } = useToast();

  // 예전엔 서버 실패·0건이면 가짜 공지(MOCK, "이용약관 개정 안내" NEW)를 보여 줬음 — 눌러도 상세를 못 불러옴(2026-12-02 코드 리뷰).
  // 실패는 오류+다시 시도, 0건은 빈 상태로
  // 요청 번호 — 로딩 중 '다시 시도'를 누르면 요청이 두 개 뜨는데, 늦게 온 앞 요청의 실패가 뒤 요청의 성공을 덮지 않게
  const reqId = useRef(0);
  async function fetchNotices(isRefresh = false) {
    const id = ++reqId.current;
    try {
      const res = await fetch(`${ENV.API_BASE_URL}/notices`);
      if (!res.ok) throw new Error(String(res.status));
      const data = await res.json();
      if (id !== reqId.current) return;
      setNotices(Array.isArray(data) ? data : []);
      setError(false);
    } catch {
      if (id !== reqId.current) return;
      setError(true);
      // 목록이 이미 있을 때 당겨서 새로고침이 실패하면 옛 목록 그대로 아무 말이 없어 최신인 줄 알았음(54회차 버그 찾기) → 알려 줌
      if (isRefresh) showToast("공지사항을 새로 불러오지 못했어요", "error");
    } finally {
      if (id === reqId.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }

  function retry() {
    setLoading(true);
    fetchNotices();
  }

  useEffect(() => {
    fetchNotices();
    // 화면을 떠나면 요청 번호를 올려 늦게 온 응답을 버림 — reqId는 겹친 요청만 막아서, 당겨서 새로고침 뒤 바로 뒤로 가면
    // 실패 응답이 다른 화면 위에 "새로 불러오지 못했어요" 토스트를 띄웠음(2026-12-26 코드 리뷰)
    return () => {
      reqId.current++;
    };
  }, []);

  function handleRefresh() {
    setRefreshing(true);
    fetchNotices(true);
  }

  return (
    <View style={styles.container}>
      <SubTop title="공지사항" background={ui.page} />

      {loading ? (
        // 예전엔 기본 스피너만 — 잠든 서버(30~60초, 최대 90초 제한)에서 '다시 시도' 없이 돌기만 했음(25차 버그 찾기).
        // 다른 화면처럼 Spinner onRetry(8초 뒤 다시 불러오기)
        <View style={styles.center}>
          <Spinner onRetry={retry} />
        </View>
      ) : error && notices.length === 0 ? (
        <EmptyState
          icon="alert-circle-outline"
          title="공지사항을 불러오지 못했어요"
          description="네트워크 상태를 확인하고 다시 시도해주세요."
          actionLabel="다시 시도"
          onAction={retry}
        />
      ) : (
        <FlatList
          data={notices}
          keyExtractor={(item) => item.id}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor={colors.primary}
            />
          }
          contentContainerStyle={notices.length === 0 ? styles.emptyContainer : styles.list}
          ItemSeparatorComponent={() => <View style={styles.divider} />}
          ListEmptyComponent={
            <EmptyState icon="megaphone-outline" title="아직 공지가 없어요" description="새로운 소식이 생기면 알려드릴게요" />
          }
          renderItem={({ item }) => (
            // 디자인 다듬기(2026-12-24): TouchableOpacity(흐려지기만) → kit Press(다른 줄 목록과 같은 눌림 + 회색 바탕).
            // 눌림 바탕이 화면 끝까지 차도록 좌우 여백은 목록이 아니라 줄 안에 둠
            <Press
              onPress={() => navigation.navigate("NoticeDetailScreen", { notice: item })}
              scaleTo={0.985}
              pressedBg={kit.press}
              style={styles.item}
              accessibilityLabel={item.isNew ? `새 글, ${item.title}` : item.title}
            >
              <View style={styles.itemContent}>
                <Text style={styles.itemTitle} numberOfLines={2}>
                  {item.title}
                </Text>
                {/* NEW를 제목 앞에 두면 두 줄 제목에서 배지가 가운데로 떠 첫 줄과 어긋났음 → 날짜 줄 끝으로.
                    빨강 채움(솔리드)은 화면당 하나 규칙(D2)이라 연한 면 + 빨강 글자(korean-app-feel 배지 weak) */}
                <View style={styles.metaRow}>
                  <Text style={styles.itemDate}>{formatDate(item.createdAt)}</Text>
                  {item.isNew && (
                    <View style={styles.newBadge}>
                      <Text style={styles.newBadgeText}>NEW</Text>
                    </View>
                  )}
                </View>
              </View>
              <Ionicons name="chevron-forward" size={iconSize.s} color={colors.neutral300} />
            </Press>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  // 디자인 루프 45회차: 회색 바탕 + 흰 띠 → 흰 바탕 줄 목록(알림 설정·내 정보 ⑧과 같은 L2 골격). 줄 사이 12 + 얇은 선
  container: { ...layout.screen, backgroundColor: ui.page },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  emptyContainer: { flex: 1 },

  // 줄 높이: 위아래 12 → 16(토스 줄 목록 간격, 손 숫자 → spacing 토큰). 좌우 여백은 줄 안(눌림 바탕 때문)
  item: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingVertical: spacing.lg,
    paddingHorizontal: kit.gutter,
  },
  itemContent: { flex: 1, gap: spacing.xs },
  itemTitle: type.t5,
  metaRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  // 날짜 숫자는 자릿수 폭 고정(tabular) — 12.08·11.30처럼 줄마다 날짜 길이가 흔들리지 않게
  itemDate: { ...type.t7, ...tabular, color: colors.textTertiary },

  newBadge: {
    backgroundColor: kit.redWeak,
    paddingHorizontal: spacing.xs + spacing.xxs,
    paddingVertical: spacing.xxs,
    borderRadius: radius.xs,
  },
  // 손 숫자 11/700 → t8(12/600) 단계, 색만 빨강
  newBadgeText: { ...type.t8, color: kit.red },

  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.borderSubtle, marginHorizontal: kit.gutter },
  list: { paddingBottom: spacing.xxxl },

});
