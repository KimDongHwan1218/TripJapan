import React, { useEffect } from "react";
import { View, TouchableOpacity, StyleSheet, Image } from "react-native";
import Text from "@/components/ui/Text";
import Spinner from "@/components/ui/Spinner";
import { Ionicons } from "@expo/vector-icons";
import { colors, spacing, radius } from "@/styles";
import { useCommunity } from "@/contexts/CommunityContext";
import { selectLatestPosts, getCategoryLabel } from "@/screens/community/utils/postSelectors";

interface Props {
  onPressTaviTalk: () => void;
  onPressPost: (postId: number) => void;
  // 홈 시안 "상황별 홈": 제목은 SectionLink로, 맨 아래 "바로가기"는 제목 링크와 중복이라 숨김(기본 true = 기존)
  showHeader?: boolean;
}

function formatDate(dateStr: string) {
  try {
    const d = new Date(dateStr);
    return `${String(d.getFullYear()).slice(2)}.${String(d.getMonth() + 1).padStart(2, "0")}.${String(d.getDate()).padStart(2, "0")}`;
  } catch {
    return "";
  }
}


function avatarColor(nickname: string) {
  const palette = ["#E8B4A0", "#A0C4E8", "#B4E8A0", "#E8E0A0", "#C4A0E8", "#A0E8C4"];
  return palette[(nickname?.charCodeAt(0) ?? 0) % palette.length];
}

export default function TaviTalkPreview({ onPressTaviTalk, onPressPost, showHeader = true }: Props) {
  const { getPosts, fetchPostsIfNeeded, isLoading } = useCommunity();

  useEffect(() => {
    fetchPostsIfNeeded("전체");
  }, []);

  const posts = selectLatestPosts(getPosts("전체"), 3);
  const loading = isLoading("전체");

  return (
    <View style={styles.container}>
      {/* Figma 섹션 타이틀: 두 줄, 굵은 */}
      {showHeader && (
        <View style={styles.titleBlock}>
          <Text style={styles.titleLine1}>일본 여행의 수다!</Text>
          <Text style={styles.titleLine2}>실시간 타비톡</Text>
        </View>
      )}

      {/* 게시글 카드 */}
      <View style={styles.cardList}>
        {loading && posts.length === 0 ? (
          <Spinner size="small" style={{ paddingVertical: 24 }} />
        ) : posts.length === 0 ? (
          <Text style={styles.empty}>아직 게시글이 없어요</Text>
        ) : (
          posts.map((item) => (
            <TouchableOpacity
              key={item.id}
              style={styles.card}
              onPress={() => onPressPost(item.id)}
              activeOpacity={0.7}
            >
              {/* 작성자 행 */}
              <View style={styles.authorRow}>
                {item.profile_image_url ? (
                  <Image
                    source={{ uri: item.profile_image_url }}
                    style={styles.avatar}
                  />
                ) : (
                  <View style={[styles.avatar, { backgroundColor: avatarColor(item.nickname) }]} />
                )}
                <Text style={styles.nickname}>{item.nickname}</Text>
                <Text style={styles.date}>{formatDate(item.created_at)}</Text>
              </View>

              {/* 내용 */}
              <Text style={styles.content} numberOfLines={2}>{item.content}</Text>

              {/* 메타 */}
              <View style={styles.metaRow}>
                <Text style={styles.categoryLabel}>
                  {getCategoryLabel(item.category) || "자유게시판"}
                </Text>
                <View style={styles.metaRight}>
                  <View style={styles.metaItem}>
                    <Ionicons name="heart" size={16} color={colors.primary} />
                    <Text style={styles.metaNum}>{item.likesCount}</Text>
                  </View>
                  <View style={styles.metaItem}>
                    <Ionicons name="chatbubble-ellipses" size={16} color={colors.neutral500} />
                    <Text style={styles.metaNum}>{item.commentsCount}</Text>
                  </View>
                </View>
              </View>
            </TouchableOpacity>
          ))
        )}
      </View>

      {/* 타비톡 바로가기 */}
      {showHeader && (
        <TouchableOpacity style={styles.moreBtn} onPress={onPressTaviTalk} activeOpacity={0.7}>
          <Text style={styles.moreBtnText}>타비톡 바로가기</Text>
          <Ionicons name="chevron-forward" size={16} color={colors.textTertiary} />
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingBottom: spacing.sm,
  },

  // Figma: 섹션 타이틀 두 줄 (x=15, y=10 내부 frame y=10)
  titleBlock: {
    paddingHorizontal: spacing.md,
    paddingTop: 20,
    paddingBottom: 16,
  },
  titleLine1: {
    fontSize: 16,
    fontWeight: "700",
    color: colors.textPrimary,
    letterSpacing: -0.3,
    lineHeight: 24,
  },
  titleLine2: {
    fontSize: 16,
    fontWeight: "700",
    color: colors.textPrimary,
    letterSpacing: -0.3,
    lineHeight: 24,
  },

  cardList: {
    paddingHorizontal: spacing.md,
  },

  // 게시글 목록 — 카드 대신 구분선으로만 분리
  card: {
    paddingVertical: spacing.md,
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
  },

  authorRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  avatar: {
    width: 28,
    height: 28,
    borderRadius: radius.md, borderCurve: "continuous",
    backgroundColor: colors.neutral200,
  },
  nickname: {
    flex: 1,
    fontSize: 14,
    fontWeight: "700",
    color: colors.textPrimary,
  },
  date: {
    fontSize: 11,
    color: colors.neutral300,
    fontWeight: "500",
  },

  content: {
    fontSize: 14,
    color: colors.textSecondary,
    lineHeight: 20,
  },

  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  categoryLabel: {
    fontSize: 11,
    color: colors.neutral300,
    fontWeight: "600",
  },
  metaRight: {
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
    fontWeight: "700",
    color: colors.neutral500,
  },

  // 타비톡 바로가기 (Figma: x=110.5, centered)
  moreBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 16,
    gap: 4,
  },
  moreBtnText: {
    fontSize: 12,
    color: colors.textTertiary,
    fontWeight: "600",
  },

  empty: {
    fontSize: 12,
    color: colors.textTertiary,
    textAlign: "center",
    paddingVertical: 24,
  },
});
