import { useState } from "react";
import { View, Image, StyleSheet } from "react-native";
import { Press } from "@/components/kit";
import Text from "@/components/ui/Text";
import { Ionicons } from "@expo/vector-icons";
import { colors, radius } from "@/styles";
import { Review } from "../hooks/usePlaceDetail";
import ImageGrid from "@/components/ui/ImageGrid";
import { realProfileImage } from "@/constants/profile";
import { PLACE_CATEGORY_LABEL } from "@/constants/placeCategories";

const REVIEW_MAX_LENGTH = 120;
const REVIEW_EDIT_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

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
  // created_at을 못 읽으면(NaN) toLocaleDateString이 영어 'Invalid Date'를 그대로 그렸음(테스트 33차 의심점) → 날짜 글자를 아예 숨김
  const createdMs = new Date(review.created_at).getTime();
  const hasDate = Number.isFinite(createdMs);
  // 날짜를 모르면 수정·삭제도 숨김(일부러 유지). 7일 규칙은 서버가 최종 판단하므로 버튼을 보여도 막히긴 하지만,
  // 누른 뒤에야 "기간이 지났어요" 오류를 보는 것보다 처음부터 안 보이는 편이 덜 헷갈림. 깨진 날짜는 서버 응답 이상이라 드물고,
  // 보여 줬다가 잘못 열어 주는 쪽(지난 리뷰 수정 시도)보다 닫아 두는 쪽이 안전
  const withinEditWindow = hasDate && Date.now() - createdMs < REVIEW_EDIT_WINDOW_MS;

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
        {hasDate ? (
          <Text style={styles.reviewDate}>
            {new Date(createdMs).toLocaleDateString("ko-KR", { year: "numeric", month: "short", day: "numeric" })}
          </Text>
        ) : null}
      </View>

      <View style={styles.reviewCardTop}>
        <View style={styles.stars}>
          {[1, 2, 3, 4, 5].map((s) => (
            <Ionicons
              key={s}
              name={s <= review.rating ? "star" : "star-outline"}
              size={16}
              color={s <= review.rating ? colors.warning : colors.neutral300}
            />
          ))}
        </View>
      </View>

      {review.title ? <Text style={styles.reviewTitle}>{review.title}</Text> : null}
      <Text style={styles.reviewContent}>{displayContent}</Text>
      {isLong && (
        <Press onPress={() => setExpanded((prev) => !prev)} scaleTo={0.94} hitSlop={8} style={styles.textLink}>
          <Text style={styles.reviewMoreText}>{expanded ? "접기" : "더보기"}</Text>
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
              <Press onPress={() => onEdit?.(review)} scaleTo={0.94} hitSlop={8} style={styles.textLink}>
                <Text style={styles.reviewEditText}>수정</Text>
              </Press>
              <Press onPress={() => onDelete?.(review.id)} scaleTo={0.94} hitSlop={8} style={styles.textLink}>
                <Text style={styles.reviewDeleteText}>삭제</Text>
              </Press>
            </>
          ) : null
        ) : (
          <Press onPress={() => onReport?.(review.id)} scaleTo={0.94} hitSlop={8} style={styles.textLink}>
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

const styles = StyleSheet.create({
  reviewCard: {
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
    gap: 8,
  },
  reviewerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  reviewerAvatar: { width: 26, height: 26, borderRadius: radius.md, borderCurve: "continuous", backgroundColor: colors.neutral100 },
  reviewerAvatarPlaceholder: { justifyContent: "center", alignItems: "center" },
  reviewerName: { flex: 1, fontSize: 14, fontWeight: "600", color: colors.textPrimary },
  reviewDate: { fontSize: 12, color: colors.textTertiary },
  reviewCardTop: {
    flexDirection: "row",
    alignItems: "center",
  },
  stars: { flexDirection: "row", gap: 2 },
  reviewTitle: { fontSize: 14, fontWeight: "700", color: colors.textPrimary },
  reviewContent: { fontSize: 14, color: colors.textSecondary, lineHeight: 20 },
  reviewMoreText: { fontSize: 12, color: colors.textTertiary, fontWeight: "600", marginTop: 2 },
  reviewImageWrap: { marginTop: 4 },
  textLink: { alignSelf: "flex-start" }, // 줄어듦이 글자 가운데서 일어나게(Press 안쪽 박스가 줄 폭으로 늘어나지 않게)
  reviewActionsRow: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 16,
    marginTop: 2,
  },
  reviewEditText: { fontSize: 12, fontWeight: "600", color: colors.textTertiary },
  reviewDeleteText: { fontSize: 12, fontWeight: "600", color: colors.danger },
  reviewReportText: { fontSize: 12, fontWeight: "600", color: colors.textTertiary },
});
