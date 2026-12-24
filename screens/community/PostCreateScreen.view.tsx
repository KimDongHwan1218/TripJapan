import { View, StyleSheet, Image, ScrollView, KeyboardAvoidingView, Platform } from "react-native";
import Text, { TextInput } from "@/components/ui/Text";
import { Ionicons } from "@expo/vector-icons";
import { colors, radius } from "@/styles";
import { compose, corner, fine, iconSize, rhythm, tabular, text, ui } from "@/styles/foundation";
import { spacing } from "@/styles/spacing";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BottomCTA, Button, Chip, CTA_HEIGHT, kit, Press, type } from "@/components/kit";
import { BOARDS, getCategoryLabel } from "./utils/postSelectors";

// 칩 순서는 와이어프레임 ⑫(질문 후기 맛집 쇼핑 애니 자유) — 이름은 postSelectors의 짧은 이름 하나(따로 목록을 두지 않음)
const BOARD_ORDER = ["question", "review", "food", "shopping", "info", "free"];
const CHIPS = BOARD_ORDER.map((key) => BOARDS.find((b) => b.key === key)!).filter(Boolean);

const MAX_IMAGES = 10;
const TITLE_MAX = 60;

type Props = {
  boardType: string;
  title: string;
  body: string;
  images: string[];
  loading: boolean;
  /** 고치는 중이면 게시판은 바꿀 수 없음(목록 위치가 바뀌어 다른 글처럼 보임) */
  editing?: boolean;
  onChangeBoardType: (type: string) => void;
  onChangeTitle: (text: string) => void;
  onChangeBody: (text: string) => void;
  onPickImages: () => void;
  onRemoveImage: (index: number) => void;
  onSubmit: () => void;
  onCancel: () => void;
};

// 와이어프레임 ⑫(L4 흐름 전환): 탭 바 없음 · 뒤로 자리에 '취소' · 가운데 "글쓰기" · 아래 고정 '올리기'(빨강).
// 1 게시판 칩(라벨↔칩 8)·사진 칸(카메라 n/10, 칸 사이 8) → 24 → 2 제목(글자 수 n/60)·본문(사이 8) → 3 올리기.
// 2026-12-24(사용자 #284 국내 앱다움, talk-write-dense): 사진 칸 88→72·카메라 아이콘·"0/10" 붙여 쓰기(당근·번개장터 글쓰기),
// 칸 안 여백 14→12, 제목 오른쪽 글자 수, '대표' 딱지는 니루톡 목록 라벨과 같은 11/700.
// 뺀 문구: "사진이 있는 글이 첫 화면 사진 탭에 올라가요", 긴 본문 자리 표시 — 사진 칸을 위에 둔 순서가 대신 말함.
export default function PostCreateView({
  boardType,
  title,
  body,
  images,
  loading,
  editing = false,
  onChangeBoardType,
  onChangeTitle,
  onChangeBody,
  onPickImages,
  onRemoveImage,
  onSubmit,
  onCancel,
}: Props) {
  const insets = useSafeAreaInsets();

  // 이벤트 게시판에서 들어온 글은 게시판을 바꿀 수 없음(이벤트 참여 글)
  const isEvent = boardType.startsWith("event_");
  const boardLocked = isEvent || editing;
  const canSubmit = title.trim().length > 0 && body.trim().length > 0 && !loading;

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      {/* 상단: 뒤로 자리에 '취소'(onCancel — 작성 중 확인은 그대로), 제목은 가운데 */}
      <View style={[styles.top, { paddingTop: insets.top, height: 56 + insets.top }]}>
        <Press onPress={onCancel} style={styles.cancel} accessibilityLabel="취소">
          <Text style={[type.t6, { color: kit.text1 }]}>취소</Text>
        </Press>
        <View style={[styles.topTitle, { top: insets.top }]} pointerEvents="none">
          <Text style={type.t5}>{editing ? "글 고치기" : "글쓰기"}</Text>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        // 올리기 줄(BottomCTA)이 화면 위에 떠 있어서 그 높이만큼 아래를 비움
        contentContainerStyle={[styles.scrollContent, { paddingBottom: CTA_HEIGHT + insets.bottom + spacing.xl }]}
        keyboardShouldPersistTaps="handled"
      >
        {/* 1 게시판 — 이벤트 참여 글·고치는 중이면 고정 표시만 */}
        <Text style={[type.t8, styles.gutter]}>게시판</Text>
        {boardLocked ? (
          <Text style={[type.t6, styles.gutter, styles.boardFixed]}>{getCategoryLabel(boardType)}</Text>
        ) : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.row}
            keyboardShouldPersistTaps="handled"
          >
            {CHIPS.map((b) => (
              <Chip key={b.key} label={b.short} on={boardType === b.key} onPress={() => onChangeBoardType(b.key)} />
            ))}
          </ScrollView>
        )}

        {/* 사진 — 첫 칸이 추가(몇 장 골랐는지), 그 뒤로 고른 사진 */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={[styles.row, styles.photoRow]}
          keyboardShouldPersistTaps="handled"
        >
          {images.length < MAX_IMAGES && (
            <Press onPress={onPickImages} style={styles.photoAdd} accessibilityLabel="사진 추가">
              <Ionicons name="camera-outline" size={iconSize.l} color={kit.text2} />
              {/* 고른 장수만 빨강(당근식) — 띠배너 1/5처럼 붙여 쓰고 자릿수 폭 고정 */}
              <Text style={[type.t8, tabular]}>
                <Text style={images.length > 0 ? styles.countOn : null}>{images.length}</Text>/{MAX_IMAGES}
              </Text>
            </Press>
          )}
          {images.map((img, i) => (
            <View key={`${i}-${img}`} style={styles.photo}>
              <Image source={{ uri: img }} style={styles.photoImg} resizeMode="cover" />
              {i === 0 && (
                <View style={styles.coverBadge} pointerEvents="none">
                  <Text style={styles.coverText}>대표</Text>
                </View>
              )}
              {/* 한 장만 빼는 방법이 없어서 잘못 고른 사진을 빼려면 처음부터 다시 골라야 했음(2026-12-02 오토파일럿) */}
              <Press
                onPress={() => onRemoveImage(i)}
                outerStyle={styles.photoRemoveAt}
                style={styles.photoRemove}
                hitSlop={8}
                accessibilityLabel={`사진 ${i + 1} 빼기`}
              >
                <Ionicons name="close" size={iconSize.s} color={colors.textInverse} />
              </Press>
            </View>
          ))}
        </ScrollView>

        {/* 2 제목·본문 — 게시판·사진에서 32. 제목칸이 없으면 등록이 막혀서(usePostCreate가 제목 필수) 남김 */}
        <View style={[styles.field, styles.titleField]}>
          <TextInput
            style={[type.t5, styles.titleInput]}
            placeholder="제목"
            placeholderTextColor={kit.text3}
            value={title}
            onChangeText={onChangeTitle}
            maxLength={TITLE_MAX}
            returnKeyType="next"
          />
          {/* 60자에서 갑자기 안 써지면 고장처럼 보여서 몇 자 남았는지 보임(쓰기 시작하면) */}
          {title.length > 0 && (
            <Text style={[type.t8, tabular]} accessibilityLabel={`제목 ${title.length}자, 최대 ${TITLE_MAX}자`}>
              {title.length}/{TITLE_MAX}
            </Text>
          )}
        </View>
        <TextInput
          style={[type.t6, styles.field, styles.bodyInput]}
          placeholder="여행 이야기나 궁금한 것을 적어 주세요"
          placeholderTextColor={kit.text3}
          value={body}
          onChangeText={onChangeBody}
          multiline
          textAlignVertical="top"
        />
      </ScrollView>

      {/* 3 올리기 — 탭 바가 없는 화면이라 아래 안전 영역까지 */}
      <BottomCTA safe background={ui.page}>
        <Button label={editing ? "고친 내용 저장" : "올리기"} onPress={onSubmit} disabled={!canSubmit} loading={loading} outerStyle={{ flex: 1 }} />
      </BottomCTA>
    </KeyboardAvoidingView>
  );
}

const PHOTO = compose.photo;

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: ui.page },
  top: { flexDirection: "row", alignItems: "center", paddingHorizontal: spacing.sm, backgroundColor: ui.page },
  cancel: { minWidth: 44, height: 44, paddingHorizontal: spacing.md, alignItems: "center", justifyContent: "center" },
  topTitle: { position: "absolute", left: 0, right: 0, bottom: 0, alignItems: "center", justifyContent: "center" },

  scrollContent: { paddingTop: spacing.sm },
  gutter: { paddingHorizontal: kit.gutter },
  // 라벨↔칩 8, 칩·사진 칸 사이 8
  row: { paddingHorizontal: kit.gutter, paddingTop: spacing.sm, gap: spacing.sm },
  boardFixed: { paddingTop: spacing.sm, color: kit.text1, fontWeight: type.t5.fontWeight },
  photoRow: { paddingTop: spacing.md },

  photoAdd: {
    width: PHOTO,
    height: PHOTO,
    borderRadius: radius.md,
    borderCurve: "continuous",
    backgroundColor: ui.tint,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.xxs,
  },
  photo: { width: PHOTO, height: PHOTO, borderRadius: radius.md, borderCurve: "continuous", overflow: "hidden" },
  photoImg: { width: "100%", height: "100%" },
  coverBadge: {
    position: "absolute",
    left: spacing.xs,
    bottom: spacing.xs,
    paddingHorizontal: spacing.xs + spacing.xxs,
    paddingVertical: spacing.xxs,
    borderRadius: radius.xs,
    backgroundColor: colors.scrimStrong,
  },
  // 니루톡 목록 라벨(CommunityScreen labelText)과 같은 11/700
  coverText: { ...fine.note, fontWeight: text.t1.fontWeight, color: colors.textInverse },
  countOn: { color: colors.primary },
  photoRemoveAt: { position: "absolute", top: spacing.xs, right: spacing.xs },
  photoRemove: {
    width: iconSize.m,
    height: iconSize.m,
    borderRadius: radius.full,
    backgroundColor: colors.scrimStrong,
    alignItems: "center",
    justifyContent: "center",
  },

  // 46회차(design-loop): 맨바닥 글자칸 → 와이어프레임 ⑫처럼 칸 두 개(제목 → 12 → 본문 200). 칸 색은 리뷰 쓰기·프로필 닉네임과 같은 옅은 tint
  // (맨바닥일 땐 CI 사진에서 '제목'이 그냥 회색 제목 글자처럼 보여 누를 곳인지 몰랐음)
  field: { marginHorizontal: kit.gutter, paddingHorizontal: spacing.lg, borderRadius: corner.control, backgroundColor: ui.tint, color: kit.text1 },
  // 제목 칸은 글자 수를 오른쪽에 두려고 줄(View) + 입력칸 flex 1
  titleField: { marginTop: rhythm.block, flexDirection: "row", alignItems: "center", gap: spacing.sm },
  titleInput: { flex: 1, paddingVertical: spacing.md, color: kit.text1 },
  bodyInput: { marginTop: spacing.sm, minHeight: compose.bodyMin, paddingVertical: spacing.md },
});
