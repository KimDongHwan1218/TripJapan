import React from "react";
import { SubTop, Press, kit, type } from "@/components/kit";
import { View, FlatList, StyleSheet } from "react-native";
import Text from "@/components/ui/Text";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { CommunityStackParamList } from "@/navigation/CommunityStackNavigator";
import { layout, colors, spacing, radius } from "@/styles";
import { iconSize } from "@/styles/foundation";
import Spinner from "@/components/ui/Spinner";
import { useCachedQuery } from "@/hooks/useCachedQuery";
import { getCategoryLabel } from "./utils/postSelectors";
import type { Post } from "@/contexts/CommunityContext";
import EmptyState from "@/components/ui/EmptyState";
import { parseServerTime } from "@/domain/serverTime";
import { hotPosts } from "@/services/community";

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
          <Ionicons name="heart" size={iconSize.s} color={colors.primary} />
          <Text style={styles.metaNum}>{post.likesCount}</Text>
          <Ionicons name="chatbubble-ellipses-outline" size={iconSize.s} color={colors.neutral500} />
          <Text style={styles.metaNum}>{post.commentsCount}</Text>
          <Ionicons name="eye-outline" size={iconSize.s} color={colors.neutral500} />
          <Text style={styles.metaNum}>{post.views ?? 0}</Text>
        </View>
      </View>

      <Ionicons name="chevron-forward" size={iconSize.s} color={colors.neutral300} />
    </Press>
  );
}

// 순위는 서버가 매김(GET /community/posts/hot — 최근 7일 글을 좋아요·댓글·조회로, 반응 없는 글은 뺌, 서버 #142).
// 예전엔 앱이 이미 받아 둔 글 몇 페이지(getPosts('전체'))로만 순위를 매겨 오래된 글이 계속 1위였음(20회차)
function fetchHotPosts(): Promise<Post[]> {
  return hotPosts({ days: 7, limit: 30 });
}

export default function HotPostsScreen() {
  const navigation = useNavigation<NavProp>();
  const { data, loading, error, refresh } = useCachedQuery("community-hot", fetchHotPosts);
  const hotPosts = data ?? [];

  return (
    <View style={styles.container}>
      <SubTop title="실시간 인기글" background={colors.surface} />

      <View style={styles.banner}>
        <Ionicons name="flame" size={iconSize.m} color={colors.warning} />
        <Text style={styles.bannerText}>최근 7일 글을 좋아요 · 댓글 · 조회수로 매겼어요</Text>
      </View>

      {loading && !data ? (
        <View style={styles.loading}>
          <Spinner />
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
  loading: { alignItems: "center", marginTop: 80 }, // 배너 아래 첫 화면 가운데쯤(배치 값, 토큰 없음)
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
  bannerText: { ...type.t8, fontWeight: type.t6.fontWeight, flex: 1 }, // 12 보통 굵기 그대로(t8 굵기 600만 덮음)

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

  // 순위 칸 28 — 숫자 한두 자리가 들어가는 고정 칸(배치 값)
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
  rankText: { ...type.t6, fontWeight: type.t4.fontWeight, color: colors.textTertiary },
  rankTextTop: { color: colors.primary },

  itemBody: { flex: 1, gap: spacing.sm },

  itemTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  categoryChip: {
    backgroundColor: colors.neutral100,
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.xxs,
    borderRadius: radius.xs,
  },
  categoryChipText: { ...type.t8 },

  // 날짜는 읽는 글자라 t7 기본색(textTertiary, 4.5:1) — neutral300은 흰 바탕에서 너무 연했음(DESIGN 글자색 기준)
  date: { ...type.t7 },

  title: { ...type.t6, fontWeight: type.t5.fontWeight, color: colors.textPrimary },

  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },
  metaNum: { ...type.t8, marginRight: spacing.xs },

});
