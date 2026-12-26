import React, { useRef, useState } from "react";
import { Clipboard, ScrollView } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { ENV } from "@/config/env";
import { useAuth } from "@/contexts/AuthContext";
import { HomeStackParamList } from "@/navigation/HomeStackNavigator";
import { PHRASES, PHRASE_GROUPS, PhraseGroup, Phrase } from "@/constants/phrases";
import { useRecentTranslations, RecentTranslation } from "./hooks/useRecentTranslations";
import TextTranslationView, { Lang, TEXT_MAX } from "./TextTranslationScreen.view";

const SERVER_URL = ENV.TRANSLATION_SERVER_URL;

// 2026-12-03 정보 구조(ia-pages.md): 홈 → "어떤 방식으로 번역할까요?" 고르기 → 번역 — 급할 때 한 번 더 고르던 단계를 뺌.
// 이 화면이 번역의 첫 화면: 글자 입력이 바로 되고, 사진·말하기는 입력 카드 아래에서, 자주 쓰는 문장은 그 아래에서 한 번에.
// 2026-12-18 와이어프레임 ⑬: 데이터·번역 요청은 여기, 배치는 view. 기본 방향은 한국어 → 일본어(묻는 쪽이 먼저).
export default function TextTranslationContainer() {
  // 번역 서버는 로그인한 사람 단위로 요청을 셈(사용자 #62, 서버 autopilot/translate-login) — 옛 앱처럼 토큰 없이 보내면 나중엔 막힘
  const { accessToken } = useAuth();
  const authHeader: Record<string, string> = accessToken ? { Authorization: `Bearer ${accessToken}` } : {};
  const navigation = useNavigation<NativeStackNavigationProp<HomeStackParamList>>();
  const scrollRef = useRef<ScrollView>(null);
  const { recent, add: addRecent } = useRecentTranslations();
  const [group, setGroup] = useState<PhraseGroup>(PHRASE_GROUPS[0]);
  const [sourceLang, setSourceLang] = useState<Lang>("ko");
  const [inputText, setInputText] = useState("");
  const [result, setResult] = useState("");
  const [loading, setLoading] = useState(false);
  // 오류 문구는 결과(result)와 따로 — 예전엔 "⚠️ 번역하지 못했어요…"를 result에 넣어 결과 칸에 번역처럼 보였고
  // '복사'를 누르면 그 오류 문구가 복사됐음(2026-12-20 버그 찾기). 결과 칸엔 진짜 번역만, 오류는 복사 버튼 없이 따로
  const [error, setError] = useState("");

  const targetLang: Lang = sourceLang === "ja" ? "ko" : "ja";

  // 요청 번호 — 번역 중(콜드스타트면 30~60초)에 언어를 바꾸거나 자주 쓰는 문장을 누르면 늦게 온 옛 응답이 결과를 덮었음(17회차) → 옛 응답은 버림
  const seq = useRef(0);

  const toggleLang = () => {
    seq.current++;
    setLoading(false);
    setSourceLang((p) => (p === "ko" ? "ja" : "ko"));
    setInputText("");
    setResult("");
    setError("");
  };

  const translate = async () => {
    const text = inputText;
    if (!text.trim()) return;
    const my = ++seq.current;
    setLoading(true);
    setResult("");
    setError("");
    try {
      const res = await fetch(`${SERVER_URL}/translate`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeader },
        // 서버(/translate)는 req.body.text를 읽음 — 예전엔 q로 보내서 항상 "번역 결과가 없어요"였음
        body: JSON.stringify({ text, source: sourceLang, target: targetLang }),
      });
      const data = await res.json().catch(() => ({}));
      if (my !== seq.current) return; // 늦게 온 옛 응답이 새 결과를 덮지 않게
      // 413 = 서버 길이 제한(TEXT_MAX) 초과 — 입력칸 maxLength로 막지만 붙여 넣기 등으로 넘어오면 '잠시 뒤 다시'만 보여 다시 눌러도 계속 실패했음
      // 서버 오류(요청 제한 429 등)도 "번역 결과가 없어요"로 보이던 것 — 다시 하라고 알려 줌
      if (!res.ok) {
        setError(res.status === 401 ? "⚠️ 로그인이 풀렸어요. 앱을 다시 켜서 로그인한 뒤 해 주세요." : res.status === 429 ? "⚠️ 잠시 요청이 많았어요. 조금 뒤 다시 해 주세요." : res.status === 413 ? `⚠️ ${TEXT_MAX}자까지 번역할 수 있어요.` : "⚠️ 번역하지 못했어요. 잠시 뒤 다시 해 주세요.");
        return;
      }
      const out: string | undefined = data.translatedText;
      if (out) setResult(out);
      else setError("⚠️ 번역 결과가 없어요.");
      if (out) addRecent({ text, result: out, source: sourceLang });
    } catch {
      if (my === seq.current) setError("⚠️ 번역 요청 중 오류가 생겼어요.");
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
    setError("");
    addRecent({ text: p.ko, result: p.ja, source: "ko" });
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  };

  // 최근 한 줄: 저장해 둔 결과를 그대로 다시 보여 줌(서버 다시 안 부름)
  const pickRecent = (r: RecentTranslation) => {
    seq.current++;
    setLoading(false);
    setSourceLang(r.source);
    setInputText(r.text);
    setResult(r.result);
    setError("");
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  };

  return (
    <TextTranslationView
      scrollRef={scrollRef}
      sourceLang={sourceLang}
      inputText={inputText}
      result={result}
      error={error}
      loading={loading}
      groups={PHRASE_GROUPS}
      group={group}
      phrases={PHRASES[group]}
      recent={recent[0] ?? null}
      onSwap={toggleLang}
      onChangeText={setInputText}
      onTranslate={translate}
      onCopy={() => result && Clipboard.setString(result)}
      onPhoto={() => navigation.navigate("ImageTranslation")}
      onVoice={() => navigation.navigate("VoiceTranslation")}
      onGroup={setGroup}
      onPhrase={pickPhrase}
      onRecent={pickRecent}
    />
  );
}
