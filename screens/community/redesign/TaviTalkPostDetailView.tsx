import React from "react";
import { View, ScrollView, TouchableOpacity, StyleSheet, KeyboardAvoidingView, Platform, ActivityIndicator, Alert } from "react-native";
import Text, { TextInput } from "@/components/ui/Text";
import Spinner from "@/components/ui/Spinner";
import { Image } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { iconSize } from "@/styles/foundation";
import { colors, spacing, radius } from "@/styles";
import { getCityLabel } from "@/constants/cities";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import ImageGrid from "@/components/ui/ImageGrid";
import { BackButton } from "@/components/kit";
import EmptyState from "@/components/ui/EmptyState";
import { getCategoryLabel } from "../utils/postSelectors";

// ── Types ──────────────────────────────────────────────────────

export type TripReviewPlaceReview = {
  id: number;
  place_id: number;
  rating: number;
  title: string | null;
  content: string;
  image_urls: string[];
  place_name: string | null;
  place_thumbnail_url: string | null;
};

export type PostType = {
  id: number;
  user_id: number;
  title?: string;
  content?: string;
  created_at?: string;
  image_url?: string | null;
  image_urls?: string[] | null;
  likes?: number;
  nickname?: string;
  profile_image_url?: string | null;
  category?: string;
  trip_id?: number | null;
  is_itinerary_public?: boolean;
  trip?: { id: number; city: string; start_date: string; end_date: string } | null;
  place_reviews?: TripReviewPlaceReview[];
  author_badge?: { city: string; count: number } | null; // 목록 API가 주는 "이 도시 n번" — 상세 응답에 없으면 줄이 안 보임
};

export type CommentType = {
  id: number;
  post_id: number;
  user_id?: number | null;
  content?: string | null;
  created_at?: string | null;
  nickname?: string | null;
  profile_image?: string | null;
};

// ── Helpers ───────────────────────────────────────────────────

function formatRelativeDate(dateStr?: string | null): string {
  if (!dateStr) return "";
  const diff = Date.now() - new Date(dateStr).getTime();
  const min = Math.floor(diff / 60000);
  if (min < 1) return "방금";
  if (min < 60) return `${min}분전`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}시간전`;
  const d = new Date(dateStr);
  return `${String(d.getFullYear()).slice(2)}.${String(d.getMonth() + 1).padStart(2, "0")}.${String(d.getDate()).padStart(2, "0")}`;
}

const AVATAR_COLORS = ["#E8B4A0", "#A0C4E8", "#A0E8B4", "#C4A0E8", "#E8D4A0", "#A0B4E8"];
function avatarColor(seed?: string | null): string {
  if (!seed) return AVATAR_COLORS[0];
  return AVATAR_COLORS[seed.charCodeAt(0) % AVATAR_COLORS.length];
}

function Avatar({ uri, name, size = 36 }: { uri?: string | null; name?: string | null; size?: number }) {
  if (uri) {
    return (
      <Image
        source={{ uri }}
        style={{ width: size, height: size, borderRadius: size / 2 }}
      />
    );
  }
  return (
    <View
      style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: avatarColor(name) }}
    />
  );
}

// 여행에 묶인 "여행후기" 포스트 본문 — 프리폼 텍스트 대신 그 여행에서 남긴
// 장소 리뷰들을 별점/사진과 함께 나열 (장소 상세의 리뷰 카드와 톤 통일)
function TripReviewBody({ post }: { post: PostType }) {
  const trip = post.trip!;
  const reviews = post.place_reviews ?? [];

  return (
    <View style={{ gap: 16 }}>
      <View style={styles.tripHeaderRow}>
        <Ionicons name="airplane-outline" size={iconSize.s} color={colors.primary} />
        <Text style={styles.tripTitle}>{getCityLabel(trip.city)} 여행 후기</Text>
      </View>
      <Text style={styles.tripDateRange}>
        {trip.start_date.slice(0, 10).replace(/-/g, ".")} ~ {/* 해를 넘기는 여행(12/30~1/2)은 끝 날짜에도 연도 */}
        {trip.end_date.slice(trip.end_date.slice(0, 4) === trip.start_date.slice(0, 4) ? 5 : 0, 10).replace(/-/g, ".")}
      </Text>

      {reviews.map((r) => (
        <View key={r.id} style={styles.tripPlaceCard}>
          <View style={styles.tripPlaceHeader}>
            <Text style={styles.tripPlaceName}>{r.place_name}</Text>
            <View style={styles.tripPlaceStars}>
              {[1, 2, 3, 4, 5].map((s) => (
                <Ionicons
                  key={s}
                  name={s <= r.rating ? "star" : "star-outline"}
                  size={iconSize.s}
                  color={s <= r.rating ? "#F4B400" : colors.neutral300}
                />
              ))}
            </View>
          </View>
          {r.title ? <Text style={styles.tripPlaceReviewTitle}>{r.title}</Text> : null}
          <Text style={styles.tripPlaceReviewContent}>{r.content}</Text>
          {r.image_urls.length > 0 && <ImageGrid images={r.image_urls} />}
        </View>
      ))}
    </View>
  );
}

// ── Props ──────────────────────────────────────────────────────

type Props = {
  post: PostType | null;
  images: string[];
  comments: CommentType[];
  likesCount: number | null;
  liked: boolean;
  commentsLoaded: boolean;
  loading: boolean;
  onRetry?: () => void;
  isMyPost: boolean;
  currentUserId?: number;
  input: string;
  submittingComment: boolean;
  onInputChange: (text: string) => void;
  onSubmitComment: () => void;
  onToggleLike: () => void;
  onGoBack: () => void;
  onOpenAuthor?: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onDeleteComment: (commentId: number) => void;
  onReport: (reason: string) => void;
};

// ── Main View ─────────────────────────────────────────────────

export default function TaviTalkPostDetailView({
  post,
  images,
  comments,
  commentsLoaded,
  likesCount,
  liked,
  loading,
  onRetry,
  isMyPost,
  currentUserId,
  input,
  submittingComment,
  onInputChange,
  onSubmitComment,
  onToggleLike,
  onGoBack,
  onOpenAuthor,
  onEdit,
  onDelete,
  onDeleteComment,
  onReport,
}: Props) {
  const insets = useSafeAreaInsets();
  // 글을 못 받았을 때(지워진 글·서버 오류) — 예전엔 '익명'·빈 본문·좋아요 0에 내 글인데도 '신고'와 댓글 입력창이 떠 있었고
  // 다시 시도할 방법이 없었음(2026-12-04 25회차)
  const failed = !loading && !post;
  // 여행후기 글은 고치는 화면이 없음 — '수정'을 누르면 새 후기 쓰기로 가서 게시하면 409(이미 쓴 후기)였음
  const canEdit = isMyPost && !post?.trip;
  // 목록에서 받은 글로 먼저 그릴 땐 댓글 수를 목록 값으로
  const seededCount = (post as { commentsCount?: number } | null)?.commentsCount;
  const commentCount = commentsLoaded ? comments.length : seededCount ?? comments.length;

  const showReportSheet = () => {
    Alert.alert("신고 사유를 선택해주세요", "", [
      { text: "스팸", onPress: () => onReport("스팸") },
      { text: "욕설/혐오", onPress: () => onReport("욕설/혐오") },
      { text: "음란물", onPress: () => onReport("음란물") },
      { text: "기타", onPress: () => onReport("기타") },
      { text: "취소", style: "cancel" },
    ]);
  };

  const confirmDelete = () => {
    Alert.alert("게시글 삭제", "정말 지울까요?", [
      { text: "취소", style: "cancel" },
      { text: "삭제", style: "destructive", onPress: onDelete },
    ]);
  };

  const confirmDeleteComment = (commentId: number) => {
    Alert.alert("댓글 삭제", "정말 지울까요?", [
      { text: "취소", style: "cancel" },
      { text: "삭제", style: "destructive", onPress: () => onDeleteComment(commentId) },
    ]);
  };

  return (
    <KeyboardAvoidingView
      style={[styles.container, { paddingTop: insets.top }]}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      keyboardVerticalOffset={insets.top}
    >
      {/* Header */}
      <View style={styles.header}>
        <BackButton onPress={onGoBack} />
        <View style={styles.headerActions}>
          {failed ? null : isMyPost ? (
            <>
              {canEdit ? (
                <TouchableOpacity onPress={onEdit}>
                  <Text style={styles.headerAction}>수정</Text>
                </TouchableOpacity>
              ) : null}
              <TouchableOpacity onPress={confirmDelete}>
                <Text style={[styles.headerAction, { color: colors.danger }]}>삭제</Text>
              </TouchableOpacity>
            </>
          ) : (
            <TouchableOpacity onPress={showReportSheet}>
              <Text style={[styles.headerAction, { color: colors.textTertiary }]}>신고</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      {loading ? (
        <View style={styles.loadingWrap}>
          <Spinner size="small" onRetry={onRetry} />
        </View>
      ) : failed ? (
        <EmptyState
          icon="cloud-offline-outline"
          title="글을 불러오지 못했어요"
          description="지워진 글이거나 잠시 연결이 안 돼요"
          actionLabel={onRetry ? "다시 시도" : undefined}
          onAction={onRetry}
        />
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {/* 게시글 본문 */}
          <View style={styles.postSection}>
            {/* 정보 구조(2026-12-03 ia-audit 글 상세): 여행 정보는 "언제·누가"가 신뢰의 기준 → 게시판·시간·작성자 뱃지를
                맨 아래 메타 줄에서 작성자 줄로 올림. 작성자를 누르면 프로필(그 사람의 다른 글·다녀온 도시). */}
            <TouchableOpacity style={styles.authorRow} onPress={onOpenAuthor} disabled={!onOpenAuthor} activeOpacity={0.7} accessibilityLabel={`${post?.nickname ?? "익명"} 프로필 보기`}>
              <Avatar uri={post?.profile_image_url} name={post?.nickname} size={36} />
              <View style={styles.authorInfo}>
                <Text style={styles.authorName}>{post?.nickname ?? "익명"}</Text>
                <Text style={styles.authorSub} numberOfLines={1}>
                  {[
                    post?.author_badge ? `${getCityLabel(post.author_badge.city)} ${post.author_badge.count}번 다녀옴` : null,
                    getCategoryLabel(post?.category),
                    formatRelativeDate(post?.created_at),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </Text>
              </View>
            </TouchableOpacity>

            {post?.trip ? (
              <TripReviewBody post={post} />
            ) : (
              <>
                {/* 사진 탭에서 들어온 사람이 기대하는 건 사진 → 제목·본문보다 먼저 */}
                {images.length > 0 && <ImageGrid images={images} />}
                {post?.title ? <Text style={styles.postTitle}>{post.title}</Text> : null}
                <Text style={styles.postContent}>{post?.content}</Text>
              </>
            )}

            <View style={styles.postMetaRow}>
              <View style={styles.metaGroup}>
                <TouchableOpacity style={styles.metaItem} onPress={onToggleLike}>
                  <Ionicons
                    name={liked ? "heart" : "heart-outline"}
                    size={iconSize.s}
                    color={liked ? colors.primary : colors.neutral500}
                  />
                  <Text style={styles.metaNum}>{likesCount ?? 0}</Text>
                </TouchableOpacity>
                <View style={styles.metaItem}>
                  <Ionicons name="chatbubble-ellipses-outline" size={iconSize.s} color={colors.neutral500} />
                  <Text style={styles.metaNum}>{commentCount}</Text>
                </View>
              </View>
            </View>
          </View>

          <View style={styles.divider} />

          {/* 댓글 목록 */}
          <View style={styles.commentsSection}>
            {commentsLoaded && comments.length === 0 && (
              <Text style={styles.noComment}>첫 번째 댓글을 남겨보세요!</Text>
            )}
            {comments.map((comment) => {
              const isMyComment = !!currentUserId && comment.user_id === currentUserId;
              return (
                <View key={comment.id} style={styles.commentItem}>
                  {/* Figma: comment avatar 26×26 */}
                  <Avatar uri={comment.profile_image} name={comment.nickname} size={26} />
                  <View style={styles.commentBody}>
                    <View style={styles.commentTopRow}>
                      <Text style={styles.commentAuthor}>{comment.nickname ?? "익명"}</Text>
                      <Text style={styles.commentDate}>{formatRelativeDate(comment.created_at)}</Text>
                    </View>
                    <Text style={styles.commentContent}>{comment.content}</Text>
                    {isMyComment && (
                      <TouchableOpacity onPress={() => confirmDeleteComment(comment.id)}>
                        <Text style={styles.deleteComment}>삭제</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              );
            })}
          </View>
        </ScrollView>
      )}

      {/* 댓글 입력창 */}
      {!failed && (
        <View style={styles.inputBar}>
          <View style={styles.inputWrap}>
            <TextInput
              style={styles.input}
              placeholder="댓글을 남겨주세요."
              placeholderTextColor={colors.neutral500}
              value={input}
              onChangeText={onInputChange}
              onSubmitEditing={onSubmitComment}
              returnKeyType="send"
            />
            <TouchableOpacity
              style={[styles.sendBtn, (!input.trim() || submittingComment) && styles.sendBtnDisabled]}
              onPress={onSubmitComment}
              disabled={!input.trim() || submittingComment}
              accessibilityRole="button"
              accessibilityLabel="댓글 등록"
              hitSlop={10}
            >
              {submittingComment ? (
                <ActivityIndicator size="small" color={colors.textWhite} />
              ) : (
                <Ionicons
                  name="arrow-up"
                  size={iconSize.m}
                  color={input.trim() ? colors.textWhite : colors.neutral500}
                />
              )}
            </TouchableOpacity>
          </View>
        </View>
      )}
    </KeyboardAvoidingView>
  );
}

// ── Styles ────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },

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
  headerActions: { flexDirection: "row", gap: 16 },
  headerAction: { fontSize: 14, fontWeight: "600", color: colors.textSecondary },

  loadingWrap: { flex: 1, justifyContent: "center", alignItems: "center" },
  scrollContent: { paddingBottom: 24 },

  // Figma: postSection x=18, width=325 → paddingHorizontal=18
  postSection: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 16,
    gap: 8,  // Figma: gap-[9px]
  },
  // Figma: author row - left(avatar+name) gap=10, right(date) pushed right
  authorRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  authorInfo: { flex: 1 },
  // Figma: SemiBold 14px #2F2F31 lineHeight=18
  authorName: { fontSize: 14, fontWeight: "600", color: colors.textPrimary, lineHeight: 20 },
  authorSub: { fontSize: 12, color: colors.textTertiary, lineHeight: 17, marginTop: 1 },
  // Figma: SemiBold 10px #D9D9DB lineHeight=14
  postDate: { fontSize: 12, color: colors.textTertiary, fontWeight: "500", lineHeight: 17 },
  postTitle: { fontSize: 16, fontWeight: "700", color: colors.textPrimary },
  // Figma: Medium 14px #55575B lineHeight=20
  postContent: { fontSize: 14, fontWeight: "500", color: colors.textSecondary, lineHeight: 20 },

  // 여행후기(trip 기반) 본문
  tripHeaderRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  tripTitle: { fontSize: 16, fontWeight: "700", color: colors.textPrimary },
  tripDateRange: { fontSize: 12, color: colors.textTertiary },
  tripPlaceCard: {
    gap: 8,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
  },
  tripPlaceHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  tripPlaceName: { fontSize: 14, fontWeight: "700", color: colors.textPrimary },
  tripPlaceStars: { flexDirection: "row", gap: 1 },
  tripPlaceReviewTitle: { fontSize: 14, fontWeight: "700", color: colors.textPrimary },
  tripPlaceReviewContent: { fontSize: 14, color: colors.textSecondary, lineHeight: 20 },

  postMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  // Figma: Bold 12px #D9D9DB lineHeight=14
  categoryLabel: { fontSize: 12, fontWeight: "700", color: colors.neutral300, lineHeight: 16 },
  metaGroup: { flexDirection: "row", gap: 8 },
  metaItem: { flexDirection: "row", alignItems: "center", gap: 4 },
  // Figma: likes #E40004 (red), comments #8E9196 - via icon color, text Bold 12px
  metaNum: { fontSize: 12, fontWeight: "700", color: colors.textTertiary, lineHeight: 17 },

  divider: { height: spacing.md },

  // Figma: comments section x=18 → paddingHorizontal=18
  commentsSection: { paddingHorizontal: 20, paddingTop: 8 },
  noComment: {
    textAlign: "center",
    color: colors.neutral300,
    fontSize: 14,
    paddingVertical: 24,
  },
  commentItem: {
    flexDirection: "row",
    gap: 12,
    paddingVertical: 16,
  },
  commentBody: { flex: 1, gap: 4 },
  commentTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  // Figma: comment author SemiBold 14px #2F2F31 lineHeight=18
  commentAuthor: { fontSize: 14, fontWeight: "600", color: colors.textPrimary, lineHeight: 20 },
  // Figma: date SemiBold 10px #D9D9DB
  commentDate: { fontSize: 12, color: colors.textTertiary, fontWeight: "500", lineHeight: 17 },
  // Figma: content Medium 14px #55575B lineHeight=20
  commentContent: { fontSize: 14, fontWeight: "500", color: colors.textSecondary, lineHeight: 20 },
  deleteComment: { fontSize: 12, fontWeight: "600", color: colors.danger, marginTop: 2 },

  // Figma: input bar container y=713, height=70
  // 아래 안전 영역은 탭바가 이미 띄움(글 상세는 탭바가 보임) — 여기서 또 띄우고 높이를 70 고정이라
  // 3버튼 내비게이션 폰에서 입력칸이 탭바 밑으로 밀렸음(2026-12-02 8회차) → minHeight·아래 12 고정
  inputBar: {
    minHeight: 70,
    paddingBottom: 12,
    backgroundColor: colors.surface,
    // Figma: input rect x=10, y=15 (728-713), width=340, height=40
    paddingHorizontal: 12,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
  },
  // Figma: Rectangle bg=#F4F4F5, borderRadius=12, 340×40
  inputWrap: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.neutral100,
    borderRadius: radius.md, borderCurve: "continuous",
    paddingLeft: 20,   // placeholder starts at x=30 from screen = 10 margin + 20 inner
    paddingRight: 8,
    height: 40,
  },
  input: { flex: 1, fontSize: 14, color: colors.textPrimary, padding: 0 },
  // Figma: send button x=316 y=736, 24×24
  sendBtn: {
    width: 24,
    height: 24,
    borderRadius: radius.md, borderCurve: "continuous",
    backgroundColor: colors.primary,
    justifyContent: "center",
    alignItems: "center",
  },
  sendBtnDisabled: { backgroundColor: colors.neutral300 },
});
