import { View, StyleSheet, Image, ScrollView, KeyboardAvoidingView, Platform } from "react-native";
import Text, { TextInput } from "@/components/ui/Text";
import { Ionicons } from "@expo/vector-icons";
import { colors } from "@/styles";
import { corner, iconSize, rhythm, ui } from "@/styles/foundation";
import { spacing } from "@/styles/spacing";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BottomCTA, Button, Chip, CTA_HEIGHT, kit, Press, type } from "@/components/kit";
import { BOARDS, getCategoryLabel } from "./utils/postSelectors";

// 칩 순서는 와이어프레임 ⑫(질문 후기 맛집 쇼핑 애니 자유) — 이름은 postSelectors의 짧은 이름 하나(따로 목록을 두지 않음)
const BOARD_ORDER = ["question", "review", "food", "shopping", "info", "free"];
const CHIPS = BOARD_ORDER.map((key) => BOARDS.find((b) => b.key === key)!).filter(Boolean);

const MAX_IMAGES = 10;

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
// 1 게시판 칩(라벨↔칩 8)·사진 칸(+ n / 10, 칸 사이 8) → 32 → 2 제목·본문(사이 12) → 3 올리기.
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
      {/* 56 = 상단 바 높이(SubTop과 같은 자리) — 배치 값이라 토큰 아님 */}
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
              <Ionicons name="add" size={iconSize.l} color={kit.text2} />
              <Text style={type.t8}>{images.length} / {MAX_IMAGES}</Text>
            </Press>
          )}
          {images.map((img, i) => (
            <View key={`${i}-${img}`} style={styles.photo}>
              <Image source={{ uri: img }} style={styles.photoImg} resizeMode="cover" />
              {i === 0 && (
                <View style={styles.coverBadge} pointerEvents="none">
                  <Text style={[type.t8, { color: colors.textInverse }]}>대표</Text>
                </View>
              )}
              {/* 한 장만 빼는 방법이 없어서 잘못 고른 사진을 빼려면 처음부터 다시 골라야 했음(2026-12-02 오토파일럿) */}
              <Press
                onPress={() => onRemoveImage(i)}
                outerStyle={styles.photoRemoveAt}
                style={styles.photoRemove}
                hitSlop={REMOVE_HIT_SLOP}
                accessibilityLabel={`사진 ${i + 1} 빼기`}
              >
                <Ionicons name="close" size={iconSize.s} color={colors.textInverse} />
              </Press>
            </View>
          ))}
        </ScrollView>

        {/* 2 제목·본문 — 게시판·사진에서 32. 제목칸이 없으면 등록이 막혀서(usePostCreate가 제목 필수) 남김 */}
        <TextInput
          style={[type.t5, styles.field, styles.titleInput]}
          placeholder="제목"
          placeholderTextColor={kit.text3}
          value={title}
          onChangeText={onChangeTitle}
          maxLength={60}
          returnKeyType="next"
        />
        <TextInput
          style={[type.t6, styles.field, styles.bodyInput]}
          placeholder="여행 이야기, 궁금한 것"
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

const PHOTO = 88;
// 빼기 원(22)의 누르는 영역을 44로: 사방 (44 − 22) / 2 = 11. 예전 hitSlop 8은 38이라 모자랐음
const REMOVE = 22;
const REMOVE_HIT_SLOP = (44 - REMOVE) / 2;

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: ui.page },
  top: { flexDirection: "row", alignItems: "center", paddingHorizontal: spacing.sm, backgroundColor: ui.page },
  cancel: { minWidth: 44, height: 44, paddingHorizontal: spacing.md, alignItems: "center", justifyContent: "center" },
  topTitle: { position: "absolute", left: 0, right: 0, bottom: 0, alignItems: "center", justifyContent: "center" },

  scrollContent: { paddingTop: spacing.lg },
  gutter: { paddingHorizontal: kit.gutter },
  // 라벨↔칩 8, 칩·사진 칸 사이 8
  row: { paddingHorizontal: kit.gutter, paddingTop: spacing.sm, gap: spacing.sm },
  boardFixed: { paddingTop: spacing.sm, color: kit.text1, fontWeight: type.t5.fontWeight },
  photoRow: { paddingTop: spacing.lg },

  photoAdd: {
    width: PHOTO,
    height: PHOTO,
    borderRadius: corner.thumb,
    borderCurve: "continuous",
    backgroundColor: ui.tint,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.xxs,
  },
  photo: { width: PHOTO, height: PHOTO, borderRadius: corner.thumb, borderCurve: "continuous", overflow: "hidden" },
  photoImg: { width: "100%", height: "100%" },
  // 6 = 88 사진 모서리(12)에서 살짝 안쪽 자리(배치 값, spacing에 6 단계 없음). 받침 0.55는 colors.scrim(0.32)보다 진해야
  // 밝은 사진 위 작은 흰 글자·× 가 읽혀서 손 값으로 둠
  coverBadge: {
    position: "absolute",
    left: 6,
    bottom: 6,
    paddingHorizontal: 6,
    paddingVertical: spacing.xxs,
    borderRadius: corner.small,
    backgroundColor: "rgba(0,0,0,0.55)",
  },
  photoRemoveAt: { position: "absolute", top: 6, right: 6 },
  photoRemove: {
    width: REMOVE,
    height: REMOVE,
    borderRadius: corner.full,
    backgroundColor: "rgba(0,0,0,0.55)",
    alignItems: "center",
    justifyContent: "center",
  },

  // 46회차(design-loop): 맨바닥 글자칸 → 와이어프레임 ⑫처럼 칸 두 개(제목 → 12 → 본문 200). 칸 색은 리뷰 쓰기·프로필 닉네임과 같은 옅은 tint
  // (맨바닥일 땐 CI 사진에서 '제목'이 그냥 회색 제목 글자처럼 보여 누를 곳인지 몰랐음)
  // 위아래 14(spacing에 없는 단계, 제목 칸 높이 약 51)와 본문 minHeight 200은 칸 크기를 정하는 배치 값이라 토큰 아님
  field: { marginHorizontal: kit.gutter, paddingHorizontal: spacing.lg, borderRadius: corner.control, backgroundColor: ui.tint, color: kit.text1 },
  titleInput: { marginTop: rhythm.block, paddingVertical: 14 },
  bodyInput: { marginTop: spacing.md, minHeight: 200, paddingVertical: 14 },
});
