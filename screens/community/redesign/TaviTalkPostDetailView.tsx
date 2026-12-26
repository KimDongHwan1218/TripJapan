import React, { useState } from "react";
import { photoUrl } from "@/utils/photoUrl";
import { View, ScrollView, StyleSheet, KeyboardAvoidingView, Platform, ActivityIndicator, Alert, Image } from "react-native";
import Text, { TextInput } from "@/components/ui/Text";
import Spinner from "@/components/ui/Spinner";
import { Ionicons } from "@expo/vector-icons";
import { corner, iconSize, rhythm, ui } from "@/styles/foundation";
import { spacing } from "@/styles/spacing";
import { getCityLabel } from "@/constants/cities";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import ImageGrid from "@/components/ui/ImageGrid";
import { IconBtn, kit, Press, Stars, SubTop, type } from "@/components/kit";
import EmptyState from "@/components/ui/EmptyState";
import { getCategoryShort } from "../utils/postSelectors";
import { parseServerTime } from "@/domain/serverTime";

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
  // 못 읽는 날짜(T 없는 "YYYY-MM-DD HH:mm" 등 — Hermes)면 'NaN.NaN.NaN' 대신 숨김(2026-12-20 버그 찾기 6차, 공지 Invalid Date와 같은 계열)
  // 글·댓글 created_at은 시간대 없는 UTC라 new Date로 읽으면 한국 폰에서 "9시간 전"으로 밀림(domain/serverTime, 28차)
  const t = parseServerTime(dateStr);
  if (Number.isNaN(t)) return "";
  const diff = Date.now() - t;
  const min = Math.floor(diff / 60000);
  if (min < 1) return "방금";
  if (min < 60) return `${min}분 전`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}시간 전`;
  const d = new Date(t);
  return `${String(d.getFullYear()).slice(2)}.${String(d.getMonth() + 1).padStart(2, "0")}.${String(d.getDate()).padStart(2, "0")}`;
}

// 사진이 없으면 회색 원 — 예전 이름 첫 글자로 고르던 파스텔 6색은 색 규칙(사진이 색을 담당) 밖이라 뺌(와이어프레임 ⑪)
// 44회차 CI 사진(⑪)에서 글쓴이 앞이 빈 칸 — 테스트 계정 사진 주소가 그려지지 않는 주소라 Image가 투명하게 남았음
// → photoUrl로 걸러 내고, 불러오기 실패(onError)여도 회색 원으로. 사진 위에도 회색 바탕을 깔아 로딩 중 빈 칸이 안 보이게.
function Avatar({ uri, size }: { uri?: string | null; size: number }) {
  const [failed, setFailed] = useState(false);
  const box = { width: size, height: size, borderRadius: size / 2, backgroundColor: ui.tint };
  const src = failed ? null : photoUrl(uri);
  // 꾸밈 그림 — 스크린리더는 옆 이름을 읽으니 건너뜀
  if (src) return <Image source={{ uri: src }} style={box} onError={() => setFailed(true)} accessible={false} />;
  return <View style={box} accessible={false} />;
}

// 여행에 묶인 "여행후기" 포스트 본문 — 프리폼 텍스트 대신 그 여행에서 남긴
// 장소 리뷰들을 별점/사진과 함께 나열 (장소 상세의 리뷰 카드와 톤 통일)
function TripReviewBody({ post }: { post: PostType }) {
  const trip = post.trip!;
  const reviews = post.place_reviews ?? [];

  return (
    <View style={styles.tripBody}>
      <View>
        <Text style={type.t5}>{getCityLabel(trip.city)} 여행 후기</Text>
        <Text style={type.t7}>
          {trip.start_date.slice(0, 10).replace(/-/g, ".")} ~ {/* 해를 넘기는 여행(12/30~1/2)은 끝 날짜에도 연도 */}
          {trip.end_date.slice(trip.end_date.slice(0, 4) === trip.start_date.slice(0, 4) ? 5 : 0, 10).replace(/-/g, ".")}
        </Text>
      </View>

      {reviews.map((r) => (
        <View key={r.id} style={styles.tripPlaceCard}>
          <View style={styles.tripPlaceHeader}>
            <Text style={[type.t6, styles.strong, styles.shrink]} numberOfLines={1}>{r.place_name}</Text>
            {/* 별 그림만 있어 스크린리더가 아무것도 못 읽었음 → 별점 숫자로 */}
            <View accessible accessibilityLabel={`별점 ${r.rating}점`}>
              <Stars value={r.rating} size={iconSize.s} />
            </View>
          </View>
          {r.title ? <Text style={[type.t6, styles.strong]}>{r.title}</Text> : null}
          <Text style={type.t6}>{r.content}</Text>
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
// 와이어프레임 ⑪(L3 상세): SubTop(뒤로 + 더보기, 제목 없음) → 1 게시판(t8)·제목(t3)·글쓴이 → 12 → 2 본문(t6)·사진·좋아요/댓글 수
// → 32 → 3 댓글 줄 목록 → 아래 고정 댓글 입력(탭 바 대신, MainTabNavigator HIDE_TABBAR). 빨강은 '등록' 하나.
// 뺀 것: 상단 "게시글" 제목, "첫 번째 댓글을 남겨보세요!" — 입력칸 자리 표시 "댓글 달기" 하나로 충분.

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
  const canSend = !!input.trim() && !submittingComment;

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

  // 상단 오른쪽 글자 버튼 셋(수정·삭제·신고)을 더보기 아이콘 하나로(와이어프레임 ⑪) — 누르면 내 글은 수정·삭제, 남의 글은 신고
  const showMore = () => {
    if (!isMyPost) {
      showReportSheet();
      return;
    }
    Alert.alert("", "", [
      ...(canEdit ? [{ text: "수정", onPress: onEdit }] : []),
      { text: "삭제", style: "destructive" as const, onPress: confirmDelete },
      { text: "취소", style: "cancel" as const },
    ]);
  };

  const confirmDeleteComment = (commentId: number) => {
    Alert.alert("댓글 삭제", "정말 지울까요?", [
      { text: "취소", style: "cancel" },
      { text: "삭제", style: "destructive", onPress: () => onDeleteComment(commentId) },
    ]);
  };

  const authorMeta = [
    post?.author_badge ? `${getCityLabel(post.author_badge.city)} ${post.author_badge.count}번 다녀옴` : null,
    formatRelativeDate(post?.created_at),
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <SubTop
        onBack={onGoBack}
        background={ui.page}
        // 글을 받기 전(로딩 중)엔 내 글인지 모름(isMyPost=false) — 그때 누르면 내 글에도 '신고' 시트가 떴음 → 글이 있을 때만
        right={!post ? null : <IconBtn icon="ellipsis-horizontal" label={isMyPost ? "글 수정·삭제" : "신고"} onPress={showMore} />}
      />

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
          {/* 1 게시판 → 제목 → 글쓴이. 게시판↔제목 4 */}
          <View style={styles.gutter}>
            {post?.category ? <Text style={type.t8}>{getCategoryShort(post.category)}</Text> : null}
            {post?.title ? <Text style={[type.t3, styles.title]}>{post.title}</Text> : null}
            {/* 여행 정보는 "언제·누가"가 신뢰의 기준(ia-audit 글 상세) — 글쓴이를 누르면 프로필(그 사람의 다른 글·다녀온 도시) */}
            <Press
              onPress={onOpenAuthor}
              disabled={!onOpenAuthor}
              style={styles.authorRow}
              scaleTo={0.98}
              accessibilityLabel={`${post?.nickname ?? "익명"} 프로필 보기`}
            >
              <Avatar uri={post?.profile_image_url} size={iconSize.m} />
              <Text style={[type.t7, styles.shrink]} numberOfLines={1}>
                <Text style={[type.t7, styles.authorName]}>{post?.nickname ?? "익명"}</Text>
                {authorMeta ? ` · ${authorMeta}` : ""}
              </Text>
            </Press>
          </View>

          {/* 2 본문 → 사진 → 좋아요·댓글 수. 글쓴이↔본문↔사진 12 */}
          <View style={[styles.gutter, styles.bodyBlock]}>
            {post?.trip ? (
              <TripReviewBody post={post} />
            ) : (
              <>
                {post?.content ? <Text style={type.t6}>{post.content}</Text> : null}
                {images.length > 0 && <ImageGrid images={images} />}
              </>
            )}
            <View style={styles.countRow}>
              {/* 하트+숫자 높이가 19라 누를 자리가 35였음 → hitSlop 13으로 45. 줄 높이는 그대로. 라벨에 개수까지 */}
              <Press
                onPress={onToggleLike}
                style={styles.likeBtn}
                scaleTo={0.92}
                hitSlop={LIKE_HIT}
                selected={liked}
                accessibilityLabel={`좋아요 ${likesCount ?? 0}개${liked ? ", 누르면 취소" : ""}`}
              >
                <Ionicons name={liked ? "heart" : "heart-outline"} size={iconSize.s} color={liked ? kit.red : kit.text3} />
                <Text style={type.t7}>{likesCount ?? 0}</Text>
              </Press>
              <Text style={type.t7}> · 댓글 {commentCount}</Text>
            </View>
          </View>

          {/* 3 댓글 — 본문에서 32. 댓글이 없으면 제목만(안내 문구 없이 아래 입력칸이 대신) */}
          <View style={[styles.gutter, styles.comments]}>
            <Text style={type.t5}>댓글{commentCount > 0 ? ` ${commentCount}` : ""}</Text>
            {comments.map((comment) => {
              const isMyComment = !!currentUserId && comment.user_id === currentUserId;
              return (
                <View key={comment.id} style={styles.commentRow}>
                  <View style={styles.commentHead}>
                    <Text style={[type.t7, styles.shrink]} numberOfLines={1}>
                      <Text style={[type.t7, styles.authorName]}>{comment.nickname ?? "익명"}</Text>
                      {` · ${formatRelativeDate(comment.created_at)}`}
                    </Text>
                    {isMyComment && (
                      // '삭제' 글자(12)에 hitSlop 10이라 누를 자리가 37×44 → 칸 너비 44 + 위아래 hitSlop 14로 44 넘게
                      <Press onPress={() => confirmDeleteComment(comment.id)} style={styles.commentDelete} hitSlop={DELETE_HIT} accessibilityLabel="댓글 삭제">
                        <Text style={type.t8}>삭제</Text>
                      </Press>
                    )}
                  </View>
                  <Text style={type.t6}>{comment.content}</Text>
                </View>
              );
            })}
          </View>
        </ScrollView>
      )}

      {/* 아래 고정 댓글 입력 — 탭 바를 숨겨서 아래 안전 영역은 여기서 띄움 */}
      {!failed && (
        <View style={[styles.inputBar, { paddingBottom: insets.bottom + spacing.sm }]}>
          {/* 와이어프레임 메모(2026-12-19): '등록'은 입력칸 밖이 아니라 칸 안쪽 오른쪽 끝 — 칸 하나로 읽히게 */}
          <View style={styles.field}>
            <TextInput
              style={[type.t6, styles.input]}
              placeholder="댓글 달기"
              accessibilityLabel="댓글 입력"
              placeholderTextColor={kit.text3}
              value={input}
              onChangeText={onInputChange}
              onSubmitEditing={onSubmitComment}
              returnKeyType="send"
            />
            <Press onPress={onSubmitComment} disabled={!canSend} style={styles.sendBtn} hitSlop={spacing.xs} accessibilityLabel={submittingComment ? "댓글 등록 중" : "댓글 등록"}>
              {submittingComment ? (
                <ActivityIndicator size="small" color={kit.red} />
              ) : (
                <Text style={[type.t6, styles.send, { color: canSend ? kit.red : kit.text3 }]}>등록</Text>
              )}
            </Press>
          </View>
        </View>
      )}
    </KeyboardAvoidingView>
  );
}

// ── Styles ────────────────────────────────────────────────────

// 누를 자리 44 맞춤 — 줄 높이를 늘리지 않으려고 칸 대신 hitSlop으로 넓힘
// (kit Press의 hitSlop은 숫자 하나만 받음)
const LIKE_HIT = 13;
const DELETE_HIT = 14;
// 누를 자리 최소(44) — 아래 입력칸·등록 버튼 높이도 이것. 40이면 기준보다 낮았음
const TOUCH = 44;
const FIELD_H = TOUCH;

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: ui.page },
  loadingWrap: { flex: 1, justifyContent: "center", alignItems: "center" },
  scrollContent: { paddingTop: spacing.sm, paddingBottom: rhythm.block },
  gutter: { paddingHorizontal: kit.gutter },

  title: { marginTop: spacing.xs },
  authorRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginTop: spacing.md },
  authorName: { color: kit.text1, fontWeight: type.t8.fontWeight },
  shrink: { flexShrink: 1 },
  strong: { color: kit.text1, fontWeight: type.t5.fontWeight },

  bodyBlock: { marginTop: spacing.md, gap: spacing.md },
  countRow: { flexDirection: "row", alignItems: "center" },
  likeBtn: { flexDirection: "row", alignItems: "center", gap: spacing.xs },

  // 여행후기(trip 기반) 본문
  tripBody: { gap: spacing.md },
  tripPlaceCard: { gap: spacing.sm, paddingTop: spacing.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: ui.line },
  tripPlaceHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.sm },

  comments: { marginTop: rhythm.block },
  // 댓글 줄 12 + 선, 이름↔내용 4
  commentRow: { paddingVertical: spacing.md, gap: spacing.xs, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: ui.line },
  commentHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.sm },
  commentDelete: { minWidth: TOUCH, alignItems: "flex-end" },

  inputBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: kit.gutter,
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: ui.line,
    backgroundColor: ui.page,
  },
  // 입력칸이 바탕과 같은 색이라 '댓글 달기' 글자만 떠 보였음(49회차 CI 사진) → 글쓰기 입력칸과 같은 연회색 칸.
  // 연회색 칸(field) 안에 입력 + '등록'을 함께 둠(와이어프레임 메모 2026-12-19)
  // 손 숫자 14·4·8 → spacing 토큰(왼쪽 14 → 12)
  field: { flex: 1, flexDirection: "row", alignItems: "center", minHeight: FIELD_H, paddingLeft: spacing.md, paddingRight: spacing.xs, borderRadius: corner.control, backgroundColor: ui.tint },
  input: { flex: 1, minHeight: FIELD_H, paddingVertical: spacing.sm, color: kit.text1 },
  sendBtn: { minWidth: FIELD_H, height: FIELD_H, paddingHorizontal: spacing.sm, alignItems: "center", justifyContent: "center" },
  send: { fontWeight: type.t5.fontWeight },
});
