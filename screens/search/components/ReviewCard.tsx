import { useState } from "react";
import { View, Image, FlatList, StyleSheet, ScrollView, TouchableOpacity, Linking, NativeSyntheticEvent, NativeScrollEvent, useWindowDimensions } from "react-native";
import Text from "@/components/ui/Text";
import { Ionicons } from "@expo/vector-icons";
import { colors, spacing, radius, shadows } from "@/styles";
import { Review } from "../hooks/usePlaceDetail";
import Button from "@/components/ui/Button";
import ImageGrid from "@/components/ui/ImageGrid";
import ImageLightbox from "@/components/ui/ImageLightbox";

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
  const withinEditWindow = Date.now() - new Date(review.created_at).getTime() < REVIEW_EDIT_WINDOW_MS;

  return (
    <View style={styles.reviewCard}>
      <View style={styles.reviewerRow}>
        {review.profile_image ? (
          <Image source={{ uri: review.profile_image }} style={styles.reviewerAvatar} />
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
        <TouchableOpacity onPress={() => setExpanded((prev) => !prev)}>
          <Text style={styles.reviewMoreText}>{expanded ? "접기" : "더보기"}</Text>
        </TouchableOpacity>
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
              <TouchableOpacity onPress={() => onEdit?.(review)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                <Text style={styles.reviewEditText}>수정</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => onDelete?.(review.id)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                <Text style={styles.reviewDeleteText}>삭제</Text>
              </TouchableOpacity>
            </>
          ) : null
        ) : (
          <TouchableOpacity onPress={() => onReport?.(review.id)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Text style={styles.reviewReportText}>신고</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

export const CATEGORY_LABEL: Record<string, string> = {
  locker: "코인락커",
  charging: "충전",
  attraction: "관광지",
  restaurant: "맛집",
  cafe: "카페",
  shopping: "쇼핑",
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
