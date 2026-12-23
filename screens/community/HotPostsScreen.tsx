import React from "react";
import { SubTop, Press, kit, type } from "@/components/kit";
import { View, FlatList, StyleSheet, ActivityIndicator } from "react-native";
import Text from "@/components/ui/Text";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { CommunityStackParamList } from "@/navigation/CommunityStackNavigator";
import { layout, colors, spacing, radius } from "@/styles";
import { useCachedQuery } from "@/hooks/useCachedQuery";
import { ENV } from "@/config/env";
import { getCategoryLabel } from "./utils/postSelectors";
import type { Post } from "@/contexts/CommunityContext";
import EmptyState from "@/components/ui/EmptyState";
import { parseServerTime } from "@/domain/serverTime";
import { sessionFetch } from "@/utils/sessionFetch";

type NavProp = NativeStackNavigationProp<CommunityStackParamList>;

function formatDate(dateStr: string) {
  try {
    // 글 created_at은 시간대 없는 UTC — new Date로 읽으면 한국 폰에서 9시간 앞당겨져 오전 9시 전 글이 전날로 보임(domain/serverTime, 30차)
    const t = parseServerTime(dateStr);
    if (Number.isNaN(t)) return "";
    const d = new Date(t);
    return d.toLocaleDateString("ko-KR", { month: "2-digit", day: "2-digit" }).replace(". ", ".").replace(".", "");
  } catch {
    return "";
  }
}

function HotPostItem({ post, rank, onPress }: { post: Post; rank: number; onPress: () => void }) {
  const isTop3 = rank <= 3;
  return (
    <Press style={styles.item} onPress={onPress} scaleTo={0.985} pressedBg={kit.press}>
      {/* 순위 배지 */}
      <View style={[styles.rankBadge, isTop3 && styles.rankBadgeTop]}>
        <Text style={[styles.rankText, isTop3 && styles.rankTextTop]}>{rank}</Text>
      </View>

      {/* 본문 */}
      <View style={styles.itemBody}>
        <View style={styles.itemTopRow}>
          {post.category ? (
            <View style={styles.categoryChip}>
              <Text style={styles.categoryChipText}>
                {getCategoryLabel(post.category)}
              </Text>
            </View>
          ) : null}
          <Text style={styles.date}>{formatDate(post.created_at)}</Text>
        </View>

        <Text style={styles.title} numberOfLines={2}>{post.title}</Text>

        <View style={styles.metaRow}>
          <Ionicons name="heart" size={16} color={colors.primary} />
          <Text style={styles.metaNum}>{post.likesCount}</Text>
          <Ionicons name="chatbubble-ellipses-outline" size={16} color={colors.neutral500} />
          <Text style={styles.metaNum}>{post.commentsCount}</Text>
          <Ionicons name="eye-outline" size={16} color={colors.neutral500} />
          <Text style={styles.metaNum}>{post.views ?? 0}</Text>
        </View>
      </View>

      <Ionicons name="chevron-forward" size={16} color={colors.neutral300} />
    </Press>
  );
}

// 순위는 서버가 매김(GET /community/posts/hot — 최근 7일 글을 좋아요·댓글·조회로, 반응 없는 글은 뺌, 서버 #142).
// 예전엔 앱이 이미 받아 둔 글 몇 페이지(getPosts('전체'))로만 순위를 매겨 오래된 글이 계속 1위였음(20회차)
async function fetchHotPosts(): Promise<Post[]> {
  const res = await sessionFetch(`${ENV.API_BASE_URL}/community/posts/hot?days=7&limit=30`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data: any[] = await res.json();
  return data.map((p) => ({ ...p, likesCount: p.likes_count ?? 0, commentsCount: p.comments_count ?? 0 }));
}

export default function HotPostsScreen() {
  const navigation = useNavigation<NavProp>();
  const { data, loading, error, refresh } = useCachedQuery("community-hot", fetchHotPosts);
  const hotPosts = data ?? [];

  return (
    <View style={styles.container}>
      <SubTop title="실시간 인기글" background={colors.surface} />

      <View style={styles.banner}>
        <Ionicons name="flame" size={20} color={colors.warning} />
        <Text style={styles.bannerText}>최근 7일 글을 좋아요 · 댓글 · 조회수로 매겼어요</Text>
      </View>

      {loading && !data ? (
        <View style={styles.loading}>
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : error && !data ? (
        <EmptyState icon="cloud-offline-outline" title="인기글을 불러오지 못했어요" description="네트워크를 확인하고 다시 시도해 주세요" actionLabel="다시 시도" onAction={refresh} />
      ) : (
      <FlatList
        data={hotPosts}
        keyExtractor={(item) => item.id.toString()}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <EmptyState icon="flame-outline" title="아직 인기글이 없어요" description="좋아요와 댓글이 많은 글이 여기에 모여요" />
        }
        renderItem={({ item, index }) => (
          <HotPostItem
            post={item}
            rank={index + 1}
            onPress={() => navigation.navigate("PostDetailScreen", { postId: item.id })}
          />
        )}
      />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  loading: { alignItems: "center", marginTop: 80 },
  container: { ...layout.screen },

  // 배너
  banner: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    backgroundColor: colors.neutral100,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
  },
  bannerText: { fontSize: 12, color: colors.textTertiary, flex: 1 },

  listContent: { paddingBottom: spacing.xl },

  // 아이템
  item: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    gap: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
    backgroundColor: colors.surface,
  },

  rankBadge: {
    width: 28,
    height: 28,
    borderRadius: radius.xs,
    backgroundColor: colors.neutral100,
    justifyContent: "center",
    alignItems: "center",
    flexShrink: 0,
  },
  rankBadgeTop: { backgroundColor: colors.primarySoft },
  rankText: { fontSize: 14, fontWeight: "700", color: colors.textTertiary },
  rankTextTop: { color: colors.primary },

  itemBody: { flex: 1, gap: 8 },

  itemTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  categoryChip: {
    backgroundColor: colors.neutral100,
    paddingHorizontal: spacing.xs,
    paddingVertical: 2,
    borderRadius: radius.xs,
  },
  categoryChipText: { fontSize: 12, fontWeight: "600", color: colors.textTertiary },

  date: { ...type.t7, color: colors.neutral300 },

  title: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.textPrimary,
    lineHeight: 20,
  },

  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },
  metaNum: { fontSize: 12, fontWeight: "600", color: colors.textTertiary, marginRight: spacing.xs },

});
