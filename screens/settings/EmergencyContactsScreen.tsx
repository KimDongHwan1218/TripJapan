import React, { useState } from "react";
import { View, StyleSheet, ScrollView } from "react-native";
import { openLink } from "@/utils/openLink";
import { Ionicons } from "@expo/vector-icons";
import { corner, iconSize } from "@/styles/foundation";
import { useNavigation } from "@react-navigation/native";
import Text from "@/components/ui/Text";
import { Asset, ExpandRow, kit, ListLabel, ListRow, Press, Section, SubTop, type } from "@/components/kit";
import { colors, spacing } from "@/styles";

// 긴급 연락처 — 정보 구조(2026-12-03, docs/research/ia-audit.md 긴급 연락처).
// 예전: 같은 크기의 6줄(110·119·118·대사관·영사콜센터·"여행자보험 긴급출동 1588-1688"). 위급할 때 누를 것과
// 한국어로 도움받을 곳이 섞여 있었고, 보험 번호는 사용자 보험과 무관한 특정 번호로 보여 오안내 위험 → 뺌.
// 지금: ① 지금 위급해요(119·110 큰 버튼 두 개) ② 한국어로 도움받기 ③ 일본어로 말하기(119에 걸면 일본어로 말해야 함) ④ 그 밖에.
// 색은 토큰만(예전 #EF4444 등 손 숫자).
// 2026-12-24 다듬기: 전화 줄 오른쪽 아이콘이 한쪽은 검은 채움·한쪽은 회색 선이라 눌러지는 곳인지 흐렸음 → 둘 다 회색 칸(kit Asset) + 선 전화 아이콘.
// 일본어 문장 줄은 화면 이동 화살표(›)였는데 실제로는 그 자리에서 펼쳐짐 → 고객센터 질문처럼 ⌄/⌃.

// 전화 줄 오른쪽 "누르면 걸려요" 표시 — 회색 칸 + 선 아이콘(DESIGN.md 아이콘 규칙)
const CALL = <Asset icon="call-outline" color={kit.text1} />;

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

// canOpenURL은 안드로이드 11+에서 tel: 조회 선언이 없으면 false라 "연결 불가"로 막혔음 → 바로 열고,
// 실패(전화 없는 태블릿 등)하면 예전엔 조용히 무시했는데 긴급 상황이라 번호를 알려 줌
function call(number: string) {
  openLink(`tel:${number.replace(/[^0-9+]/g, "")}`, `이 기기에서는 전화를 걸 수 없어요. ${number} 로 걸어 주세요.`);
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
          <Text style={[type.t7, styles.headSub]}>일본 어디서나 무료, 휴대폰으로 바로 걸려요.</Text>
        </View>
        <View style={styles.bigRow}>
          <Press outerStyle={{ flex: 1 }} style={[styles.big, { backgroundColor: kit.red }]} onPress={() => call("119")} accessibilityLabel="119 구급·화재 전화">
            <Ionicons name="medkit-outline" size={iconSize.l} color={colors.textWhite} />
            <Text style={styles.bigNum}>119</Text>
            <Text style={styles.bigLabel}>구급 · 화재</Text>
          </Press>
          <Press outerStyle={{ flex: 1 }} style={[styles.big, { backgroundColor: kit.text1 }]} onPress={() => call("110")} accessibilityLabel="110 경찰 전화">
            <Ionicons name="shield-outline" size={iconSize.l} color={colors.textWhite} />
            <Text style={styles.bigNum}>110</Text>
            <Text style={styles.bigLabel}>경찰</Text>
          </Press>
        </View>

        {/* ② 한국어로 도움받기 */}
        {/* 2026-12-24(국내 앱다움 #284): 구역 제목 t4(굵은 큰 글자) → 다른 내 정보 하위 화면과 같은 묶음 라벨(kit ListLabel t8).
            큰 전화 버튼(지금 거는 것)과 아래 목록(찾아보는 것)은 성격이 달라 8 회색 띠로 한 번만 끊음 */}
        <Section space="chapter">
          <ListLabel>한국어로 도움받기</ListLabel>
          {KOREAN_HELP.map((c) => (
            <ListRow key={c.label} title={c.label} sub={`${c.sub} · ${c.number}`} right={CALL} onPress={() => call(c.number)} />
          ))}
        </Section>

        {/* ③ 일본어로 말하기 — 누르면 크게(전화하며 읽거나 화면을 보여 줌) */}
        <Section>
          <ListLabel>일본어로 말하기</ListLabel>
          {SAY.map((p) => (
            <View key={p.ko}>
              {/* 한 줄 문장은 두 줄 전화 줄(64)보다 낮은 한 줄 높이 — 고객센터 질문과 같은 kit ExpandRow */}
              <ExpandRow title={p.ko} open={shown === p.ko} onPress={() => setShown(shown === p.ko ? null : p.ko)} />
              {/* 상대에게 보여 줄 문장 — 회색 면 안에 크게(어디까지가 보여 줄 부분인지 분명하게) */}
              {shown === p.ko ? (
                <View style={styles.jaBox}>
                  <Text style={type.t1}>{p.ja}</Text>
                </View>
              ) : null}
            </View>
          ))}
        </Section>

        {/* ④ 그 밖에 */}
        <Section>
          <ListLabel>그 밖에</ListLabel>
          {OTHERS.map((c) => (
            <ListRow key={c.label} title={c.label} sub={`${c.sub} · ${c.number}`} right={CALL} onPress={() => call(c.number)} />
          ))}
        </Section>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  content: { paddingBottom: spacing.xxxl },
  head: { paddingHorizontal: kit.gutter, paddingTop: spacing.gutter },
  headSub: { marginTop: spacing.xxs },
  bigRow: { flexDirection: "row", gap: spacing.md, paddingHorizontal: kit.gutter, paddingTop: spacing.lg },
  // 높이 120 고정 → 안쪽 여백으로(글자 크기가 바뀌어도 넘치지 않게)
  big: { borderRadius: corner.control, alignItems: "flex-start", justifyContent: "flex-end", padding: spacing.lg, paddingTop: spacing.xxl, gap: spacing.xxs },
  bigNum: { ...type.t1, color: colors.textWhite },
  bigLabel: { ...type.t6, color: colors.textWhite, fontWeight: "600" },
  jaBox: { marginHorizontal: kit.gutter, marginBottom: spacing.md, padding: spacing.lg, borderRadius: corner.control, backgroundColor: kit.bg },
});
