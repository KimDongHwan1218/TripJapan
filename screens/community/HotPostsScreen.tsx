import React from "react";
import { SubTop, Button } from "@/components/kit";
import { View, FlatList, TouchableOpacity, StyleSheet, ActivityIndicator } from "react-native";
import Text from "@/components/ui/Text";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { CommunityStackParamList } from "@/navigation/CommunityStackNavigator";
import { layout, colors, spacing, radius, typography } from "@/styles";
import { useCachedQuery } from "@/hooks/useCachedQuery";
import { ENV } from "@/config/env";
import { getCategoryLabel } from "./utils/postSelectors";
import type { Post } from "@/contexts/CommunityContext";

type NavProp = NativeStackNavigationProp<CommunityStackParamList>;

function formatDate(dateStr: string) {
  try {
    const d = new Date(dateStr);
    return d.toLocaleDateString("ko-KR", { month: "2-digit", day: "2-digit" }).replace(". ", ".").replace(".", "");
  } catch {
    return "";
  }
}

function HotPostItem({ post, rank, onPress }: { post: Post; rank: number; onPress: () => void }) {
  const isTop3 = rank <= 3;
  return (
    <TouchableOpacity style={styles.item} onPress={onPress} activeOpacity={0.7}>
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
          <Ionicons name="chatbubble-ellipses" size={16} color={colors.neutral500} />
          <Text style={styles.metaNum}>{post.commentsCount}</Text>
          <Ionicons name="eye-outline" size={16} color={colors.neutral500} />
          <Text style={styles.metaNum}>{post.views ?? 0}</Text>
        </View>
      </View>

      <Ionicons name="chevron-forward" size={16} color={colors.neutral300} />
    </TouchableOpacity>
  );
}

// 순위는 서버가 매김(GET /community/posts/hot — 최근 7일 글을 좋아요·댓글·조회로, 반응 없는 글은 뺌, 서버 #142).
// 예전엔 앱이 이미 받아 둔 글 몇 페이지(getPosts('전체'))로만 순위를 매겨 오래된 글이 계속 1위였음(20회차)
async function fetchHotPosts(): Promise<Post[]> {
  const res = await fetch(`${ENV.API_BASE_URL}/community/posts/hot?days=7&limit=30`);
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
        <View style={styles.empty}>
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : error && !data ? (
        <View style={styles.empty}>
          <Ionicons name="cloud-offline-outline" size={44} color={colors.neutral300} />
          <Text style={styles.emptyTitle}>인기글을 불러오지 못했어요</Text>
          <Button label="다시 시도" onPress={refresh} />
        </View>
      ) : (
      <FlatList
        data={hotPosts}
        keyExtractor={(item) => item.id.toString()}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="flame-outline" size={44} color={colors.neutral300} />
            <Text style={styles.emptyTitle}>아직 인기글이 없어요</Text>
            <Text style={styles.emptyDesc}>게시글에 좋아요와 댓글을 남겨보세요!</Text>
          </View>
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

  date: { ...typography.caption, color: colors.neutral300 },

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

  // 빈 상태
  empty: {
    alignItems: "center",
    marginTop: 80,
    gap: spacing.sm,
  },
  emptyTitle: { fontSize: 16, fontWeight: "700", color: colors.textSecondary },
  emptyDesc: { fontSize: 12, color: colors.textTertiary },
});
