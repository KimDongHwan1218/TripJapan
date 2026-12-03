import React, { useEffect, useState } from "react";
import { View, FlatList, TouchableOpacity, StyleSheet, ActivityIndicator, RefreshControl } from "react-native";
import Text from "@/components/ui/Text";
import { Ionicons } from "@expo/vector-icons";
import { SubTop } from "@/components/kit";
import { layout, typography, spacing, colors, radius } from "@/styles";
import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { SettingsStackParamList } from "@/navigation/SettingsStackNavigator";
import { ENV } from "@/config/env";
import EmptyState from "@/components/ui/EmptyState";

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

  // 예전엔 서버 실패·0건이면 가짜 공지(MOCK, "이용약관 개정 안내" NEW)를 보여 줬음 — 눌러도 상세를 못 불러옴(2026-12-02 코드 리뷰).
  // 실패는 오류+다시 시도, 0건은 빈 상태로
  async function fetchNotices() {
    try {
      const res = await fetch(`${ENV.API_BASE_URL}/notices`);
      if (!res.ok) throw new Error(String(res.status));
      const data = await res.json();
      setNotices(Array.isArray(data) ? data : []);
      setError(false);
    } catch {
      setError(true);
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
    fetchNotices();
  }

  return (
    <View style={styles.container}>
      <SubTop title="공지사항" background={colors.background} />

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
          contentContainerStyle={notices.length === 0 ? styles.emptyContainer : undefined}
          ItemSeparatorComponent={() => <View style={styles.divider} />}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons name="megaphone-outline" size={48} color={colors.neutral300} />
              <Text style={styles.emptyTitle}>등록된 공지사항이 없어요</Text>
              <Text style={styles.emptyDesc}>새로운 소식이 생기면 알려드릴게요</Text>
            </View>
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
  container: { ...layout.screen },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  emptyContainer: { flex: 1 },

  item: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.surface,
  },
  itemContent: { flex: 1, gap: 8 },
  itemTitleRow: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  itemTitle: { ...typography.body, color: colors.textPrimary, flex: 1 },
  itemDate: { ...typography.caption, color: colors.textTertiary },

  newBadge: {
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.xs,
    paddingVertical: 2,
    borderRadius: radius.xs,
  },
  newBadgeText: { fontSize: 11, fontWeight: "700", color: colors.textWhite },

  divider: { height: 1, backgroundColor: colors.borderSubtle },

  empty: { flex: 1, justifyContent: "center", alignItems: "center", gap: spacing.sm },
  emptyTitle: { fontSize: 16, fontWeight: "600", color: colors.textSecondary, marginTop: spacing.sm },
  emptyDesc: { ...typography.caption, color: colors.textTertiary },
});
