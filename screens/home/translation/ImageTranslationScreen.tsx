import React, { useRef, useState } from "react";
import { View, TouchableOpacity, StyleSheet, ActivityIndicator, Image, ScrollView, Alert, Linking } from "react-native";
import Text from "@/components/ui/Text";
import * as ImagePicker from "expo-image-picker";
import { Ionicons } from "@expo/vector-icons";
import { SubTop, type } from "@/components/kit";
import LanguageBar from "./components/LanguageBar";
import { layout, colors, spacing, radius } from "@/styles";
import { iconSize } from "@/styles/foundation";
import { ENV } from "@/config/env";
import { useAuth } from "@/contexts/AuthContext";

type Lang = "ko" | "ja";
const SERVER_URL = ENV.TRANSLATION_SERVER_URL;

export default function ImageTranslationScreen() {
  // 번역 서버는 로그인한 사람 단위로 요청을 셈(사용자 #62, 서버 autopilot/translate-login) — 옛 앱처럼 토큰 없이 보내면 나중엔 막힘
  const { accessToken } = useAuth();
  const authHeader: Record<string, string> = accessToken ? { Authorization: `Bearer ${accessToken}` } : {};
  const [sourceLang, setSourceLang] = useState<Lang>("ja");
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [originalText, setOriginalText] = useState("");
  const [result, setResult] = useState("");
  // 오류 안내는 결과와 따로 — 예전엔 "⚠️ …" 글을 '번역 결과' 칸에 넣어 성공한 결과처럼 보였음
  const [error, setError] = useState("");
  // 번역 중에 사진·언어를 바꾸면 늦게 온 이전 사진 결과가 새 사진 아래에 떴음 → 요청 번호가 바뀐 응답은 버림(20회차 버그 찾기)
  const reqNo = useRef(0);
  const [loading, setLoading] = useState(false);

  const targetLang: Lang = sourceLang === "ja" ? "ko" : "ja";

  // 여행 중엔 메뉴판·간판을 바로 찍는 일이 많아서 카메라도(예전엔 앨범만 — 카메라 아이콘인데 앨범이 열렸음)
  const pickImage = async (from: "camera" | "library" = "library") => {
    const perm =
      from === "camera"
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();
    // 예전엔 거부하면 아무 반응이 없어서 버튼이 고장 난 것처럼 보였음
    if (perm.status !== "granted") {
      const what = from === "camera" ? "카메라" : "사진";
      Alert.alert(`${what} 접근이 필요해요`, `번역할 사진을 ${from === "camera" ? "찍으려면" : "고르려면"} 설정에서 ${what} 접근을 허용해 주세요.`, [
        { text: "닫기", style: "cancel" },
        { text: "설정 열기", onPress: () => Linking.openSettings() },
      ]);
      return;
    }

    const options: ImagePicker.ImagePickerOptions = {
      allowsEditing: true,
      // 원본(quality 1)은 요즘 폰 사진이 5~15MB라 올리는 데 오래 걸리고 서버 크기 제한에 걸림. 글자 인식엔 0.7이면 충분
      quality: 0.7,
    };
    const picked =
      from === "camera" ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
    if (picked.canceled) return;

    const uri = picked.assets[0].uri;
    reqNo.current++;
    setLoading(false);
    setImageUri(uri);
    setOriginalText("");
    setResult("");
    setError("");
  };

  const translate = async () => {
    if (!imageUri) return;
    const my = ++reqNo.current;
    setLoading(true);
    setResult("");
    setError("");
    setOriginalText("");

    const fileName = imageUri.split("/").pop() ?? "photo.jpg";
    const type = fileName.endsWith(".png") ? "image/png" : "image/jpeg";
    const formData = new FormData();
    formData.append("image", { uri: imageUri, name: fileName, type } as any);
    formData.append("source", sourceLang);
    formData.append("target", targetLang);

    try {
      // 서버 라우트는 /translate/image — 예전 주소(/image-translate)는 404였음
      const res = await fetch(`${SERVER_URL}/translate/image`, {
        method: "POST",
        headers: { "Content-Type": "multipart/form-data", ...authHeader },
        body: formData,
      });
      const data = await res.json().catch(() => ({}));
      if (my !== reqNo.current) return;
      // 예전엔 서버 오류(글자 없음 400, 크기 초과 413, 500)도 전부 "번역 결과가 없어요"로 보여 원인을 몰랐음
      if (!res.ok) {
        setError(
          res.status === 401
            ? "로그인이 풀렸어요. 앱을 다시 켜서 로그인한 뒤 해 주세요."
            : res.status === 400
              ? "사진에서 글자를 찾지 못했어요. 글자가 크고 또렷하게 나온 사진으로 다시 해 보세요."
              : res.status === 413
                ? "사진이 너무 커요. 글자 부분만 잘라서 다시 해 보세요."
                : "번역하지 못했어요. 잠시 뒤 다시 해 주세요.",
        );
        return;
      }
      if (!data.translatedText) {
        setError("번역 결과가 없어요.");
        return;
      }
      setOriginalText(data.originalText ?? "");
      setResult(data.translatedText);
    } catch {
      if (my === reqNo.current) setError("번역 요청 중 오류가 생겼어요.");
    } finally {
      if (my === reqNo.current) setLoading(false);
    }
  };

  return (
    <View style={layout.screen}>
      <SubTop title="이미지 번역" background={colors.background} />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* 제목은 헤더로, 방향은 언어 바(진단 G1·T1) */}
        <LanguageBar source={sourceLang} onSwap={() => { reqNo.current++; setLoading(false); setSourceLang((p) => p === "ko" ? "ja" : "ko"); setOriginalText(""); setResult(""); setError(""); }} />

        {/* 이미지 선택 영역 — 320×164 맞춤 */}
        <TouchableOpacity style={styles.imageArea} onPress={() => pickImage("library")} activeOpacity={0.7} accessibilityRole="button" accessibilityLabel={imageUri ? "고른 사진, 눌러서 다른 사진 고르기" : "앨범에서 사진 고르기"}>
          {imageUri ? (
            <Image source={{ uri: imageUri }} style={styles.imagePreview} resizeMode="cover" />
          ) : (
            <View style={styles.imagePlaceholder}>
              <Ionicons name="camera-outline" size={iconSize.xl} color={colors.neutral500} />
              <Text style={styles.imagePlaceholderText}>메뉴판·간판 사진을 골라 주세요</Text>
              <Text style={styles.imagePlaceholderSub}>누르면 앨범이 열려요</Text>
            </View>
          )}
        </TouchableOpacity>

        {/* 바로 찍기 / 앨범 */}
        <View style={styles.sourceRow}>
          <TouchableOpacity style={styles.sourceBtn} onPress={() => pickImage("camera")} activeOpacity={0.7} accessibilityRole="button" accessibilityLabel="사진 찍기">
            <Ionicons name="camera-outline" size={iconSize.m} color={colors.textPrimary} />
            <Text style={styles.sourceText}>사진 찍기</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.sourceBtn} onPress={() => pickImage("library")} activeOpacity={0.7} accessibilityRole="button" accessibilityLabel="앨범에서 고르기">
            <Ionicons name="images-outline" size={iconSize.m} color={colors.textPrimary} />
            <Text style={styles.sourceText}>앨범에서 고르기</Text>
          </TouchableOpacity>
        </View>

        {/* 번역하기 버튼 — 알약 50, 좌우는 다른 칸과 같은 화면 여백 */}
        <TouchableOpacity
          style={[styles.button, !imageUri && styles.buttonDisabled]}
          onPress={translate}
          disabled={loading || !imageUri}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel={loading ? "번역 중" : "번역하기"}
          accessibilityState={{ disabled: loading || !imageUri, busy: loading }}
        >
          {loading ? (
            <ActivityIndicator color={colors.textWhite} accessibilityLabel="번역 중" />
          ) : (
            <Text style={styles.buttonText}>번역하기</Text>
          )}
        </TouchableOpacity>

        {/* 원문 */}
        {!!originalText && (
          <View style={styles.resultWrap}>
            <Text style={styles.resultLabel}>원문</Text>
            <Text style={styles.resultText}>{originalText}</Text>
          </View>
        )}

        {/* 오류 — 결과 칸과 같은 자리, 아이콘 + 안내 한 덩어리로 읽힘 */}
        {!!error && (
          <View style={styles.errorWrap} accessible accessibilityRole="alert" accessibilityLiveRegion="polite">
            <Ionicons name="alert-circle-outline" size={iconSize.m} color={colors.textTertiary} />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        {/* 번역 결과 */}
        {!!result && (
          <View style={[styles.resultWrap, !!originalText && styles.resultWrapNext]}>
            <Text style={styles.resultLabel}>번역 결과</Text>
            <Text style={styles.resultText}>{result}</Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: spacing.xxxl },

  // 이미지 영역: 홈_번역 textarea와 같은 위치/크기
  imageArea: {
    // 폭은 화면에 맞춰 늘어남(예전 width 320 고정 → 360보다 넓은 폰에서 오른쪽이 비어 왼쪽으로 쏠림)
    marginHorizontal: spacing.gutter,
    height: 164,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.md,
    borderStyle: "dashed",
    overflow: "hidden",
  },
  imagePreview: { width: "100%", height: "100%" },
  imagePlaceholder: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: spacing.xs,
  },
  // 아래 줄이 neutral300(흰 바탕 1.4:1)이라 거의 안 보였음 → 보조 글자색
  imagePlaceholderText: { ...type.t6, fontWeight: "600", color: colors.textSecondary },
  imagePlaceholderSub: { ...type.t8, color: colors.textTertiary },

  sourceRow: { flexDirection: "row", gap: spacing.sm, marginHorizontal: spacing.gutter, marginTop: spacing.md },
  sourceBtn: {
    flex: 1,
    height: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.xs,
    borderRadius: radius.md,
    backgroundColor: colors.neutral100,
  },
  sourceText: { ...type.t6, fontWeight: "600", color: colors.textPrimary },

  button: {
    // 예전 26(Figma x=26)이라 위 칸들(20)과 끝선이 어긋났음
    marginHorizontal: spacing.gutter,
    marginTop: spacing.gutter,
    height: 50,
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonDisabled: { backgroundColor: colors.neutral300 },
  buttonText: { ...type.t5, fontWeight: "700", color: colors.textWhite },

  resultWrap: {
    marginHorizontal: spacing.gutter,
    marginTop: spacing.gutter,
    padding: spacing.lg,
    backgroundColor: colors.neutral100,
    borderRadius: radius.md,
    gap: spacing.sm,
  },
  resultWrapNext: { marginTop: spacing.md },
  resultLabel: { ...type.t8, fontWeight: "600", color: colors.textTertiary },
  resultText: { ...type.t6, color: colors.textPrimary },

  errorWrap: {
    marginHorizontal: spacing.gutter,
    marginTop: spacing.gutter,
    padding: spacing.lg,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.sm,
    backgroundColor: colors.neutral100,
    borderRadius: radius.md,
  },
  errorText: { ...type.t6, flex: 1, color: colors.textSecondary },
});
