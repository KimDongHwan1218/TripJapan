import { View, StyleSheet, Image, ScrollView, KeyboardAvoidingView, Platform } from "react-native";
import Text, { TextInput } from "@/components/ui/Text";
import { useRoute, useNavigation } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { useReviewWrite } from "./hooks/useReviewWrite";
import { koreanOnly } from "@/utils/korean";
import { BottomCTA, Button, PlaceAsset, Press, kit, type } from "@/components/kit";
import { CATEGORY_LABEL } from "@/screens/search/components/ReviewCard";
import { corner, iconSize, rhythm, tabular, ui } from "@/styles/foundation";
import { spacing } from "@/styles/spacing";
import { useSafeAreaInsets } from "react-native-safe-area-context";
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
// 별 40 → 36: 배민·여기어때 리뷰 쓰기의 별(약 32~36, korean-app-feel.md 추정)보다 커서 별점 구역만 붕 떠 보였음
const STAR = 36;

// 정보 구조(ia-audit 리뷰 쓰기, 2026-12-03 오토파일럿 15회차):
// 1순위 '어느 장소인지' — 이름이 일본어면 숨겨서 화면에 아무 단서가 없었음 → 사진·카테고리 카드(이름 없으면 '이 장소')
// 2순위 별점 — 크게, 고른 점수를 말로('좋아요'). 3 내용 4 사진(가로 줄). 등록은 스크롤 끝 → 아래 고정(키보드 위에서도 보이게)
// 디자인 루프 45회차: 와이어프레임 L4(흐름 전환) 골격을 글쓰기 ⑫와 맞춤 — 회색 바탕 + 흰 카드 4장이던 것을
// 흰 바탕 · 뒤로 자리에 '취소' · 가운데 제목 · 구역 사이 32(→ 24, 12-25)로. 카드 테두리 대신 여백이 묶음을 나눔
export default function ReviewWriteScreen() {
  // 탭바 숨김은 MainTabNavigator HIDE_TABBAR
  const route = useRoute();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { placeId, placeName, placeThumb, placeCategory, existingReview } = route.params as ReviewWriteParams;

  const { isEditMode, rating, setRating, content, setContent, images, maxImages, loading, pickImages, removeImage, submit } = useReviewWrite(
    placeId,
    existingReview,
    () => navigation.goBack(),
  );
  const ready = rating > 0 && content.trim().length > 0;
  // 일본어 이름은 보여 주지 않음(화면에 일본어 금지 — 마クドナルド가 떴음)
  const name = koreanOnly(placeName);
  const category = placeCategory ? CATEGORY_LABEL[placeCategory] ?? null : null;

  return (
    <View style={s.screen}>
      {/* 상단: 뒤로 자리에 '취소', 제목 가운데(글쓰기 ⑫와 같은 L4 머리) */}
      <View style={[s.top, { paddingTop: insets.top, height: 56 + insets.top }]}>
        <Press onPress={() => navigation.goBack()} style={s.cancel} accessibilityLabel="취소">
          <Text style={[type.t6, { color: kit.text1 }]}>취소</Text>
        </Press>
        <View style={[s.topTitle, { top: insets.top }]} pointerEvents="none">
          <Text style={type.t5}>{isEditMode ? "리뷰 고치기" : "리뷰 쓰기"}</Text>
        </View>
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
        <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          {/* ① 어느 장소 — 카드 없이 한 줄 */}
          <View style={s.placeRow}>
            <PlaceAsset uri={placeThumb} category={placeCategory} size={48} />
            <View style={{ flex: 1 }}>
              <Text style={type.t5} numberOfLines={1}>{name || "이 장소"}</Text>
              {category ? <Text style={[type.t7, { color: kit.text3 }]}>{category}</Text> : null}
            </View>
          </View>

          {/* ② 별점 */}
          <View style={s.rating}>
            <Text style={type.t3}>어땠나요?</Text>
            <View style={s.stars}>
              {[1, 2, 3, 4, 5].map((star) => (
                <Press key={star} onPress={() => setRating(star)} scaleTo={0.85} accessibilityLabel={`별 ${star}개`}>
                  <Ionicons name={star <= rating ? "star" : "star-outline"} size={STAR} color={star <= rating ? colors.warning : kit.line} />
                </Press>
              ))}
            </View>
            <Text style={[type.t6, rating ? { color: kit.text1, fontWeight: type.t5.fontWeight } : { color: kit.text3 }]}>
              {rating ? RATING_WORD[rating] : "별을 눌러 골라 주세요"}
            </Text>
          </View>

          {/* 제목 칸은 없앰(2026-11-26 사용자 "선택으로 하지 말고 없애") — 예전 리뷰의 제목은 수정해도 그대로 남음 */}

          {/* ③ 사진(선택) — 가로 줄, 첫 칸이 추가(개수는 칸 안에). 46회차: 글쓰기 ⑫처럼 사진을 글 칸 위로 — 맨 아래였을 땐 CI 사진에서 추가 칸이 리뷰 올리기 버튼 위에서 반쯤 잘려 보였음 */}
          <View>
            <Text style={[type.t8, s.photoLabel]}>사진</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.photoRow} keyboardShouldPersistTaps="handled">
              {images.length < maxImages && (
                <Press onPress={pickImages} style={s.photoAdd} accessibilityLabel="사진 추가">
                  <Ionicons name="add" size={iconSize.l} color={kit.text2} />
                  <Text style={[type.t8, tabular, { color: kit.text2 }]}>{images.length}/{maxImages}</Text>
                </Press>
              )}
              {images.map((uri) => (
                <View key={uri} style={s.photo}>
                  <Image source={{ uri }} style={s.photoImg} resizeMode="cover" />
                  <Press onPress={() => removeImage(uri)} style={s.photoRemove} accessibilityLabel="사진 빼기" scaleTo={0.85}>
                    <Ionicons name="close" size={iconSize.s} color={colors.textInverse} />
                  </Press>
                </View>
              ))}
            </ScrollView>
          </View>
          {/* ④ 내용 — 옅은 칸 하나(글쓰기 ⑫ 사진 칸과 같은 tint) */}
          <TextInput
            value={content}
            onChangeText={setContent}
            placeholder="무엇이 좋았는지, 다음 사람이 알면 좋을 것을 적어 주세요"
            style={[type.t6, s.textArea]}
            multiline
            textAlignVertical="top"
            placeholderTextColor={kit.text3}
          />

        </ScrollView>
      </KeyboardAvoidingView>

      {/* 별점·내용을 넣기 전엔 비활성(마디아 영상: 입력 전 주 버튼은 비활성 — 예전엔 눌러야 경고가 떴음) */}
      <BottomCTA background={ui.page} safe>
        <View style={{ flex: 1 }}>
          <Button label={isEditMode ? "고친 내용 저장" : "리뷰 올리기"} onPress={() => submit(() => navigation.goBack())} disabled={!ready} loading={loading} />
        </View>
      </BottomCTA>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: ui.page },
  top: { flexDirection: "row", alignItems: "center", paddingHorizontal: spacing.sm, backgroundColor: ui.page },
  cancel: { minWidth: 44, height: 44, paddingHorizontal: spacing.md, alignItems: "center", justifyContent: "center" },
  topTitle: { position: "absolute", left: 0, right: 0, bottom: 0, alignItems: "center", justifyContent: "center" },
  // 구역(장소 → 별점 → 사진 → 내용) 사이 32 → rhythm.block 24(사용자 #284 국내 앱다움): 32일 땐 S23에서 글 칸이
  // 첫 화면 아래로 밀려 스크롤해야 보였음. 위 여백도 16 → 12(상단 바 바로 아래 장소 줄이 떠 보였음)
  content: { paddingHorizontal: kit.gutter, paddingTop: spacing.md, paddingBottom: spacing.xl, gap: rhythm.block },
  // 장소 줄 아래 얇은 구분선 — 배민·여기어때 리뷰 쓰기처럼 '어느 곳' 머리와 입력 구역을 선으로 끊음(여백만으론 장소 줄이 별점과 붙어 보였음)
  placeRow: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingBottom: spacing.lg, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: ui.line },
  rating: { alignItems: "center", gap: spacing.sm },
  stars: { flexDirection: "row", gap: spacing.xs },
  textArea: { minHeight: 140, color: kit.text1, padding: spacing.lg, borderRadius: corner.control, backgroundColor: ui.tint },
  photoLabel: { color: kit.text3, marginBottom: rhythm.inner },
  photoRow: { gap: spacing.sm },
  photoAdd: { width: PHOTO, height: PHOTO, borderRadius: corner.control, backgroundColor: ui.tint, alignItems: "center", justifyContent: "center", gap: spacing.xxs },
  photo: { width: PHOTO, height: PHOTO, borderRadius: corner.control, overflow: "hidden" },
  photoImg: { width: "100%", height: "100%" },
  photoRemove: { position: "absolute", top: spacing.xs, right: spacing.xs, width: 22, height: 22, borderRadius: 11, backgroundColor: "rgba(0,0,0,0.55)", alignItems: "center", justifyContent: "center" },
});
