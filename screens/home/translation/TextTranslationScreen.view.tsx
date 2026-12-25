import React from "react";
import { ActivityIndicator, ScrollView, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Text, { TextInput } from "@/components/ui/Text";
import { Chip, kit, Press, Section, SubTop, type } from "@/components/kit";
import { corner, iconSize, rhythm, ui } from "@/styles/foundation";
import { spacing } from "@/styles/spacing";
import { colors } from "@/styles";
import type { Phrase, PhraseGroup } from "@/constants/phrases";
import { recentDayLabel, RecentTranslation } from "./hooks/useRecentTranslations";

export type Lang = "ko" | "ja";

const NAME: Record<Lang, string> = { ko: "한국어", ja: "일본어" };
const MIC = 48; // 와이어프레임 ⑬ 말하기 원 48

type Props = {
  scrollRef: React.RefObject<ScrollView | null>;
  sourceLang: Lang;
  inputText: string;
  result: string;
  /** 번역 실패 문구 — 결과 칸에 넣지 않고 복사 버튼 없이 보여 줌 */
  error: string;
  loading: boolean;
  groups: PhraseGroup[];
  group: PhraseGroup;
  phrases: Phrase[];
  recent: RecentTranslation | null;
  onSwap: () => void;
  onChangeText: (v: string) => void;
  onTranslate: () => void;
  onCopy: () => void;
  onPhoto: () => void;
  onVoice: () => void;
  onGroup: (g: PhraseGroup) => void;
  onPhrase: (p: Phrase) => void;
  onRecent: (r: RecentTranslation) => void;
};

// 와이어프레임 ⑬ 「번역 L2 · 한 화면」(2026-12-18):
// 1 입력 카드(언어 바꾸기 줄 → 입력칸 t4 자리 표시 → 사진 · 말하기 빨강 원) → 32 → 2 자주 쓰는 문장(상황 칩 + 줄, 누르면 바로 번역) → 32 → 3 최근 한 줄.
// 여백은 칩↔첫 줄 4 / 카드 안 칸 12~16 / 구역 사이 32 세 층만.
// 뺀 것: 위에 따로 있던 "사진으로 / 말로" 버튼 두 개와 아래 빨간 "번역하기" 큰 버튼 — 카드 아래 사진 글자·오른쪽 원이 대신.
// 빨강은 오른쪽 원 하나만: 비어 있으면 말하기(마이크), 글을 넣으면 같은 자리가 번역하기(화살표)로 바뀜.
export default function TextTranslationView(p: Props) {
  const target: Lang = p.sourceLang === "ja" ? "ko" : "ja";
  const hasText = !!p.inputText.trim();

  return (
    <View style={s.screen}>
      <SubTop title="번역" background={ui.page} />
      <ScrollView ref={p.scrollRef} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        {/* 1순위: 입력 카드 — 텍스트·사진·음성 세 입구를 한 장에 */}
        <View style={s.card}>
          <View style={s.langRow}>
            <Text style={[type.t5, s.langText]}>{NAME[p.sourceLang]}</Text>
            <Press
              onPress={p.onSwap}
              scaleTo={0.92}
              style={s.swap}
              hitSlop={spacing.xs}
              accessibilityLabel={`${NAME[target]}에서 ${NAME[p.sourceLang]}로 번역 방향 바꾸기`}
            >
              <Ionicons name="swap-horizontal" size={iconSize.m} color={kit.text1} />
            </Press>
            <Text style={[type.t5, s.langText]}>{NAME[target]}</Text>
          </View>

          <TextInput
            style={s.input}
            multiline
            placeholder={p.sourceLang === "ko" ? "무엇을 물어볼까요" : "받은 글을 넣어 주세요"}
            placeholderTextColor={kit.text3}
            value={p.inputText}
            onChangeText={p.onChangeText}
            textAlignVertical="top"
            accessibilityLabel="번역할 글"
          />

          {/* 결과 — 번역된 글(일본어가 보여도 되는 유일한 자리) */}
          {!p.loading && p.error ? (
            <View style={s.result}>
              <Text style={[type.t6, s.flex, { color: kit.text2 }]}>{p.error}</Text>
            </View>
          ) : p.loading || p.result ? (
            <View style={s.result}>
              {p.loading ? (
                <ActivityIndicator color={kit.text3} />
              ) : (
                <>
                  <Text style={[type.t4, s.flex]} selectable>{p.result}</Text>
                  <Press onPress={p.onCopy} scaleTo={0.92} style={s.copy} hitSlop={spacing.md} accessibilityLabel="결과 복사">
                    <Ionicons name="copy-outline" size={iconSize.m} color={kit.text2} />
                  </Press>
                </>
              )}
            </View>
          ) : null}

          <View style={s.actions}>
            <Press onPress={p.onPhoto} scaleTo={0.95} style={s.photo} hitSlop={spacing.sm} accessibilityLabel="사진으로 번역">
              <Ionicons name="camera-outline" size={iconSize.m} color={kit.text1} />
              <Text style={[type.t6, s.photoText]}>사진</Text>
            </Press>
            <View style={s.flex} />
            {hasText ? (
              <Press onPress={p.onTranslate} disabled={p.loading} scaleTo={0.92} style={s.mic} accessibilityLabel="번역하기">
                <Ionicons name="arrow-up" size={iconSize.l} color={colors.textInverse} />
              </Press>
            ) : (
              <Press onPress={p.onVoice} scaleTo={0.92} style={s.mic} accessibilityLabel="말로 번역">
                <Ionicons name="mic" size={iconSize.l} color={colors.textInverse} />
              </Press>
            )}
          </View>
        </View>

        {/* 2순위: 자주 쓰는 문장 — 누르면 서버 없이 바로 결과 */}
        <Section space="block">
          <Text style={[type.t8, s.gutter]}>자주 쓰는 문장</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips} keyboardShouldPersistTaps="handled">
            {p.groups.map((g) => (
              <Chip key={g} label={g} on={g === p.group} onPress={() => p.onGroup(g)} />
            ))}
          </ScrollView>
          {p.phrases.map((ph) => (
            <Press key={ph.ko} onPress={() => p.onPhrase(ph)} scaleTo={0.985} pressedBg={kit.press} style={s.row} accessibilityLabel={`${ph.ko} 번역`}>
              <Text style={[type.t6, s.rowText]} numberOfLines={1}>{ph.ko}</Text>
              <Ionicons name="arrow-forward-circle-outline" size={iconSize.m} color={kit.text3} />
            </Press>
          ))}
        </Section>

        {/* 3순위: 최근 한 줄 — 기록이 없으면 구역째 숨김 */}
        {p.recent ? (
          <Section space="block">
            <Text style={[type.t8, s.gutter]}>최근</Text>
            <Press onPress={() => p.onRecent(p.recent!)} scaleTo={0.985} pressedBg={kit.press} style={[s.row, s.recentRow]} accessibilityLabel={`최근 번역 ${p.recent.text}`}>
              <Text style={[type.t6, s.rowText]} numberOfLines={1}>{p.recent.text}</Text>
              <Text style={type.t8}>{recentDayLabel(p.recent.at)}</Text>
            </Press>
          </Section>
        ) : null}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: ui.page },
  content: { paddingTop: spacing.md, paddingBottom: spacing.xxxl },
  gutter: { paddingHorizontal: kit.gutter },
  flex: { flex: 1 },
  // 대시보드 위젯 규칙(DESIGN.md): 테두리 없이 연한 면, 안쪽 칸은 가는 선으로만 나눔
  card: { marginHorizontal: kit.gutter, borderRadius: corner.card, backgroundColor: ui.tint, overflow: "hidden" },
  langRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: ui.lineStrong,
  },
  langText: { flex: 1, textAlign: "center" },
  // 누르는 영역 44 이상: 바꾸기 원 36 + hitSlop 4(사방) = 44, 복사 아이콘 20(+위 4) + hitSlop 12 = 44 이상, 사진 줄 약 28 + hitSlop 8 = 44
  // 36 = 언어 이름 줄(t5) 높이에 맞춘 작은 원 — 키우면 줄이 두꺼워져 hitSlop으로만 넓힘
  swap: { width: 36, height: 36, borderRadius: corner.full, backgroundColor: ui.page, alignItems: "center", justifyContent: "center" },
  // minHeight 80 = 입력칸 두 줄 남짓(t4 행간 25×2 + 위아래 여백) 배치 값
  input: { ...type.t4, color: kit.text1, minHeight: 80, padding: spacing.lg },
  result: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: ui.lineStrong,
  },
  copy: { paddingTop: spacing.xs },
  actions: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: ui.lineStrong,
  },
  photo: { flexDirection: "row", alignItems: "center", gap: spacing.xs, paddingVertical: spacing.xs },
  photoText: { color: kit.text1 },
  mic: { width: MIC, height: MIC, borderRadius: corner.full, backgroundColor: kit.red, alignItems: "center", justifyContent: "center" },
  chips: { gap: spacing.sm, paddingHorizontal: kit.gutter, paddingTop: rhythm.inner, paddingBottom: spacing.xs },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    marginHorizontal: kit.gutter,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: ui.line,
  },
  recentRow: { marginTop: spacing.xs, borderBottomWidth: 0 },
  rowText: { flex: 1, color: kit.text1 },
});
