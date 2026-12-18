import React, { useEffect, useState } from "react";
import { View, FlatList, TouchableOpacity, StyleSheet, ActivityIndicator, RefreshControl } from "react-native";
import Text from "@/components/ui/Text";
import { Ionicons } from "@expo/vector-icons";
import { SubTop, kit, type } from "@/components/kit";
import { ui } from "@/styles/foundation";
import { layout, spacing, colors, radius } from "@/styles";
import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { SettingsStackParamList } from "@/navigation/SettingsStackNavigator";
import { ENV } from "@/config/env";
import EmptyState from "@/components/ui/EmptyState";
import { useToast } from "@/contexts/ToastContext";

type NavigationProp = NativeStackNavigationProp<SettingsStackParamList, "NoticeScreen">;

type Notice = {
  id: string;
  title: string;
  createdAt: string;
  isNew?: boolean;
};

function formatDate(dateStr: string) {
  try {
    return new Date(dateStr).toLocaleDateString("ko-KR", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
  } catch {
    return dateStr;
  }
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
  async function fetchNotices(isRefresh = false) {
    try {
      const res = await fetch(`${ENV.API_BASE_URL}/notices`);
      if (!res.ok) throw new Error(String(res.status));
      const data = await res.json();
      setNotices(Array.isArray(data) ? data : []);
      setError(false);
    } catch {
      setError(true);
      // 목록이 이미 있을 때 당겨서 새로고침이 실패하면 옛 목록 그대로 아무 말이 없어 최신인 줄 알았음(54회차 버그 찾기) → 알려 줌
      if (isRefresh) showToast("공지사항을 새로 불러오지 못했어요", "error");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  function retry() {
    setLoading(true);
    fetchNotices();
  }

  useEffect(() => {
    fetchNotices();
  }, []);

  function handleRefresh() {
    setRefreshing(true);
    fetchNotices(true);
  }

  return (
    <View style={styles.container}>
      <SubTop title="공지사항" background={ui.page} />

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.primary} />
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
            <TouchableOpacity
              style={styles.item}
              activeOpacity={0.7}
              onPress={() =>
                navigation.navigate("NoticeDetailScreen", { notice: item })
              }
            >
              <View style={styles.itemContent}>
                <View style={styles.itemTitleRow}>
                  {item.isNew && (
                    <View style={styles.newBadge}>
                      <Text style={styles.newBadgeText}>NEW</Text>
                    </View>
                  )}
                  <Text style={styles.itemTitle} numberOfLines={2}>
                    {item.title}
                  </Text>
                </View>
                <Text style={styles.itemDate}>{formatDate(item.createdAt)}</Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={colors.neutral300} />
            </TouchableOpacity>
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

  item: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
  },
  itemContent: { flex: 1, gap: 4 },
  itemTitleRow: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  itemTitle: { ...type.t5, flex: 1 },
  itemDate: { ...type.t7, color: colors.textTertiary },

  newBadge: {
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.xs,
    paddingVertical: 2,
    borderRadius: radius.xs,
  },
  newBadgeText: { fontSize: 11, fontWeight: "700", color: colors.textWhite },

  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.borderSubtle },
  list: { paddingHorizontal: kit.gutter },

});
