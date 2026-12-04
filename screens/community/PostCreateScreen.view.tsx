import { View, StyleSheet, TouchableOpacity, Image, ScrollView, KeyboardAvoidingView, Platform, ActivityIndicator } from "react-native";
import Text, { TextInput } from "@/components/ui/Text";
import { Ionicons } from "@expo/vector-icons";
import { colors, radius } from "@/styles";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SubTop, Chip, kit, type } from "@/components/kit";
import { getCategoryLabel } from "./utils/postSelectors";

const BOARDS = [
  { key: "free", label: "자유게시판" },
  { key: "review", label: "여행후기" },
  { key: "question", label: "질문 Q&A" },
  { key: "food", label: "맛집 추천" },
  { key: "info", label: "애니 성지" },
  { key: "shopping", label: "쇼핑 성지" },
];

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

// 정보 구조(ia-audit 글쓰기, 2026-12-03 오토파일럿 15회차):
// 타비톡 첫 탭이 사진 피드인데 사진 칸이 맨 아래 60×60이었음 → 사진 줄을 맨 위·크게.
// 게시판은 이미 들어온 탭에서 정해져 있어 맨 위 큰 드롭다운(1순위 자리)이 아니라 사진 아래 칩 한 줄로.
// 제목·본문은 테두리 상자 대신 큰 글자 입력(쓰는 내용이 주인공).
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
  const selectedLabel = BOARDS.find((b) => b.key === boardType)?.label ?? getCategoryLabel(boardType);
  const canSubmit = title.trim().length > 0 && body.trim().length > 0 && !loading;

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      {/* 뒤로는 그대로 onCancel(작성 중 확인) */}
      <SubTop onBack={onCancel} title={editing ? "글 고치기" : "글쓰기"} background={colors.surface} />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        {/* ① 사진 — 맨 위, 가로 줄. 첫 칸이 추가 버튼(몇 장 남았는지) */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.photoRow}
          keyboardShouldPersistTaps="handled"
        >
          {images.length < MAX_IMAGES && (
            <TouchableOpacity
              style={styles.photoAdd}
              onPress={onPickImages}
              activeOpacity={0.7}
              accessibilityLabel="사진 추가"
            >
              <Ionicons name="camera-outline" size={26} color={kit.text2} />
              <Text style={[type.t8, styles.photoCount]}>
                {images.length}/{MAX_IMAGES}
              </Text>
            </TouchableOpacity>
          )}
          {images.map((img, i) => (
            <View key={`${i}-${img}`} style={styles.photo}>
              <Image source={{ uri: img }} style={styles.photoImg} resizeMode="cover" />
              {i === 0 && (
                <View style={styles.coverBadge} pointerEvents="none">
                  <Text style={[type.t8, { color: "#FFFFFF" }]}>대표</Text>
                </View>
              )}
              {/* 한 장만 빼는 방법이 없어서 잘못 고른 사진을 빼려면 처음부터 다시 골라야 했음(2026-12-02 오토파일럿) */}
              <TouchableOpacity
                style={styles.photoRemove}
                onPress={() => onRemoveImage(i)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                accessibilityLabel={`사진 ${i + 1} 빼기`}
              >
                <Ionicons name="close" size={14} color={colors.textWhite} />
              </TouchableOpacity>
            </View>
          ))}
        </ScrollView>
        {images.length === 0 && (
          <Text style={[type.t7, styles.photoHint]}>사진이 있는 글이 타비톡 첫 화면 사진 탭에 올라가요</Text>
        )}

        {/* ② 게시판 — 칩 한 줄. 이벤트 참여 글·고치는 중이면 고정 표시만 */}
        {boardLocked ? (
          <View style={styles.boardFixed}>
            <Text style={[type.t7, { color: kit.text3 }]}>게시판</Text>
            <Text style={[type.t6, { color: kit.text1, fontWeight: "600" }]}>{selectedLabel}</Text>
          </View>
        ) : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.boardRow}
            keyboardShouldPersistTaps="handled"
          >
            {BOARDS.map((b) => (
              <Chip key={b.key} label={b.label} on={boardType === b.key} onPress={() => onChangeBoardType(b.key)} />
            ))}
          </ScrollView>
        )}

        <View style={styles.divider} />

        {/* ③ 제목 — 제목칸이 없으면 등록이 막혀서(usePostCreate가 제목 필수) 남김 */}
        <TextInput
          style={[type.t4, styles.titleInput]}
          placeholder="제목"
          placeholderTextColor={kit.text3}
          value={title}
          onChangeText={onChangeTitle}
          maxLength={60}
          returnKeyType="next"
        />

        {/* ④ 본문 */}
        <TextInput
          style={[type.t6, styles.bodyInput]}
          placeholder={"여행에서 있었던 일, 궁금한 것, 추천하고 싶은 곳을 적어 주세요"}
          placeholderTextColor={kit.text3}
          value={body}
          onChangeText={onChangeBody}
          multiline
          textAlignVertical="top"
        />
      </ScrollView>

      {/* 등록하기 버튼 */}
      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        <TouchableOpacity
          style={[styles.submitBtn, !canSubmit && styles.submitBtnDisabled]}
          onPress={onSubmit}
          disabled={!canSubmit}
          activeOpacity={0.7}
        >
          {loading ? (
            <ActivityIndicator color={colors.textWhite} />
          ) : (
            <Text style={styles.submitBtnText}>{editing ? "고친 내용 저장" : "등록하기"}</Text>
          )}
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const PHOTO = 104;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.surface,
  },
  scrollContent: {
    paddingTop: 16,
    paddingBottom: 24,
  },

  // 사진 줄 — 좌우 여백은 안쪽 내용과 맞춤(kit.gutter)
  photoRow: {
    paddingHorizontal: kit.gutter,
    gap: 8,
  },
  photoAdd: {
    width: PHOTO,
    height: PHOTO,
    borderRadius: radius.md,
    borderCurve: "continuous",
    backgroundColor: kit.iconBg,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  photoCount: { color: kit.text3 },
  photo: {
    width: PHOTO,
    height: PHOTO,
    borderRadius: radius.md,
    borderCurve: "continuous",
    overflow: "hidden",
  },
  photoImg: { width: "100%", height: "100%" },
  coverBadge: {
    position: "absolute",
    left: 6,
    bottom: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radius.sm,
    backgroundColor: "rgba(0,0,0,0.55)",
  },
  photoRemove: {
    position: "absolute",
    top: 6,
    right: 6,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: "rgba(0,0,0,0.55)",
    alignItems: "center",
    justifyContent: "center",
  },
  photoHint: {
    paddingHorizontal: kit.gutter,
    marginTop: 8,
    color: kit.text3,
  },

  boardRow: {
    paddingHorizontal: kit.gutter,
    paddingTop: 20,
    gap: 8,
  },
  boardFixed: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: kit.gutter,
    paddingTop: 20,
  },

  divider: {
    height: 1,
    backgroundColor: kit.line,
    marginHorizontal: kit.gutter,
    marginTop: 20,
  },

  titleInput: {
    paddingHorizontal: kit.gutter,
    paddingTop: 20,
    paddingBottom: 8,
    color: kit.text1,
  },
  bodyInput: {
    paddingHorizontal: kit.gutter,
    paddingTop: 8,
    minHeight: 200,
    color: kit.text1,
  },

  footer: {
    paddingHorizontal: kit.gutter,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
    backgroundColor: colors.surface,
  },
  submitBtn: {
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    height: 50,
    alignItems: "center",
    justifyContent: "center",
  },
  submitBtnDisabled: {
    backgroundColor: colors.neutral300,
  },
  submitBtnText: {
    color: colors.textWhite,
    fontSize: 16,
    fontWeight: "700",
  },
});
