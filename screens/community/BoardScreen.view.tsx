import React, { memo, useCallback } from "react";
import { View, FlatList, StyleSheet, TouchableOpacity, RefreshControl, Image } from "react-native";
import Text from "@/components/ui/Text";
import Spinner from "@/components/ui/Spinner";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, spacing, radius } from "@/styles";
import { getCityLabel } from "@/constants/cities";
import type { Post } from "@/contexts/CommunityContext";
import BoardPromoBanner from "./components/BoardPromoBanner";

type Props = {
  board: { key: string; label: string };
  posts: Post[];
  loading: boolean;
  loadingMore: boolean;
  error: string | null;
  refreshing: boolean;
  onRefresh: () => void;
  onLoadMore: () => void;
  onPressPost: (postId: number) => void;
  onPressCreate: () => void;
  onGoBack: () => void;
};

function Avatar({ uri, size = 36 }: { uri?: string | null; size?: number }) {
  return uri ? (
    <Image
      source={{ uri }}
      style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.neutral200 }}
    />
  ) : (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: colors.neutral200,
        justifyContent: "center",
        alignItems: "center",
      }}
    >
      <Ionicons name="person" size={size * 0.55} color={colors.neutral500} />
    </View>
  );
}

const FeedItem = memo(function FeedItem({
  post,
  onPressPost,
}: {
  post: Post;
  onPressPost: (postId: number) => void;
}) {
  const dateStr = post.created_at
    ? new Date(post.created_at).toLocaleDateString("ko-KR", {
        year: "2-digit",
        month: "2-digit",
        day: "2-digit",
      })
    : "";
  const isTripReview = !!post.trip;
  const reviews = post.place_reviews ?? [];
  const avgRating = reviews.length > 0 ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length : null;
  const thumbUrl = isTripReview
    ? reviews.find((r) => r.place_thumbnail_url)?.place_thumbnail_url
    : post.image_urls?.[0];
  const hasImage = !!thumbUrl;

  return (
    <TouchableOpacity style={styles.feedItem} onPress={() => onPressPost(post.id)} activeOpacity={0.7}>
      <Avatar uri={post.profile_image_url} size={38} />
      <View style={styles.feedBody}>
        <Text style={styles.feedAuthor}>{post.nickname ?? "사용자"}</Text>
        {isTripReview ? (
          <>
            <Text style={styles.feedTitle} numberOfLines={1}>{getCityLabel(post.trip!.city)} 여행 후기</Text>
            <Text style={styles.feedContent} numberOfLines={2}>
              {`장소 ${reviews.length}곳${avgRating !== null ? ` · ★${avgRating.toFixed(1)}` : ""}`}
            </Text>
          </>
        ) : (
          <>
            <Text style={styles.feedTitle} numberOfLines={1}>{post.title}</Text>
            {post.content ? (
              <Text style={styles.feedContent} numberOfLines={2}>{post.content}</Text>
            ) : null}
          </>
        )}
        {hasImage && (
          <Image
            source={{ uri: thumbUrl }}
            style={styles.feedImage}
            resizeMode="cover"
          />
        )}
        <View style={styles.feedMetaRow}>
          <View style={styles.metaGroup}>
            <View style={styles.metaItem}>
              <Ionicons name="heart" size={16} color={colors.primary} />
              <Text style={styles.metaNum}>{post.likesCount ?? 0}</Text>
            </View>
            <View style={styles.metaItem}>
              <Ionicons name="chatbubble-ellipses" size={16} color={colors.neutral500} />
              <Text style={styles.metaNum}>{post.commentsCount ?? 0}</Text>
            </View>
            <View style={styles.metaItem}>
              <Ionicons name="eye-outline" size={16} color={colors.neutral500} />
              <Text style={styles.metaNum}>{post.views ?? 0}</Text>
            </View>
          </View>
          <Text style={styles.feedDate}>{dateStr}</Text>
        </View>
      </View>
    </TouchableOpacity>
  );
});

const keyExtractor = (item: Post) => item.id.toString();

export default function BoardScreenView({
  board,
  posts,
  loading,
  loadingMore,
  error,
  refreshing,
  onRefresh,
  onLoadMore,
  onPressPost,
  onPressCreate,
  onGoBack,
}: Props) {
  const insets = useSafeAreaInsets();
  const renderItem = useCallback(
    ({ item }: { item: Post }) => <FeedItem post={item} onPressPost={onPressPost} />,
    [onPressPost]
  );

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={onGoBack} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{board.label}</Text>
        <TouchableOpacity onPress={onPressCreate} style={styles.writeBtn}>
          <Text style={styles.writeBtnText}>글쓰기</Text>
        </TouchableOpacity>
      </View>

      <BoardPromoBanner />

      {/* 에러 */}
      {error && (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity onPress={onRefresh}>
            <Text style={styles.retryText}>다시 시도</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* 스켈레톤 */}
      {!error && loading && posts.length === 0 ? (
        <View>
          {Array.from({ length: 6 }).map((_, idx) => (
            <View key={idx} style={styles.skeletonRow}>
              <View style={styles.skeletonAvatar} />
              <View style={{ flex: 1, gap: 8 }}>
                <View style={styles.skeletonTitle} />
                <View style={styles.skeletonMeta} />
              </View>
            </View>
          ))}
        </View>
      ) : !error ? (
        <FlatList
          data={posts}
          keyExtractor={keyExtractor}
          renderItem={renderItem}
          removeClippedSubviews
          maxToRenderPerBatch={10}
          windowSize={7}
          initialNumToRender={10}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={colors.primary}
              colors={[colors.primary]}
            />
          }
          onEndReached={onLoadMore}
          onEndReachedThreshold={0.3}
          ListFooterComponent={
            loadingMore ? <Spinner size="small" style={{ marginVertical: 16 }} /> : null
          }
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Ionicons name="document-text-outline" size={48} color={colors.neutral300} />
              <Text style={styles.emptyText}>아직 게시글이 없어요</Text>
            </View>
          }
        />
      ) : null}

      {/* FAB */}
      <TouchableOpacity style={styles.fab} onPress={onPressCreate} activeOpacity={0.7}>
        <Ionicons name="create-outline" size={24} color={colors.textWhite} />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.surface,
  },

  // Header
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.md,
    height: 52,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
  },
  backBtn: { padding: 4 },
  headerTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: colors.textPrimary,
  },
  writeBtn: {
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.primary,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: radius.lg, borderCurve: "continuous",
  },
  writeBtnText: {
    color: colors.primaryHover,
    fontSize: 14,
    fontWeight: "700",
  },

  // Feed item — 구분선 없이 여백으로만 분리
  feedItem: {
    flexDirection: "row",
    gap: 12,
    paddingVertical: 16,
    paddingHorizontal: spacing.md,
  },
  feedBody: { flex: 1, gap: 4 },
  feedAuthor: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.textPrimary,
  },
  feedDate: {
    fontSize: 11,
    color: colors.neutral300,
    fontWeight: "600",
  },
  feedTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.textPrimary,
    lineHeight: 20,
  },
  feedContent: {
    fontSize: 14,
    color: colors.textSecondary,
    lineHeight: 20,
  },
  feedImage: {
    height: 160,
    borderRadius: radius.md,
    marginTop: 4,
  },
  feedMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 4,
  },
  metaGroup: {
    flexDirection: "row",
    gap: 12,
  },
  metaItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  metaNum: {
    fontSize: 12,
    fontWeight: "600",
    color: colors.neutral500,
  },

  // Skeleton
  skeletonRow: {
    flexDirection: "row",
    gap: 12,
    paddingVertical: 16,
    paddingHorizontal: spacing.md,
  },
  skeletonAvatar: {
    width: 38,
    height: 38,
    borderRadius: radius.lg, borderCurve: "continuous",
    backgroundColor: colors.neutral200,
  },
  skeletonTitle: {
    height: 14,
    width: "80%",
    backgroundColor: colors.neutral200,
    borderRadius: radius.xs,
  },
  skeletonMeta: {
    height: 12,
    width: "40%",
    backgroundColor: colors.neutral100,
    borderRadius: radius.xs,
  },

  // Error
  errorBox: {
    margin: spacing.md,
    padding: spacing.md,
    backgroundColor: colors.primarySoft,
    borderRadius: radius.md,
    alignItems: "center",
    gap: 8,
  },
  errorText: { color: colors.danger, fontSize: 14 },
  retryText: { color: colors.primary, fontWeight: "600", fontSize: 14 },

  // Empty
  emptyBox: {
    alignItems: "center",
    marginTop: 80,
    gap: 12,
  },
  emptyText: {
    fontSize: 14,
    color: colors.textTertiary,
  },

  // FAB
  fab: {
    position: "absolute",
    right: 18,
    bottom: 28,
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.primary,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 6,
  },
});
