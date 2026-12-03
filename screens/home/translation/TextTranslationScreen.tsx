import React, { useState } from "react";
import { View, TouchableOpacity, StyleSheet, ActivityIndicator, ScrollView, Clipboard } from "react-native";
import Text, { TextInput } from "@/components/ui/Text";
import { Ionicons } from "@expo/vector-icons";
import { SubTop } from "@/components/kit";
import LanguageBar from "./components/LanguageBar";
import { layout, colors, spacing, radius } from "@/styles";
import { ENV } from "@/config/env";
import { useAuth } from "@/contexts/AuthContext";

type Lang = "ko" | "ja";
const SERVER_URL = ENV.TRANSLATION_SERVER_URL;

export default function TextTranslationScreen() {
  // 번역 서버는 로그인한 사람 단위로 요청을 셈(사용자 #62, 서버 autopilot/translate-login) — 옛 앱처럼 토큰 없이 보내면 나중엔 막힘
  const { accessToken } = useAuth();
  const authHeader: Record<string, string> = accessToken ? { Authorization: `Bearer ${accessToken}` } : {};
  const [sourceLang, setSourceLang] = useState<Lang>("ja");
  const [inputText, setInputText] = useState("");
  const [result, setResult] = useState("");
  const [loading, setLoading] = useState(false);

  const targetLang: Lang = sourceLang === "ja" ? "ko" : "ja";
  const titleLine1 = targetLang === "ja" ? "일본어로" : "한국어로";

  const toggleLang = () => {
    setSourceLang((p) => (p === "ko" ? "ja" : "ko"));
    setInputText("");
    setResult("");
  };

  const translate = async () => {
    if (!inputText.trim()) return;
    setLoading(true);
    setResult("");
    try {
      const res = await fetch(`${SERVER_URL}/translate`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeader },
        // 서버(/translate)는 req.body.text를 읽음 — 예전엔 q로 보내서 항상 "번역 결과가 없어요"였음
        body: JSON.stringify({ text: inputText, source: sourceLang, target: targetLang }),
      });
      const data = await res.json().catch(() => ({}));
      // 서버 오류(요청 제한 429 등)도 "번역 결과가 없어요"로 보이던 것 — 다시 하라고 알려 줌
      if (!res.ok) {
        setResult(res.status === 401 ? "⚠️ 로그인이 풀렸어요. 앱을 다시 켜서 로그인한 뒤 해 주세요." : res.status === 429 ? "⚠️ 잠시 요청이 많았어요. 조금 뒤 다시 해 주세요." : "⚠️ 번역하지 못했어요. 잠시 뒤 다시 해 주세요.");
        return;
      }
      setResult(data.translatedText ?? "⚠️ 번역 결과가 없어요.");
    } catch {
      setResult("⚠️ 번역 요청 중 오류가 생겼어요.");
    } finally {
      setLoading(false);
    }
  };

  const copyResult = () => {
    if (result) Clipboard.setString(result);
  };

  return (
    <View style={layout.screen}>
      {/* Figma: back 버튼만, 타이틀 없음 */}
      <SubTop title="텍스트 번역" background={colors.background} />

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {/* Figma: "일본어로\n번역" x=20, y=122 두줄 */}
        {/* 디자인 2: 제목은 헤더로, 방향은 언어 바(진단 G1·T1). 디자인 1은 그대로 */}
        <LanguageBar source={sourceLang} onSwap={toggleLang} />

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
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: 48 },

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
    // 폭은 화면에 맞춰 늘어남(예전 width 320 고정 → 360보다 넓은 폰에서 오른쪽이 비어 왼쪽으로 쏠림)
    marginHorizontal: 20,
    height: 164,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: 16,
  },
  textarea: { flex: 1, fontSize: 14, color: colors.textPrimary, lineHeight: 20 },

  // Figma: x=26, y=378, 308×50 pill
  button: {
    marginHorizontal: 26, // Figma x=26·308(360 화면) — 넓은 폰에선 같이 늘어남
    marginTop: 20,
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
