import { View, StyleSheet, TouchableOpacity, Image, ScrollView, KeyboardAvoidingView, Platform, ActivityIndicator } from "react-native";
import Text, { TextInput } from "@/components/ui/Text";
import { useRoute, useNavigation } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { useReviewWrite } from "./hooks/useReviewWrite";
import { koreanOnly } from "@/utils/korean";
import Header from "@/components/Header/Header";
import { layout, colors, spacing, typography, radius } from "@/styles";

type ReviewWriteParams = {
  placeId: number;
  placeName: string;
  existingReview?: { id: number; rating: number; title: string | null; content: string; image_urls: string[] };
};

export default function ReviewWriteScreen() {
  // 디자인 시안: B = 탭바 숨김(진단 G6). 실제 숨김은 MainTabNavigator의 TABBAR_HIDE_VARIANT가 처리
  const route = useRoute();
  const navigation = useNavigation();
  const { placeId, placeName, existingReview } = route.params as ReviewWriteParams;

  const {
    isEditMode,
    rating, setRating,
    content, setContent,
    images,
    maxImages,
    loading,
    pickImages,
    removeImage,
    submit,
  } = useReviewWrite(placeId, existingReview);
  const ready = rating > 0 && content.trim().length > 0;

  return (
    <View style={styles.container}>
      <Header backwardButton="simple" title={isEditMode ? "리뷰 수정" : "리뷰 작성"} />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView contentContainerStyle={styles.content}>
          {/* 일본어 이름은 보여 주지 않음(화면에 일본어 금지 — 마クドナルド가 떴음) */}
          {koreanOnly(placeName) ? <Text style={styles.placeName}>{placeName}</Text> : null}

          {/* 별점 */}
          <View style={styles.ratingSection}>
            <Text style={styles.label}>별점</Text>
            <View style={styles.stars}>
              {[1, 2, 3, 4, 5].map((star) => (
                <TouchableOpacity
                  key={star}
                  onPress={() => setRating(star)}
                  accessibilityRole="button"
                  accessibilityLabel={`별점 ${star}점`}
                  accessibilityState={{ selected: star === rating }}
                >
                  <Ionicons
                    name={star <= rating ? "star" : "star-outline"}
                    size={32}
                    color={star <= rating ? colors.warning : colors.neutral300}
                  />
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* 제목 칸은 없앰(2026-11-26 사용자 "선택으로 하지 말고 없애") — 예전 리뷰의 제목은 수정해도 그대로 남음 */}

          {/* 내용 */}
          <Text style={styles.label}>내용</Text>
          <TextInput
            value={content}
            onChangeText={setContent}
            placeholder="방문 경험을 자세히 알려주세요"
            style={[styles.input, styles.textArea]}
            multiline
            placeholderTextColor={colors.textTertiary}
          />

          {/* 이미지 */}
          <Text style={styles.label}>사진 (선택, 최대 {maxImages}장)</Text>
          <View style={styles.imageRow}>
            {images.map((uri) => (
              <View key={uri} style={styles.imageThumbWrap}>
                <Image source={{ uri }} style={styles.previewImage} resizeMode="cover" />
                <TouchableOpacity
                  style={styles.removeImageBtn}
                  onPress={() => removeImage(uri)}
                  accessibilityRole="button"
                  accessibilityLabel="사진 빼기"
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Ionicons name="close-circle" size={20} color={colors.textWhite} />
                </TouchableOpacity>
              </View>
            ))}
            {images.length < maxImages && (
              <TouchableOpacity style={styles.imageArea} onPress={pickImages}>
                <View style={styles.imagePlaceholder}>
                  <Ionicons name="camera-outline" size={32} color={colors.neutral500} />
                  <Text style={styles.imagePlaceholderText}>사진 추가</Text>
                </View>
              </TouchableOpacity>
            )}
          </View>

          {/* 제출 버튼 */}
          {/* 별점·내용을 넣기 전엔 비활성(마디아 영상: 입력 전 주 버튼은 비활성 — 예전엔 눌러야 경고가 떴음) */}
          <TouchableOpacity
            style={[styles.submitBtn, (loading || !ready) && { opacity: 0.35 }]}
            onPress={() => submit(() => navigation.goBack())}
            disabled={loading || !ready}
          >
            {loading ? (
              <ActivityIndicator color={colors.textWhite} />
            ) : (
              <Text style={styles.submitText}>{isEditMode ? "수정 완료" : "리뷰 등록하기"}</Text>
            )}
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { ...layout.screen },
  content: { padding: spacing.lg, gap: spacing.lg },

  placeName: { fontSize: 16, fontWeight: "700", color: colors.textPrimary },

  ratingSection: { gap: spacing.sm },
  stars: { flexDirection: "row", gap: spacing.sm },

  label: { ...typography.emphasis, color: colors.textPrimary },

  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
    fontSize: 14,
    color: colors.textPrimary,
    backgroundColor: colors.surface,
  },
  textArea: { height: 120, textAlignVertical: "top" },

  imageRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  imageArea: {
    width: 120,
    height: 120,
    borderRadius: radius.md,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: colors.border,
    borderStyle: "dashed",
  },
  imagePlaceholder: { flex: 1, justifyContent: "center", alignItems: "center", gap: spacing.xs },
  imagePlaceholderText: { ...typography.caption, color: colors.textTertiary },
  imageThumbWrap: { width: 120, height: 120, borderRadius: radius.md, overflow: "hidden" },
  previewImage: { width: "100%", height: "100%" },
  removeImageBtn: {
    position: "absolute",
    top: 4,
    right: 4,
    backgroundColor: "rgba(0,0,0,0.5)",
    borderRadius: radius.sm, borderCurve: "continuous",
  },

  submitBtn: {
    ...layout.strongbutton,
    marginTop: spacing.sm,
  },
  submitText: { ...typography.strongbutton },
});
