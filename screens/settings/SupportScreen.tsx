import React, { useState } from "react";
import { View, StyleSheet, ScrollView, Platform } from "react-native";
import { openLink } from "@/utils/openLink";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import Constants from "expo-constants";
import Text from "@/components/ui/Text";
import { kit, ListRow, Press, SubTop, type } from "@/components/kit";
import { colors, spacing } from "@/styles";
import { corner, iconSize, rhythm } from "@/styles/foundation";
import { useAuth } from "@/contexts/AuthContext";

// 고객센터 — 정보 구조(2026-12-03, docs/research/ia-audit.md 고객센터).
// 예전: 문의하기(이메일·더미 전화 010-1234-5678·운영 시간) → FAQ 3개(탈퇴 경로가 틀림, "일정 공유 준비 중"), 스크롤 없음.
// 사람은 먼저 스스로 풀어 보려 함 → 자주 묻는 질문(접힘)이 먼저, 안 풀리면 이메일 한 줄(앱 버전·기기 자동 첨부).
// 1인 개발이라 전화·운영 시간은 뺌. 답은 실제 동작 기준으로만 적는다(바뀌면 여기도).

const SUPPORT_EMAIL = "support@tavi.app";

const FAQ = [
  { q: "앱을 처음 켤 때 오래 걸려요.", a: "서버가 한동안 쉬고 있으면 깨어나는 데 30초~1분쯤 걸려요. 한 번 깨어나면 그다음부터는 빨라져요." },
  { q: "리뷰를 고치거나 지울 수 있나요?", a: "리뷰는 장소마다 한 사람에 하나예요. 쓴 날부터 7일 안에 장소 상세에서 고치거나 지울 수 있어요." },
  { q: "사진 번역·사진 올리기가 안 돼요.", a: "휴대폰 설정 > 애플리케이션 > niru > 권한에서 사진·카메라를 허용해 주세요." },
  { q: "장소 이름이 이상하게 나와요.", a: "장소 한국어 이름을 차례로 고치고 있어요. 이상한 이름을 아래 이메일로 알려 주시면 먼저 고칠게요." },
  { q: "니루톡에 쓴 글을 고칠 수 있나요?", a: "내 글 상세 화면 오른쪽 위 ⋯ 를 눌러 고치거나 지울 수 있어요." },
  { q: "회원 탈퇴는 어떻게 하나요?", a: "내 정보 탭 맨 아래 '회원 탈퇴'에서 할 수 있어요. 탈퇴하면 여행과 일정을 다시 볼 수 없어요." },
];

export default function SupportScreen() {
  const navigation = useNavigation();
  const { user } = useAuth();
  const [open, setOpen] = useState<number | null>(null);

  // 문의 메일에 답하는 데 필요한 정보를 미리 넣음(사용자가 따로 적지 않아도 되게)
  const mail = () => {
    const info = [
      "",
      "",
      "---- 아래 정보는 지우지 말아 주세요 ----",
      `앱 버전: ${Constants.expoConfig?.version ?? "?"}`,
      `기기: ${Platform.OS} ${String(Platform.Version)}`,
      user?.id ? `회원 번호: ${user.id}` : "로그인 안 함",
    ].join("\n");
    const url = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent("[niru 문의] ")}&body=${encodeURIComponent(info)}`;
    // 메일 앱이 없으면 예전엔 아무 반응 없었음 → 주소를 알려 줌
    openLink(url, `메일 앱이 없어요. ${SUPPORT_EMAIL} 으로 보내 주세요.`);
  };

  return (
    <View style={styles.screen}>
      <SubTop onBack={() => navigation.goBack()} title="고객센터" background={colors.surface} />
      <ScrollView contentContainerStyle={styles.content}>
        {/* 46회차(design-loop): 구역 제목 t4(굵은 큰 글자) → L2 묶음 라벨 t8 회색(알림 설정·내 정보 '설정'과 같게), 묶음 사이 56 → 32 */}
        <View style={styles.first}>
          <Text style={[type.t8, styles.label]}>자주 묻는 질문</Text>
          {FAQ.map((f, i) => {
            const on = open === i;
            return (
              <View key={f.q}>
                {/* 펼침 상태는 expanded로 읽힘(스크린리더 "펼쳐짐/접힘") — 예전엔 라벨 끝 "답 보기/접기" 글자로만 알려 줌 */}
                <Press onPress={() => setOpen(on ? null : i)} scaleTo={0.985} pressedBg={kit.press} style={styles.q} accessibilityLabel={f.q} expanded={on}>
                  <Text style={[type.t5, styles.qText]}>{f.q}</Text>
                  <Ionicons name={on ? "chevron-up" : "chevron-down"} size={iconSize.s} color={kit.text3} />
                </Press>
                {/* 답은 회색 면 안에 — 예전엔 같은 흰 바탕 회색 글자라 어디까지가 답인지, 다음 질문이 어디서 시작하는지 흐렸음 */}
                {on ? (
                  <View style={styles.a}>
                    <Text style={type.t6}>{f.a}</Text>
                  </View>
                ) : null}
              </View>
            );
          })}
        </View>

        <View style={styles.block}>
          <Text style={[type.t8, styles.label]}>해결이 안 되면</Text>
          {/* 부제는 한 줄로 잘려서(ListRow sub 1줄) "주소 · 안내"가 좁은 폰에서 말줄임 → 주소만 두고 안내는 아래 한 줄로 */}
          <ListRow title="이메일로 문의하기" sub={SUPPORT_EMAIL} arrow onPress={mail} />
          <Text style={[type.t8, styles.note]}>앱 버전과 기기 정보가 함께 보내져서 따로 적지 않아도 돼요.</Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  content: { paddingBottom: spacing.xxxl },
  first: { paddingTop: rhythm.inner },
  block: { marginTop: rhythm.block },
  q: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingHorizontal: kit.gutter, paddingVertical: spacing.lg },
  qText: { flex: 1 },
  note: { color: kit.text3, paddingHorizontal: kit.gutter, marginTop: spacing.xs },
  label: { color: kit.text3, paddingHorizontal: kit.gutter, marginBottom: rhythm.inner },
  a: { marginHorizontal: kit.gutter, marginBottom: spacing.md, padding: spacing.lg, borderRadius: corner.control, backgroundColor: kit.bg },
});
