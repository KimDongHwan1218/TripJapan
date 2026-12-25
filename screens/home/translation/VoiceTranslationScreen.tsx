import React, { useEffect, useRef, useState } from "react";
import { View, TouchableOpacity, StyleSheet, ActivityIndicator, Alert, Linking } from "react-native";
import Text from "@/components/ui/Text";
import { Audio } from "expo-av";
import { Ionicons } from "@expo/vector-icons";
import { SubTop } from "@/components/kit";
import LanguageBar from "./components/LanguageBar";
import { layout, colors, spacing, radius } from "@/styles";
import { ENV } from "@/config/env";
import { useAuth } from "@/contexts/AuthContext";

type Lang = "ko" | "ja";

// Google STT v1이 바로 읽을 수 있는 포맷으로 녹음(서버 /translate/stt 참고).
// 예전 HIGH_QUALITY 프리셋은 m4a(AAC)라 STT v1이 지원하지 않는 포맷이었음
const STT_RECORDING_OPTIONS: Audio.RecordingOptions = {
  isMeteringEnabled: false,
  android: {
    extension: ".amr",
    outputFormat: Audio.AndroidOutputFormat.AMR_WB,
    audioEncoder: Audio.AndroidAudioEncoder.AMR_WB,
    sampleRate: 16000,
    numberOfChannels: 1,
    bitRate: 23850,
  },
  ios: {
    extension: ".wav",
    outputFormat: Audio.IOSOutputFormat.LINEARPCM,
    audioQuality: Audio.IOSAudioQuality.HIGH,
    sampleRate: 16000,
    numberOfChannels: 1,
    bitRate: 256000,
    linearPCMBitDepth: 16,
    linearPCMIsBigEndian: false,
    linearPCMIsFloat: false,
  },
  web: {},
};

export default function VoiceTranslationScreen() {
  // 번역 서버는 로그인한 사람 단위로 요청을 셈(사용자 #62, 서버 autopilot/translate-login) — 옛 앱처럼 토큰 없이 보내면 나중엔 막힘
  const { accessToken } = useAuth();
  const authHeader: Record<string, string> = accessToken ? { Authorization: `Bearer ${accessToken}` } : {};
  const [sourceLang, setSourceLang] = useState<Lang>("ja");
  const [isRecording, setIsRecording] = useState(false);
  const [loading, setLoading] = useState(false);
  const [recognizedText, setRecognizedText] = useState("");
  const [result, setResult] = useState("");
  const [recording, setRecording] = useState<Audio.Recording | null>(null);
  // 녹음 중에 뒤로 가면 녹음이 안 멈춰 마이크가 계속 켜져 있었고, 다시 들어오면 "한 번에 녹음 하나만" 오류로
  // "녹음을 시작할 수 없어요"만 떴음(2026-12-02 코드 리뷰) → 화면을 떠날 때 정리
  const recRef = useRef<Audio.Recording | null>(null);
  useEffect(() => {
    recRef.current = recording;
  }, [recording]);
  // 권한 창·녹음 준비를 기다리는 동안 마이크를 또 누르면 녹음이 두 개 시작돼 하나는 안 풀렸고, 준비 중에 화면을 떠나면
  // 다 만들어진 녹음이 남았음(2026-12-03 오토파일럿) → 시작 중 표시 + 떠난 뒤 만들어진 녹음은 바로 정리
  const startingRef = useRef(false);
  const unmountedRef = useRef(false);
  useEffect(
    () => () => {
      unmountedRef.current = true;
      const rec = recRef.current;
      if (rec) {
        rec.stopAndUnloadAsync().catch(() => {});
        Audio.setAudioModeAsync({ allowsRecordingIOS: false }).catch(() => {});
      }
    },
    []
  );

  // 인식·번역 중(콜드스타트면 30~60초)에 언어를 바꾸면 늦게 온 옛 방향 결과가 바뀐 언어 바 아래에 떴음
  // → 글자·사진 번역처럼 요청 번호가 바뀐 응답은 버림(52회차 버그 찾기)
  const reqNo = useRef(0);

  const toggleLang = () => {
    reqNo.current++;
    setLoading(false);
    setSourceLang((p) => (p === "ko" ? "ja" : "ko"));
    setRecognizedText("");
    setResult("");
  };

  const startRecording = async () => {
    if (startingRef.current || recRef.current) return;
    startingRef.current = true;
    try {
      const { status } = await Audio.requestPermissionsAsync();
      if (status !== "granted") {
        // 한 번 거부하면 다시 묻지 않아 막다른 길이었음(52회차) → 사진 번역처럼 '설정 열기'
        Alert.alert("마이크 접근이 필요해요", "말로 번역하려면 설정에서 마이크 접근을 허용해 주세요.", [
          { text: "닫기", style: "cancel" },
          { text: "설정 열기", onPress: () => Linking.openSettings() },
        ]);
        return;
      }

      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      });

      const { recording: rec } = await Audio.Recording.createAsync(STT_RECORDING_OPTIONS);
      if (unmountedRef.current) {
        rec.stopAndUnloadAsync().catch(() => {});
        Audio.setAudioModeAsync({ allowsRecordingIOS: false }).catch(() => {});
        return;
      }
      recRef.current = rec;
      setRecording(rec);
      setIsRecording(true);
      setRecognizedText("");
      setResult("");
    } catch {
      Alert.alert("오류", "녹음을 시작할 수 없어요.");
    } finally {
      startingRef.current = false;
    }
  };

  const stopAndProcess = async () => {
    // 정지를 빠르게 두 번 누르면(다시 그리기 전) 두 번째가 이미 멈춘 녹음을 또 멈추려다 "음성 인식에 실패했어요"가 떴음
    // → 첫 번째가 recRef를 비우므로 비어 있으면 넘어감(20회차 버그 찾기)
    if (!recording || !recRef.current) return;
    recRef.current = null;
    const my = ++reqNo.current;
    setIsRecording(false);
    setLoading(true);

    try {
      await recording.stopAndUnloadAsync();
      await Audio.setAudioModeAsync({ allowsRecordingIOS: false });
      const uri = recording.getURI();
      setRecording(null);

      if (!uri) throw new Error("No URI");

      // 1. STT — 서버가 파일 확장자로 인코딩을 판단함(.amr → AMR_WB, .wav → LINEAR16)
      const isAmr = uri.toLowerCase().endsWith(".amr");
      const formData = new FormData();
      formData.append("audio", {
        uri,
        name: isAmr ? "recording.amr" : "recording.wav",
        type: isAmr ? "audio/amr-wb" : "audio/wav",
      } as any);
      formData.append("lang", sourceLang);

      const sttRes = await fetch(`${ENV.TRANSLATION_SERVER_URL}/translate/stt`, {
        method: "POST",
        headers: authHeader,
        body: formData,
      });

      if (sttRes.status === 401) throw new Error("login");
      if (!sttRes.ok) throw new Error("STT failed");

      const { text } = await sttRes.json();
      // 인식 중에 뒤로 가면 아래 '알아듣지 못했어요' Alert가 홈 위에 떴음 — 실패 Alert만 막고 이 경로는 빠져 있었음(버그 찾기 13차)
      if (my !== reqNo.current || unmountedRef.current) return;
      // 말소리를 못 알아들으면 서버가 200 + 빈 글자를 줌 → 예전엔 빈 글자로 번역을 불러 400 → "음성 인식에 실패했어요"만 떴음
      if (typeof text !== "string" || !text.trim()) {
        Alert.alert("알아듣지 못했어요", "조용한 곳에서 조금 더 또렷하게 다시 말해 주세요.");
        return;
      }
      setRecognizedText(text);

      // 2. 번역
      const targetLang: Lang = sourceLang === "ko" ? "ja" : "ko";
      const transRes = await fetch(`${ENV.TRANSLATION_SERVER_URL}/translate`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeader },
        body: JSON.stringify({ text, source: sourceLang, target: targetLang }),
      });

      if (transRes.status === 401) throw new Error("login");
      if (!transRes.ok) throw new Error("Translation failed");

      const { translatedText } = await transRes.json();
      if (my !== reqNo.current) return;
      // 번역 글이 없으면 "⚠️ 번역 결과가 없어요."를 결과 칸에 번역처럼 보여 줬음(이모지, 화면 테스트 52차) → 안내 창으로
      if (typeof translatedText !== "string" || !translatedText.trim()) {
        Alert.alert("번역하지 못했어요", "잠시 후 다시 시도해 주세요.");
        return;
      }
      setResult(translatedText);
    } catch (e) {
      // 인식·번역 중에 뒤로 가면 실패 Alert가 홈 등 다른 화면 위에 떴음(52회차) → 떠난 뒤엔 띄우지 않음
      if (my !== reqNo.current || unmountedRef.current) return;
      if ((e as Error)?.message === "login") Alert.alert("로그인이 필요해요", "로그인이 풀렸어요. 앱을 다시 켜서 로그인한 뒤 해 주세요.");
      else Alert.alert("오류", "음성 인식에 실패했어요.\n다시 시도해주세요.");
    } finally {
      if (my === reqNo.current) setLoading(false);
    }
  };

  const handleMicPress = () => {
    if (isRecording) {
      stopAndProcess();
    } else {
      startRecording();
    }
  };

  return (
    <View style={layout.screen}>
      <SubTop title="음성 번역" background={colors.background} />

      <View style={styles.content}>
        {/* 디자인 2: 제목은 헤더로, 방향은 언어 바(진단 G1·T1). 디자인 1은 그대로 */}
        <LanguageBar source={sourceLang} onSwap={toggleLang} />

        <View style={styles.micSection}>
          <TouchableOpacity
            style={[styles.micButton, isRecording && styles.micButtonRecording]}
            onPress={handleMicPress}
            accessibilityRole="button"
            accessibilityLabel={isRecording ? "녹음 멈추기" : "녹음 시작"}
            activeOpacity={0.7}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color={colors.textWhite} size="large" />
            ) : isRecording ? (
              <View style={styles.stopIcon} />
            ) : (
              <Ionicons name="mic" size={40} color={colors.textWhite} />
            )}
          </TouchableOpacity>

          <Text style={styles.micLabel}>
            {loading
              ? "인식 중..."
              : isRecording
              ? "녹음 중... 탭하여 중지"
              : "마이크를 탭하여 시작"}
          </Text>
        </View>

        {!!recognizedText && (
          <View style={styles.textBox}>
            <Text style={styles.textBoxLabel}>인식된 텍스트</Text>
            <Text style={styles.textBoxContent}>{recognizedText}</Text>
          </View>
        )}

        {!!result && (
          <View style={[styles.textBox, styles.textBoxResult]}>
            <Text style={styles.textBoxLabel}>번역 결과</Text>
            <Text style={styles.textBoxContent}>{result}</Text>
          </View>
        )}
      </View>
    </View>
  );
}

const MIC_SIZE = 96;

const styles = StyleSheet.create({
  content: {
    flex: 1,
    paddingHorizontal: 20,
  },

  titleBlock: {
    paddingTop: 20,
    paddingBottom: 32,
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

  micSection: {
    alignItems: "center",
    paddingVertical: 40,
    gap: 20,
  },
  micButton: {
    width: MIC_SIZE,
    height: MIC_SIZE,
    borderRadius: MIC_SIZE / 2,
    backgroundColor: colors.primary,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 8,
  },
  micButtonRecording: {
    backgroundColor: colors.danger,
    shadowColor: colors.danger,
  },
  stopIcon: {
    width: 22,
    height: 22,
    borderRadius: radius.xs,
    backgroundColor: colors.textWhite,
  },
  micLabel: {
    fontSize: 14,
    color: colors.textTertiary,
    fontWeight: "500",
    textAlign: "center",
  },

  textBox: {
    padding: 16,
    backgroundColor: colors.neutral100,
    borderRadius: radius.md,
    gap: 8,
    marginBottom: 12,
  },
  textBoxResult: {
    backgroundColor: colors.primarySoft,
  },
  textBoxLabel: { fontSize: 12, fontWeight: "600", color: colors.textTertiary },
  textBoxContent: { fontSize: 14, color: colors.textPrimary, lineHeight: 20 },
});
