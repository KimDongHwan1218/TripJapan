import { useState } from "react";
import { View, Image, StyleSheet } from "react-native";
import { Press, Stars } from "@/components/kit";
import Text from "@/components/ui/Text";
import { Ionicons } from "@expo/vector-icons";
import { colors, radius, spacing } from "@/styles";
import { tabular, text, ui } from "@/styles/foundation";
import { Review } from "../hooks/usePlaceDetail";
import ImageGrid from "@/components/ui/ImageGrid";
import { realProfileImage } from "@/constants/profile";
import { PLACE_CATEGORY_LABEL } from "@/constants/placeCategories";

const REVIEW_MAX_LENGTH = 120;
const REVIEW_EDIT_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;
// 더 보기·수정·삭제·신고는 12 글자(줄 높이 17)라 hitSlop 8이면 누르는 높이가 33 — 손가락 기준 44에 모자랐음 → 14(17 + 28 = 45)
const ACTION_HIT_SLOP = 14;

export function ReviewCard({
  review,
  isMine,
  onDelete,
  onReport,
  onEdit,
}: {
  review: Review;
  isMine: boolean;
  onDelete?: (reviewId: number) => void;
  onReport?: (reviewId: number) => void;
  onEdit?: (review: Review) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const isLong = review.content.length > REVIEW_MAX_LENGTH;
  const displayContent =
    !isLong || expanded ? review.content : `${review.content.slice(0, REVIEW_MAX_LENGTH)}…`;
  const withinEditWindow = Date.now() - new Date(review.created_at).getTime() < REVIEW_EDIT_WINDOW_MS;

  return (
    <View style={styles.reviewCard}>
      <View style={styles.reviewerRow}>
        {realProfileImage(review.profile_image) ? (
          <Image source={{ uri: realProfileImage(review.profile_image)! }} style={styles.reviewerAvatar} />
        ) : (
          <View style={[styles.reviewerAvatar, styles.reviewerAvatarPlaceholder]}>
            <Ionicons name="person" size={16} color={colors.neutral300} />
          </View>
        )}
        <Text style={styles.reviewerName} numberOfLines={1}>{review.nickname ?? "익명"}</Text>
        <Text style={styles.reviewDate}>
          {new Date(review.created_at).toLocaleDateString("ko-KR", { year: "numeric", month: "short", day: "numeric" })}
        </Text>
      </View>

      {/* 별은 kit Stars 하나(DESIGN.md: 넓은 자리·리뷰는 별 다섯 개) — 예전엔 손으로 그린 빈 별(outline)이라
          장소 상세 제목 아래 별과 모양·색이 달랐고 스크린리더가 별점을 읽지 못했음 */}
      <Stars value={review.rating} size={16} />

      {review.title ? <Text style={styles.reviewTitle}>{review.title}</Text> : null}
      <Text style={styles.reviewContent}>{displayContent}</Text>
      {isLong && (
        <Press onPress={() => setExpanded((prev) => !prev)} scaleTo={0.94} hitSlop={ACTION_HIT_SLOP} style={styles.textLink}>
          <Text style={styles.reviewMoreText}>{expanded ? "접기" : "더 보기"}</Text>
        </Press>
      )}
      {review.image_urls.length > 0 && (
        <View style={styles.reviewImageWrap}>
          <ImageGrid images={review.image_urls} />
        </View>
      )}

      <View style={styles.reviewActionsRow}>
        {isMine ? (
          withinEditWindow ? (
            <>
              <Press onPress={() => onEdit?.(review)} scaleTo={0.94} hitSlop={ACTION_HIT_SLOP} style={styles.textLink}>
                <Text style={styles.reviewEditText}>수정</Text>
              </Press>
              <Press onPress={() => onDelete?.(review.id)} scaleTo={0.94} hitSlop={ACTION_HIT_SLOP} style={styles.textLink}>
                <Text style={styles.reviewDeleteText}>삭제</Text>
              </Press>
            </>
          ) : null
        ) : (
          <Press onPress={() => onReport?.(review.id)} scaleTo={0.94} hitSlop={ACTION_HIT_SLOP} style={styles.textLink}>
            <Text style={styles.reviewReportText}>신고</Text>
          </Press>
        )}
      </View>
    </View>
  );
}

export const CATEGORY_LABEL: Record<string, string> = {
  locker: "코인락커",
  charging: "충전",
  ...PLACE_CATEGORY_LABEL,
};

// 글자는 foundation 단계(t6 본문·t8 보조)로 — 예전엔 14·12를 손 숫자로 써서 장소 상세 다른 구역과 줄 높이·잉크가 달랐음
const styles = StyleSheet.create({
  reviewCard: {
    paddingVertical: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
    gap: spacing.sm,
  },
  reviewerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  reviewerAvatar: { width: 26, height: 26, borderRadius: radius.md, borderCurve: "continuous", backgroundColor: colors.neutral100 },
  reviewerAvatarPlaceholder: { justifyContent: "center", alignItems: "center" },
  reviewerName: { ...text.t6, flex: 1, fontWeight: "600", color: ui.ink },
  // 날짜 숫자는 자릿수 폭 고정(tabular) — 리뷰마다 "2026. 12. 1."과 "12. 24."처럼 폭이 달라 오른쪽 끝이 들쭉날쭉했음
  reviewDate: { ...text.t8, ...tabular, fontWeight: "400" },
  reviewTitle: { ...text.t6, fontWeight: "700", color: ui.ink },
  reviewContent: text.t6,
  reviewMoreText: { ...text.t8, marginTop: spacing.xxs },
  reviewImageWrap: { marginTop: spacing.xs },
  textLink: { alignSelf: "flex-start" }, // 줄어듦이 글자 가운데서 일어나게(Press 안쪽 박스가 줄 폭으로 늘어나지 않게)
  reviewActionsRow: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: spacing.lg,
    marginTop: spacing.xxs,
  },
  reviewEditText: text.t8,
  reviewDeleteText: { ...text.t8, color: colors.danger },
  reviewReportText: text.t8,
});
