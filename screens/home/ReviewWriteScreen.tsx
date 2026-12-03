import { View, StyleSheet, Image, ScrollView, KeyboardAvoidingView, Platform } from "react-native";
import Text, { TextInput } from "@/components/ui/Text";
import { useRoute, useNavigation } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { useReviewWrite } from "./hooks/useReviewWrite";
import { koreanOnly } from "@/utils/korean";
import { BottomCTA, Button, Card, PlaceAsset, Press, SubTop, kit, type } from "@/components/kit";
import { CATEGORY_LABEL } from "@/screens/search/components/ReviewCard";
import { corner } from "@/styles/foundation";
import { colors } from "@/styles";

type ReviewWriteParams = {
  placeId: number;
  placeName: string;
  placeThumb?: string | null;
  placeCategory?: string | null;
  existingReview?: { id: number; rating: number; title: string | null; content: string; image_urls: string[] };
};

const RATING_WORD = ["", "별로예요", "그저 그래요", "괜찮아요", "좋아요", "최고예요"];
const PHOTO = 88;

// 정보 구조(ia-audit 리뷰 쓰기, 2026-12-03 오토파일럿 15회차):
// 1순위 '어느 장소인지' — 이름이 일본어면 숨겨서 화면에 아무 단서가 없었음 → 사진·카테고리 카드(이름 없으면 '이 장소')
// 2순위 별점 — 크게, 고른 점수를 말로('좋아요'). 3 내용 4 사진(가로 줄). 등록은 스크롤 끝 → 아래 고정(키보드 위에서도 보이게)
export default function ReviewWriteScreen() {
  // 탭바 숨김은 MainTabNavigator HIDE_TABBAR
  const route = useRoute();
  const navigation = useNavigation();
  const { placeId, placeName, placeThumb, placeCategory, existingReview } = route.params as ReviewWriteParams;

  const { isEditMode, rating, setRating, content, setContent, images, maxImages, loading, pickImages, removeImage, submit } = useReviewWrite(
    placeId,
    existingReview,
  );
  const ready = rating > 0 && content.trim().length > 0;
  // 일본어 이름은 보여 주지 않음(화면에 일본어 금지 — 마クドナルド가 떴음)
  const name = koreanOnly(placeName);
  const category = placeCategory ? CATEGORY_LABEL[placeCategory] ?? null : null;

  return (
    <View style={s.screen}>
      <SubTop onBack={() => navigation.goBack()} title={isEditMode ? "리뷰 고치기" : "리뷰 쓰기"} background={kit.bg} />

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
        <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          {/* ① 어느 장소 */}
          <Card style={s.placeCard}>
            <PlaceAsset uri={placeThumb} category={placeCategory} size={48} />
            <View style={{ flex: 1 }}>
              <Text style={type.t5} numberOfLines={1}>{name || "이 장소"}</Text>
              {category ? <Text style={[type.t7, { color: kit.text3 }]}>{category}</Text> : null}
            </View>
          </Card>

          {/* ② 별점 */}
          <Card style={s.ratingCard}>
            <Text style={type.t4}>어땠나요?</Text>
            <View style={s.stars}>
              {[1, 2, 3, 4, 5].map((star) => (
                <Press key={star} onPress={() => setRating(star)} scaleTo={0.85} accessibilityLabel={`별 ${star}개`}>
                  <Ionicons name={star <= rating ? "star" : "star-outline"} size={40} color={star <= rating ? colors.warning : kit.line} />
                </Press>
              ))}
            </View>
            <Text style={[type.t6, { color: rating ? kit.text1 : kit.text3, fontWeight: rating ? "600" : "400" }]}>
              {rating ? RATING_WORD[rating] : "별을 눌러 골라 주세요"}
            </Text>
          </Card>

          {/* 제목 칸은 없앰(2026-11-26 사용자 "선택으로 하지 말고 없애") — 예전 리뷰의 제목은 수정해도 그대로 남음 */}

          {/* ③ 내용 */}
          <Card style={s.box}>
            <TextInput
              value={content}
              onChangeText={setContent}
              placeholder="무엇이 좋았는지, 다음 사람이 알면 좋을 것을 적어 주세요"
              style={[type.t6, s.textArea]}
              multiline
              textAlignVertical="top"
              placeholderTextColor={kit.text3}
            />
          </Card>

          {/* ④ 사진(선택) — 가로 줄, 첫 칸이 추가 */}
          <View>
            <Text style={[type.t7, s.photoLabel]}>사진 (선택) {images.length}/{maxImages}</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.photoRow} keyboardShouldPersistTaps="handled">
              {images.length < maxImages && (
                <Press onPress={pickImages} style={s.photoAdd} accessibilityLabel="사진 추가">
                  <Ionicons name="camera-outline" size={24} color={kit.text2} />
                </Press>
              )}
              {images.map((uri) => (
                <View key={uri} style={s.photo}>
                  <Image source={{ uri }} style={s.photoImg} resizeMode="cover" />
                  <Press onPress={() => removeImage(uri)} style={s.photoRemove} accessibilityLabel="사진 빼기" scaleTo={0.85}>
                    <Ionicons name="close" size={14} color="#FFFFFF" />
                  </Press>
                </View>
              ))}
            </ScrollView>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* 별점·내용을 넣기 전엔 비활성(마디아 영상: 입력 전 주 버튼은 비활성 — 예전엔 눌러야 경고가 떴음) */}
      <BottomCTA background={kit.bg} safe>
        <View style={{ flex: 1 }}>
          <Button label={isEditMode ? "고친 내용 저장" : "리뷰 올리기"} onPress={() => submit(() => navigation.goBack())} disabled={!ready} loading={loading} />
        </View>
      </BottomCTA>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: kit.bg },
  content: { paddingHorizontal: kit.gutter, paddingTop: 8, paddingBottom: 140, gap: 12 },
  placeCard: { flexDirection: "row", alignItems: "center", gap: 12, padding: 16 },
  ratingCard: { alignItems: "center", paddingVertical: 24, paddingHorizontal: 16, gap: 12 },
  stars: { flexDirection: "row", gap: 6 },
  box: { padding: 16 },
  textArea: { minHeight: 120, color: kit.text1, padding: 0 },
  photoLabel: { color: kit.text3, marginBottom: 8, marginTop: 4 },
  photoRow: { gap: 8 },
  photoAdd: { width: PHOTO, height: PHOTO, borderRadius: corner.control, backgroundColor: kit.line, alignItems: "center", justifyContent: "center" },
  photo: { width: PHOTO, height: PHOTO, borderRadius: corner.control, overflow: "hidden" },
  photoImg: { width: "100%", height: "100%" },
  photoRemove: { position: "absolute", top: 4, right: 4, width: 22, height: 22, borderRadius: 11, backgroundColor: "rgba(0,0,0,0.55)", alignItems: "center", justifyContent: "center" },
});
