import React, { useCallback, useRef } from "react";
import { View, ScrollView, StyleSheet } from "react-native";
import { useNavigation, useRoute, RouteProp, useFocusEffect } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import Text from "@/components/ui/Text";
import { ListRow, SubTop, kit, type } from "@/components/kit";
import type { PolicyParams } from "@/navigation/SettingsStackNavigator";

// 정보 구조(ia-audit 약관, 2026-12-03 오토파일럿 15회차): 탭 2개 + 한 덩어리 글 → 문서 목록 → 문서마다 한 화면.
// 목록은 문서가 늘어도(위치기반서비스 약관·오픈소스 라이선스) 줄만 더하면 됨. 본문은 '제 n조'·'n.' 줄을 조항 제목으로 굵게 나눔.
// 6조 2항 항공·숙박 중개 문구는 그 기능을 지워서 뺌(ia-audit '바로 해도 되는 것'). 시행일·위치·푸시 항목은 법적 내용이라 사용자 결정 전엔 그대로.

const TERMS = `제 1조 (목적)
본 약관은 niru(이하 "회사")가 제공하는 일본 여행 정보 서비스(이하 "서비스")의 이용 조건 및 절차, 회사와 이용자 간의 권리·의무 및 책임사항을 규정함을 목적으로 합니다.

제 2조 (정의)
1. "서비스"란 회사가 제공하는 여행 정보, 커뮤니티, 일정 관리 등 모든 서비스를 의미합니다.
2. "이용자"란 본 약관에 따라 회사가 제공하는 서비스를 이용하는 회원을 말합니다.

제 3조 (서비스 이용)
1. 서비스는 연중무휴 24시간 제공됩니다.
2. 회사는 시스템 점검, 증설 및 교체를 위해 서비스를 일시적으로 중단할 수 있습니다.
3. 이용자는 서비스 이용 시 관련 법령과 본 약관을 준수해야 합니다.

제 4조 (회원가입 및 계정)
1. 소셜 로그인(카카오, 구글)을 통해 회원가입이 이루어집니다.
2. 이용자는 본인의 계정을 타인에게 양도하거나 공유할 수 없습니다.

제 5조 (커뮤니티 이용)
1. 이용자는 타인의 권리를 침해하거나 법령에 위반되는 게시물을 작성해서는 안 됩니다.
2. 다음 행위는 금지됩니다:
   - 욕설, 비방, 혐오 표현
   - 광고성 게시글 및 스팸
   - 개인정보 무단 게시
   - 허위 정보 유포

제 6조 (면책조항)
1. 회사는 무료로 제공하는 서비스의 이용과 관련하여 이용자에게 발생한 손해에 대해 책임지지 않습니다.

제 7조 (약관의 변경)
회사는 필요한 경우 약관을 변경할 수 있으며, 변경 시 앱 내 공지사항을 통해 안내합니다.`;

const PRIVACY = `개인정보 처리방침

niru(이하 "회사")는 이용자의 개인정보를 중요하게 생각하며, 개인정보 보호법을 준수합니다.

1. 수집하는 개인정보 항목
   - 필수: 소셜 로그인 정보(이름, 이메일, 프로필 이미지)
   - 선택: 닉네임, 자기소개, 전화번호

2. 개인정보 수집 및 이용 목적
   - 회원 식별 및 서비스 제공
   - 커뮤니티 기능 운영
   - 서비스 개선 및 신규 기능 개발
   - 공지사항 전달

3. 개인정보 보유 및 이용 기간
   - 회원 탈퇴 후 30일까지 보관 후 파기
   - 단, 관련 법령에 따라 보존이 필요한 경우 해당 기간 동안 보관

4. 개인정보 제3자 제공
   회사는 이용자의 개인정보를 원칙적으로 제3자에게 제공하지 않습니다.
   단, 이용자의 동의가 있거나 법령의 규정에 의한 경우는 예외로 합니다.

5. 개인정보 파기
   개인정보 보유 기간 경과 및 처리 목적 달성 후 해당 정보를 지체 없이 파기합니다.

6. 이용자의 권리
   이용자는 언제든지 자신의 개인정보를 조회, 수정, 삭제할 수 있습니다.
   설정 > 프로필 편집에서 직접 수정하거나, 고객센터로 문의해 주세요.

7. 문의처
   개인정보 관련 문의: support@tavi.app`;

type Doc = "terms" | "privacy";
// 디자인 루프 45회차: 회색 바탕 + 흰 카드 + 보라 아이콘 + 잘리던 부제("서비스 이용 조건과 커뮤…") →
// 흰 바탕 줄 목록, 이름만(내 정보 ⑧ 설정 줄과 같은 골격 — 줄 이름이 곧 설명)
const DOCS: { key: Doc; title: string; text: string }[] = [
  { key: "terms", title: "이용약관", text: TERMS },
  { key: "privacy", title: "개인정보 처리방침", text: PRIVACY },
];

// 빈 줄로 나뉜 덩어리마다 첫 줄이 '제 n조 (…)' 또는 'n. …'이면 조항 제목, 나머지는 본문
const HEADING = /^(제\s?\d+조|\d+\.)\s/;
function splitSections(text: string) {
  return text
    .split(/\n\s*\n/)
    .map((block) => {
      const [first, ...rest] = block.split("\n");
      return HEADING.test(first) ? { heading: first.trim(), body: rest.join("\n") } : { heading: null, body: block };
    })
    .filter((sec) => sec.heading || sec.body.trim());
}

// 이 화면은 설정 스택("PolicyScreen")과 로그인 전 RootStack("Policy") 두 곳에 붙음 → 두 이름을 다 아는 목록 기준으로 타입을 잡음.
// 예전엔 설정 스택 기준이라 route.name이 늘 "PolicyScreen"인 것처럼 보였고, RootStack의 Policy는 params가 undefined로 적혀 있었음
type PolicyRoutes = { PolicyScreen: PolicyParams; Policy: PolicyParams };
type Nav = NativeStackNavigationProp<PolicyRoutes>;

export default function PolicyScreen() {
  const navigation = useNavigation<Nav>();
  const route = useRoute<RouteProp<PolicyRoutes, keyof PolicyRoutes>>();
  const doc = DOCS.find((d) => d.key === route.params?.doc);
  // push는 navigate와 달리 누를 때마다 화면을 하나 더 쌓음 → 줄을 빨리 두 번 누르면 같은 약관이 두 겹 열려
  // 뒤로를 두 번 눌러야 목록으로 돌아왔음. 한 번 열면 이 화면에 다시 돌아올 때까지 무시
  const opening = useRef(false);
  useFocusEffect(
    useCallback(() => {
      opening.current = false;
    }, [])
  );
  const open = (key: Doc) => {
    if (opening.current) return;
    opening.current = true;
    navigation.push(route.name, { doc: key });
  };

  if (!doc) {
    return (
      <View style={[styles.screen, { backgroundColor: kit.card }]}>
        <SubTop onBack={() => navigation.goBack()} title="약관·정책" background={kit.card} />
        <ScrollView contentContainerStyle={styles.listContent}>
          <View>
            {DOCS.map((d) => (
              <ListRow
                key={d.key}
                title={d.title}
                arrow
                // 로그인 전 RootStack에선 이 화면 이름이 "Policy"라 "PolicyScreen"으로 push하면 받을 곳이 없어 무반응이었음(30회차)
                // → 지금 라우트 이름 그대로 push
                onPress={() => open(d.key)}
              />
            ))}
          </View>
        </ScrollView>
      </View>
    );
  }

  // 개인정보 처리방침 본문 첫 줄이 제목을 한 번 더 적고 있어서 화면 제목과 겹침 → 같은 줄은 뺌
  const sections = splitSections(doc.text).filter((sec) => !(sec.heading === null && sec.body.trim() === doc.title));
  return (
    <View style={[styles.screen, { backgroundColor: kit.card }]}>
      <SubTop onBack={() => navigation.goBack()} background={kit.card} />
      <ScrollView contentContainerStyle={styles.docContent} showsVerticalScrollIndicator={false}>
        <Text style={type.t2}>{doc.title}</Text>
        {sections.map((sec, i) => (
          <View key={i} style={styles.section}>
            {sec.heading ? <Text style={[type.t5, styles.heading]}>{sec.heading}</Text> : null}
            {sec.body.trim() ? <Text style={[type.t6, styles.body]}>{sec.body.replace(/^[ \t]+/gm, "")}</Text> : null}
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: kit.bg },
  listContent: { paddingTop: 8, paddingBottom: 48 }, // 좌우 여백은 ListRow 안에(gutter)
  docContent: { paddingHorizontal: kit.gutter, paddingTop: 8, paddingBottom: 64 },
  section: { marginTop: 24 },
  heading: { color: kit.text1 },
  body: { marginTop: 6, color: kit.text2 },
});
