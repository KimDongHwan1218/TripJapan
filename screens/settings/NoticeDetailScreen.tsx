import React, { useEffect, useState } from "react";
import { View, ScrollView, ActivityIndicator, StyleSheet } from "react-native";
import Text from "@/components/ui/Text";
import { SubTop } from "@/components/kit";
import { layout, typography, spacing, colors } from "@/styles";
import { RouteProp, useRoute } from "@react-navigation/native";
import { SettingsStackParamList } from "@/navigation/SettingsStackNavigator";
import { ENV } from "@/config/env";
import EmptyState from "@/components/ui/EmptyState";

type RouteProps = RouteProp<SettingsStackParamList, "NoticeDetailScreen">;

export default function NoticeDetailScreen() {
  const { params } = useRoute<RouteProps>();
  const { notice } = params;

  const [content, setContent] = useState(notice.content ?? "");
  const [loading, setLoading] = useState(!notice.content);
  // 실패를 본문 글자('내용을 불러올 수 없어요.')로 넣어 다시 시도할 길이 없었음(21회차 점검표) → 오류 상태 + 다시 시도
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (notice.content) return;
    let alive = true;
    setLoading(true);
    setFailed(false);
    (async () => {
      try {
        const res = await fetch(`${ENV.API_BASE_URL}/notices/${notice.id}`);
        if (!res.ok) throw new Error(String(res.status));
        const data = await res.json();
        if (!alive) return;
        if (data.content) setContent(data.content);
        else setFailed(true);
      } catch {
        if (alive) setFailed(true);
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [notice.id, notice.content, attempt]);

  return (
    <View style={layout.screen}>
      <SubTop title="공지사항" background={colors.background} />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.title}>{notice.title}</Text>
        {notice.createdAt ? (
          <Text style={styles.date}>
            {new Date(notice.createdAt).toLocaleDateString("ko-KR", {
              year: "numeric",
              month: "long",
              day: "numeric",
            })}
          </Text>
        ) : null}
        <View style={styles.divider} />
        {loading ? (
          <ActivityIndicator color={colors.primary} />
        ) : failed ? (
          <EmptyState title="내용을 불러오지 못했어요" description="잠시 후 다시 시도해 주세요" actionLabel="다시 시도" onAction={() => setAttempt((n) => n + 1)} />
        ) : (
          <Text style={styles.body}>{content}</Text>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: spacing.lg,
    paddingBottom: 48,
  },
  title: {
    fontSize: 18,
    fontWeight: "700",
    color: colors.textPrimary,
    lineHeight: 26,
  },
  date: {
    ...typography.caption,
    color: colors.textTertiary,
    marginTop: spacing.xs,
  },
  divider: {
    height: 1,
    backgroundColor: colors.borderSubtle,
    marginVertical: spacing.lg,
  },
  body: {
    fontSize: 14,
    color: colors.textSecondary,
    lineHeight: 20,
  },
});
