import React, { useState } from "react";
import { View, StyleSheet, ScrollView, Linking, Alert } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { iconSize } from "@/styles/foundation";
import { useNavigation } from "@react-navigation/native";
import Text from "@/components/ui/Text";
import { kit, ListRow, Press, Section, SubTop, type } from "@/components/kit";
import { colors, radius } from "@/styles";

// 긴급 연락처 — 정보 구조(2026-12-03, docs/research/ia-audit.md 긴급 연락처).
// 예전: 같은 크기의 6줄(110·119·118·대사관·영사콜센터·"여행자보험 긴급출동 1588-1688"). 위급할 때 누를 것과
// 한국어로 도움받을 곳이 섞여 있었고, 보험 번호는 사용자 보험과 무관한 특정 번호로 보여 오안내 위험 → 뺌.
// 지금: ① 지금 위급해요(119·110 큰 버튼 두 개) ② 한국어로 도움받기 ③ 일본어로 말하기(119에 걸면 일본어로 말해야 함) ④ 그 밖에.
// 색은 토큰만(예전 #EF4444 등 손 숫자).

const KOREAN_HELP = [
  { label: "외교부 영사콜센터", sub: "한국어 · 24시간", number: "+82-2-3210-0404" },
  { label: "주일 한국 대사관", sub: "도쿄 · 여권 분실·사건 사고", number: "+81-3-3455-2601" },
];
const OTHERS = [
  { label: "방일 외국인 안내 핫라인(JNTO)", sub: "영어 등 · 24시간", number: "050-3816-2787" },
  { label: "해상 사고", sub: "해상보안청", number: "118" },
];
// 전화로 말하거나 화면을 보여 줄 문장. 일본어는 직접 확인한 것만
const SAY = [
  { ko: "구급차를 불러 주세요.", ja: "救急車を呼んでください。" },
  { ko: "불이 났어요.", ja: "火事です。" },
  { ko: "물건을 도둑맞았어요.", ja: "物を盗まれました。" },
  { ko: "한국어 할 수 있는 분 있나요?", ja: "韓国語を話せる人はいますか？" },
];

// canOpenURL은 안드로이드 11+에서 tel: 조회 선언이 없으면 false라 "연결 불가"로 막혔음 → 바로 열고 실패할 때만 안내
// (예전엔 실패를 조용히 삼켜 태블릿 등에서 눌러도 무반응 — master 2026-12-03 버그 찾기)
function call(number: string) {
  Linking.openURL(`tel:${number.replace(/[^0-9+]/g, "")}`).catch(() => Alert.alert("전화 연결 불가", "이 기기에서는 전화를 지원하지 않아요."));
}

export default function EmergencyContactsScreen() {
  const navigation = useNavigation();
  const [shown, setShown] = useState<string | null>(null);
  return (
    <View style={styles.screen}>
      <SubTop onBack={() => navigation.goBack()} title="긴급 연락처" background={colors.surface} />
      <ScrollView contentContainerStyle={styles.content}>
        {/* ① 지금 위급해요 */}
        <View style={styles.head}>
          <Text style={type.t3}>지금 위급해요</Text>
          <Text style={[type.t7, { marginTop: 2 }]}>일본 어디서나 무료, 휴대폰으로 바로 걸려요.</Text>
        </View>
        <View style={styles.bigRow}>
          <Press outerStyle={{ flex: 1 }} style={[styles.big, { backgroundColor: kit.red }]} onPress={() => call("119")} accessibilityLabel="119 구급·화재 전화">
            <Ionicons name="medkit" size={iconSize.l} color={colors.textWhite} />
            <Text style={styles.bigNum}>119</Text>
            <Text style={styles.bigLabel}>구급 · 화재</Text>
          </Press>
          <Press outerStyle={{ flex: 1 }} style={[styles.big, { backgroundColor: kit.text1 }]} onPress={() => call("110")} accessibilityLabel="110 경찰 전화">
            <Ionicons name="shield" size={iconSize.l} color={colors.textWhite} />
            <Text style={styles.bigNum}>110</Text>
            <Text style={styles.bigLabel}>경찰</Text>
          </Press>
        </View>

        {/* ② 한국어로 도움받기 */}
        <Section title="한국어로 도움받기" space="block">
          {KOREAN_HELP.map((c) => (
            <ListRow key={c.label} title={c.label} sub={`${c.sub} · ${c.number}`} right={<Ionicons name="call" size={iconSize.m} color={kit.text1} />} onPress={() => call(c.number)} />
          ))}
        </Section>

        {/* ③ 일본어로 말하기 — 누르면 크게(전화하며 읽거나 화면을 보여 줌) */}
        <Section title="일본어로 말하기" space="block">
          {SAY.map((p) => (
            <View key={p.ko}>
              <ListRow title={p.ko} onPress={() => setShown(shown === p.ko ? null : p.ko)} arrow={shown !== p.ko} />
              {shown === p.ko ? <Text style={styles.ja}>{p.ja}</Text> : null}
            </View>
          ))}
        </Section>

        {/* ④ 그 밖에 */}
        <Section title="그 밖에" space="block">
          {OTHERS.map((c) => (
            <ListRow key={c.label} title={c.label} sub={`${c.sub} · ${c.number}`} right={<Ionicons name="call-outline" size={iconSize.m} color={kit.text2} />} onPress={() => call(c.number)} />
          ))}
        </Section>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  content: { paddingBottom: 48 },
  head: { paddingHorizontal: kit.gutter, paddingTop: 20 },
  bigRow: { flexDirection: "row", gap: 12, paddingHorizontal: kit.gutter, paddingTop: 16 },
  big: { height: 120, borderRadius: radius.md, alignItems: "flex-start", justifyContent: "flex-end", padding: 16, gap: 2 },
  bigNum: { fontSize: 28, lineHeight: 34, fontWeight: "800", color: colors.textWhite },
  bigLabel: { ...type.t6, color: colors.textWhite, fontWeight: "600" },
  ja: { fontSize: 24, lineHeight: 34, fontWeight: "700", color: kit.text1, paddingHorizontal: kit.gutter, paddingBottom: 16 },
});
