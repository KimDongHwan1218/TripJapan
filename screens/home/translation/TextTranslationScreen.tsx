import React, { useRef, useState } from "react";
import { View, TouchableOpacity, StyleSheet, ActivityIndicator, ScrollView, Clipboard } from "react-native";
import Text, { TextInput } from "@/components/ui/Text";
import { Ionicons } from "@expo/vector-icons";
import Header from "@/components/Header/Header";
import LanguageBar from "./components/LanguageBar";
import { layout, colors, spacing, radius } from "@/styles";
import { ENV } from "@/config/env";
import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { HomeStackParamList } from "@/navigation/HomeStackNavigator";
import { Press, Chip, Section, ListRow, kit, type as kitType } from "@/components/kit";
import { PHRASES, PHRASE_GROUPS, PhraseGroup, Phrase } from "@/constants/phrases";

type Lang = "ko" | "ja";
const SERVER_URL = ENV.TRANSLATION_SERVER_URL;

// 2026-12-03 정보 구조(ia-pages.md): 홈 → "어떤 방식으로 번역할까요?" 고르기 → 번역 — 급할 때 한 번 더 고르던 단계를 뺌.
// 이 화면이 번역의 첫 화면: 글자 입력이 바로 되고, 사진·말하기는 위 버튼으로, 자주 쓰는 문장은 아래에서 한 번에.
export default function TextTranslationScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<HomeStackParamList>>();
  const scrollRef = useRef<ScrollView>(null);
  const [group, setGroup] = useState<PhraseGroup>(PHRASE_GROUPS[0]);
  const [sourceLang, setSourceLang] = useState<Lang>("ja");
  const [inputText, setInputText] = useState("");
  const [result, setResult] = useState("");
  const [loading, setLoading] = useState(false);

  const targetLang: Lang = sourceLang === "ja" ? "ko" : "ja";
  const titleLine1 = targetLang === "ja" ? "일본어로" : "한국어로";

  // 요청 번호 — 번역 중(콜드스타트면 30~60초)에 언어를 바꾸거나 자주 쓰는 문장을 누르면 늦게 온 옛 응답이 결과를 덮었음(17회차) → 옛 응답은 버림
  const seq = useRef(0);

  const toggleLang = () => {
    seq.current++;
    setLoading(false);
    setSourceLang((p) => (p === "ko" ? "ja" : "ko"));
    setInputText("");
    setResult("");
  };

  const translate = async () => {
    if (!inputText.trim()) return;
    const my = ++seq.current;
    setLoading(true);
    setResult("");
    try {
      const res = await fetch(`${SERVER_URL}/translate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // 서버(/translate)는 req.body.text를 읽음 — 예전엔 q로 보내서 항상 "번역 결과가 없어요"였음
        body: JSON.stringify({ text: inputText, source: sourceLang, target: targetLang }),
      });
      const data = await res.json();
      if (my === seq.current) setResult(data.translatedText ?? "⚠️ 번역 결과가 없어요.");
    } catch {
      if (my === seq.current) setResult("⚠️ 번역 요청 중 오류가 생겼어요.");
    } finally {
      if (my === seq.current) setLoading(false);
    }
  };

  // 자주 쓰는 문장: 서버를 거치지 않고 바로 결과 칸에(한국어 → 일본어). 결과가 위에 있으니 맨 위로 올림
  const pickPhrase = (p: Phrase) => {
    seq.current++;
    setLoading(false);
    setSourceLang("ko");
    setInputText(p.ko);
    setResult(p.ja);
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  };

  const copyResult = () => {
    if (result) Clipboard.setString(result);
  };

  return (
    <View style={layout.screen}>
      {/* Figma: back 버튼만, 타이틀 없음 */}
      <Header backwardButton="simple" title="번역" />

      <ScrollView ref={scrollRef} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {/* Figma: "일본어로\n번역" x=20, y=122 두줄 */}
        {/* 디자인 2: 제목은 헤더로, 방향은 언어 바(진단 G1·T1). 디자인 1은 그대로 */}
        <LanguageBar source={sourceLang} onSwap={toggleLang} />

        {/* 다른 입력 방식 — 예전엔 앞 화면에서 골랐음. 글자 입력이 가장 흔해서 기본, 나머지는 버튼 하나씩 */}
        <View style={styles.modes}>
          <Press outerStyle={styles.modeOuter} style={styles.mode} onPress={() => navigation.navigate("ImageTranslation")} accessibilityLabel="사진으로 번역">
            <Ionicons name="camera-outline" size={20} color={kit.text1} />
            <Text style={styles.modeText}>사진으로</Text>
          </Press>
          <Press outerStyle={styles.modeOuter} style={styles.mode} onPress={() => navigation.navigate("VoiceTranslation")} accessibilityLabel="말로 번역">
            <Ionicons name="mic-outline" size={20} color={kit.text1} />
            <Text style={styles.modeText}>말로</Text>
          </Press>
        </View>

        {/* Figma: textarea x=20, y=194, 320×164, placeholder at (15,15) */}
        <View style={styles.textareaWrap}>
          <TextInput
            style={styles.textarea}
            multiline
            placeholder="번역할 내용을 입력해주세요."
            placeholderTextColor={colors.textTertiary}
            value={inputText}
            onChangeText={setInputText}
            textAlignVertical="top"
          />
        </View>

        {/* Figma: 버튼 x=26, y=378, 308×50 빨간 pill */}
        <TouchableOpacity
          style={[styles.button, !inputText.trim() && styles.buttonDisabled]}
          onPress={translate}
          disabled={loading || !inputText.trim()}
          activeOpacity={0.7}
        >
          {loading ? (
            <ActivityIndicator color={colors.textWhite} />
          ) : (
            <Text style={styles.buttonText}>번역하기</Text>
          )}
        </TouchableOpacity>

        {/* 결과 */}
        {!!result && (
          <View style={styles.resultWrap}>
            <Text style={styles.resultText}>{result}</Text>
            <TouchableOpacity style={styles.copyBtn} onPress={copyResult} activeOpacity={0.7}>
              <Ionicons name="copy-outline" size={16} color={colors.primary} />
              <Text style={styles.copyText}>복사</Text>
            </TouchableOpacity>
          </View>
        )}

        <Section title="자주 쓰는 문장">
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
            {PHRASE_GROUPS.map((g) => (
              <Chip key={g} label={g} on={g === group} onPress={() => setGroup(g)} />
            ))}
          </ScrollView>
          {PHRASES[group].map((p) => (
            <ListRow key={p.ko} title={p.ko} onPress={() => pickPhrase(p)} />
          ))}
        </Section>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: 48 },

  modes: { flexDirection: "row", gap: spacing.sm, marginHorizontal: spacing.gutter, marginBottom: spacing.lg },
  modeOuter: { flex: 1 },
  mode: {
    height: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderRadius: radius.md,
    backgroundColor: kit.weak,
  },
  modeText: { ...kitType.t6, fontWeight: "600", color: kit.text1 },
  chips: { gap: spacing.sm, paddingHorizontal: spacing.gutter, paddingBottom: spacing.sm },

  // Figma: x=20, y=122 (화면 기준) → paddingTop 20
  titleBlock: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 20,
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
  },
  titleLine1: { fontSize: 18, fontWeight: "700", color: colors.textPrimary, letterSpacing: -0.5, lineHeight: 25 },
  titleLine2: { fontSize: 18, fontWeight: "700", color: colors.textPrimary, letterSpacing: -0.5, lineHeight: 25 },
  toggleBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  toggleText: { fontSize: 12, fontWeight: "600", color: colors.primary },

  // Figma: x=20, y=194, 320×164, padding(15,15)
  textareaWrap: {
    marginHorizontal: 20,
    width: 320,
    height: 164,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: 16,
  },
  textarea: { flex: 1, fontSize: 14, color: colors.textPrimary, lineHeight: 20 },

  // Figma: x=26, y=378, 308×50 pill
  button: {
    marginHorizontal: 28,
    marginTop: 20,
    width: 308,
    height: 50,
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonDisabled: { backgroundColor: colors.neutral300 },
  buttonText: { fontSize: 16, fontWeight: "700", color: colors.textWhite },

  resultWrap: {
    marginHorizontal: 20,
    marginTop: 20,
    padding: 16,
    backgroundColor: colors.neutral100,
    borderRadius: radius.md,
    gap: 12,
  },
  resultText: { fontSize: 14, color: colors.textPrimary, lineHeight: 20 },
  copyBtn: { flexDirection: "row", alignItems: "center", gap: 4, alignSelf: "flex-end" },
  copyText: { fontSize: 14, color: colors.primary, fontWeight: "600" },
});
