import React from "react";
import { SubTop, Press } from "@/components/kit";
import { View, FlatList, StyleSheet, ActivityIndicator } from "react-native";
import Text from "@/components/ui/Text";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { CommunityStackParamList } from "@/navigation/CommunityStackNavigator";
import { layout, colors, spacing, radius } from "@/styles";
import { fine, iconSize, tabular, text, ui } from "@/styles/foundation";
import { formatCount } from "@/utils/format";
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

// 국내 앱다움(사용자 #284) 밀도 — 예전엔 줄 하나가 [게시판 칩·날짜] / 제목 / [하트·댓글·조회] 세 층 + 28 순위 상자 + 오른쪽 화살표라
// 한 화면에 6줄 남짓. 니루톡 글 줄(FeedRow, talk-dense)처럼 제목 → [게시판 라벨 · 날짜 · 개수] 두 층, 순위는 상자 없이 숫자만(1~3 빨강,
// 애니 성지 목록과 같은 방식), 개수는 formatCount(1,234·1.2만).
function HotPostItem({ post, rank, onPress }: { post: Post; rank: number; onPress: () => void }) {
  const isTop3 = rank <= 3;
  const views = post.views ?? 0;
  return (
    <Press style={styles.item} onPress={onPress} scaleTo={0.99} pressedBg={ui.press}>
      <Text style={[styles.rankText, isTop3 && styles.rankTextTop]}>{rank}</Text>

      <View style={styles.itemBody}>
        <Text style={[text.t6, styles.title]} numberOfLines={2}>{post.title}</Text>

        <View style={styles.metaRow}>
          {post.category ? (
            <View style={styles.categoryChip}>
              <Text style={styles.categoryChipText}>{getCategoryLabel(post.category)}</Text>
            </View>
          ) : null}
          <Text style={[text.t8, styles.date]}>{formatDate(post.created_at)}</Text>
          <View style={styles.count} accessibilityLabel={`좋아요 ${post.likesCount}개`}>
            <Ionicons name="heart-outline" size={iconSize.s} color={ui.sub} />
            <Text style={[text.t8, tabular]}>{formatCount(post.likesCount)}</Text>
          </View>
          <View style={styles.count} accessibilityLabel={`댓글 ${post.commentsCount}개`}>
            <Ionicons name="chatbubble-outline" size={iconSize.s} color={ui.sub} />
            <Text style={[text.t8, tabular]}>{formatCount(post.commentsCount)}</Text>
          </View>
          <View style={styles.count} accessibilityLabel={`조회 ${views}회`}>
            <Ionicons name="eye-outline" size={iconSize.s} color={ui.sub} />
            <Text style={[text.t8, tabular]}>{formatCount(views)}</Text>
          </View>
        </View>
      </View>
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
        <Ionicons name="flame" size={iconSize.s} color={colors.warning} />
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

  // 배너 — 안내 한 줄이라 글자 t8, 좌우는 글 줄과 같은 gutter
  banner: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    paddingHorizontal: ui.gutter,
    paddingVertical: spacing.sm,
    backgroundColor: ui.tint,
  },
  bannerText: { ...text.t8, flex: 1 },

  listContent: { paddingBottom: spacing.xl },

  // 줄 — 위아래 12→8, 구분선 1→hairline(FeedRow와 같은 값)
  item: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: ui.gutter,
    paddingVertical: spacing.sm,
    gap: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: ui.line,
    backgroundColor: ui.page,
  },

  // 순위 숫자 — 두 자리(30위)까지 폭 고정, 상자 없음
  rankText: { ...text.t5, ...tabular, width: spacing.xl, textAlign: "center", color: ui.sub },
  rankTextTop: { color: ui.red },

  itemBody: { flex: 1, gap: spacing.xxs },

  title: { color: ui.ink, fontWeight: text.t5.fontWeight },

  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },
  categoryChip: {
    backgroundColor: ui.tint,
    paddingHorizontal: spacing.xs + spacing.xxs,
    paddingVertical: 1,
    borderRadius: radius.xs,
  },
  categoryChipText: { ...fine.note, fontWeight: text.t1.fontWeight, color: ui.body }, // FeedRow 게시판 라벨과 같은 11/700
  date: { marginRight: spacing.xxs },
  count: { flexDirection: "row", alignItems: "center", gap: spacing.xxs },
});
