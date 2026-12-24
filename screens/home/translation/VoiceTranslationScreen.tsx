import React, { useEffect, useRef, useState } from "react";
import { View, ScrollView, TouchableOpacity, StyleSheet, ActivityIndicator, Alert, Linking } from "react-native";
import Text from "@/components/ui/Text";
import { Audio } from "expo-av";
import { Ionicons } from "@expo/vector-icons";
import { kit, SubTop, type } from "@/components/kit";
import LanguageBar from "./components/LanguageBar";
import { colors, spacing, radius } from "@/styles";
import { corner, iconSize, ui } from "@/styles/foundation";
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
      setResult(translatedText ?? "⚠️ 번역 결과가 없어요.");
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
    <View style={styles.screen}>
      <SubTop title="음성 번역" background={ui.page} />

      {/* 디자인 2: 제목은 헤더로, 방향은 언어 바(진단 G1·T1). LanguageBar가 좌우 여백(gutter)을 스스로 가짐 —
          예전엔 여기 content에도 좌우 20을 줘서 언어 바만 40 들어가 아래 칸과 줄이 안 맞았음(2026-12-24 tool-dense) */}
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
            <Ionicons name="mic" size={iconSize.xl} color={colors.textWhite} />
          )}
        </TouchableOpacity>

        <Text style={[type.t6, styles.micLabel]}>
          {loading
            ? "인식 중..."
            : isRecording
            ? "녹음 중... 탭하여 중지"
            : "마이크를 탭하여 시작"}
        </Text>
      </View>

      {/* 인식 글자 + 번역 결과를 글자 번역(TextTranslation) 카드와 같은 줄 구성으로: 회색 면 한 장, 칸 사이 가는 선,
          라벨 t8 → 내용. 결과는 t4로 키워 상대에게 보여 주기 쉽게(글자 번역 결과와 같은 단계).
          예전엔 회색 칸·연분홍 칸 두 장(빨강 계열 면은 색 규칙상 강조 버튼 하나에만), 글자 14 손 숫자였음 */}
      {/* 화면이 그냥 View라 결과를 t4로 키운 뒤 긴 문장이 작은 폰에서 아래로 잘렸음(12-24 검토) → 결과만 스크롤 */}
      {recognizedText || result ? (
        <ScrollView style={styles.resultScroll} contentContainerStyle={styles.resultScrollContent}>
        <View style={styles.card}>
          {!!recognizedText && (
            <View style={styles.cell}>
              <Text style={type.t8}>인식된 텍스트</Text>
              <Text style={[type.t6, styles.body]}>{recognizedText}</Text>
            </View>
          )}
          {!!result && (
            <View style={[styles.cell, !!recognizedText && styles.cellLine]}>
              <Text style={type.t8}>번역 결과</Text>
              <Text style={type.t4} selectable>{result}</Text>
            </View>
          )}
        </View>
        </ScrollView>
      ) : null}
    </View>
  );
}

const MIC_SIZE = 96; // 화면 주인공 버튼 하나 — 글자 번역의 작은 말하기 원(48)의 두 배

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: ui.page },

  // 언어 바 ↔ 마이크 ↔ 안내 글: 40·20 손 숫자 → 32·16 토큰(국내 앱 간격, korean-app-feel.md)
  micSection: {
    alignItems: "center",
    paddingVertical: spacing.xxl,
    gap: spacing.lg,
  },
  micButton: {
    width: MIC_SIZE,
    height: MIC_SIZE,
    borderRadius: corner.full,
    backgroundColor: colors.primary,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: spacing.sm },
    shadowOpacity: 0.35,
    shadowRadius: spacing.md,
    elevation: 8,
  },
  micButtonRecording: {
    backgroundColor: colors.danger,
    shadowColor: colors.danger,
  },
  stopIcon: {
    width: spacing.xl,
    height: spacing.xl,
    borderRadius: radius.xs,
    backgroundColor: colors.textWhite,
  },
  micLabel: { color: ui.sub, textAlign: "center" },

  resultScroll: { flex: 1 },
  resultScrollContent: { paddingBottom: spacing.xxl },
  card: { marginHorizontal: kit.gutter, borderRadius: corner.card, backgroundColor: ui.tint, overflow: "hidden" },
  cell: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md, gap: spacing.xs },
  cellLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: ui.lineStrong },
  body: { color: kit.text1 },
});
