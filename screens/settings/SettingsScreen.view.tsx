import React from "react";
import { Image, ScrollView, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Text from "@/components/ui/Text";
import { FadeUp, kit, Press, Top, type } from "@/components/kit";
import { corner, iconSize, rhythm, tabular, ui } from "@/styles/foundation";
import { spacing } from "@/styles/spacing";

// 와이어프레임 v1 규격: 아바타 56 원
const AVATAR = 56;
// 손가락 기준 누를 자리 최소 높이(kit 뒤로 버튼·글자 버튼과 같은 44)
const TOUCH = 44;

type Props = {
  name: string | null; // null = 로그인 정보 없음 → 프로필 줄 숨김
  avatarUri: string | null;
  tripCount: number | null; // null = 아직 불러오는 중(개수 숨김)
  pastCount: number | null;
  savedCount: number | null; // null = 받는 중·실패(개수 숨김)
  postCount: number | null; // null = 불러오는 중·실패(개수 숨김)
  onProfileEdit: () => void;
  onMyProfile: (() => void) | null; // 내 공개 프로필(니루톡) — 로그인 안 했으면 null
  onPastTrips: () => void;
  onSaved: () => void;
  onMyPosts: () => void;
  onNotification: () => void;
  onEmergency: () => void;
  onNotice: () => void;
  onSupport: () => void;
  onPolicy: () => void;
  onLogout: () => void;
  onDelete: () => void;
};

// 내 정보 첫 화면 — 와이어프레임 v1「⑧ 내 정보(L1, 목록형)」. 카드·테두리 없이 흰 바탕 위 줄 목록.
// 예전엔 회색 바탕에 흰 카드 다섯 + 줄마다 색 아이콘 칸·설명 줄("대사관·경찰·병원")이라 무엇이 먼저인지 안 보였음.
// 여백은 4(글자 사이)·12(줄 안·줄 세로)·32(구역 사이) 세 층만(설정 머리 아래 8은 와이어프레임 지정), 1 프로필 → 2 내가 남긴 것(개수) → 3 설정(작은 글자) → 계정(조용한 글자).
export default function SettingsScreenView(p: Props) {
  const status = [p.tripCount !== null ? `여행 ${p.tripCount}번` : null, p.savedCount !== null ? `저장 ${p.savedCount}` : null].filter(Boolean).join(" · ");
  return (
    <View style={s.screen}>
      {/* 로고 줄만 — 오른쪽 알림 아이콘은 아래 설정 "알림" 줄과 같은 곳으로 가서 뺌(와이어프레임 ⑧) */}
      <Top background={ui.page} />
      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
        {/* 1순위: 프로필 줄 — 누르면 프로필 편집. CI(maestro)가 "프로필 편집"으로 찾으므로 접근성 라벨로 남김 */}
        {p.name !== null ? (
          <FadeUp index={0}>
            <Press onPress={p.onProfileEdit} scaleTo={0.985} pressedBg={kit.press} style={s.profile} accessibilityLabel="프로필 편집">
              {/* 사진 없으면 검은 테두리 placeholder png 대신 옅은 회색 원(프로필 편집·니루톡 Avatar와 같게, 46회차) */}
              {p.avatarUri ? (
                <Image source={{ uri: p.avatarUri }} style={s.avatar} resizeMode="cover" />
              ) : (
                <View style={[s.avatar, s.avatarEmpty]}>
                  <Ionicons name="person" size={iconSize.l} color={kit.text3} />
                </View>
              )}
              <View style={s.profileText}>
                <Text style={type.t2} numberOfLines={1}>{p.name}</Text>
                {/* 개수를 아직 못 받았으면 줄째 숨김 — 빈 글자 줄이 이름 아래 4+한 줄 높이를 차지해 이름이 위로 떠 보였음(디자인 깎기) */}
                {status ? <Text style={[type.t7, tabular]} numberOfLines={1}>{status}</Text> : null}
              </View>
              <Ionicons name="chevron-forward" size={iconSize.s} color={kit.text3} />
            </Press>
          </FadeUp>
        ) : null}

        {/* 2순위: 내가 남긴 것 — 오른쪽 개수(내 글은 서버 프로필의 글 수, 못 받으면 화살표만) */}
        <FadeUp index={1} style={s.block}>
          {/* 줄 사이 구분선 없음(와이어프레임 ⑧ — 줄 세로 여백 12가 경계, 구분선은 니루톡 글 목록처럼 촘촘한 목록에서만) */}
          <MainRow icon="airplane-outline" label="지난 여행" count={p.pastCount} onPress={p.onPastTrips} />
          <MainRow icon="heart-outline" label="저장한 곳" count={p.savedCount} onPress={p.onSaved} />
          <MainRow icon="document-text-outline" label="내 글" count={p.postCount} onPress={p.onMyPosts} />
          {/* 내 공개 프로필 길(39회차에 되살림) — 프로필 줄은 프로필 편집으로 가서 따로 줄로 둠 */}
          {p.onMyProfile ? <MainRow icon="person-circle-outline" label="내 프로필" count={null} onPress={p.onMyProfile} /> : null}
        </FadeUp>

        {/* 3순위: 설정 — 작은 머리글 + 14 글자 줄, 아이콘·설명 줄 없음 */}
        <FadeUp index={2} style={s.block}>
          <Text style={[type.t8, s.header]}>설정</Text>
          <SubRow label="알림" onPress={p.onNotification} />
          <SubRow label="긴급 연락처" onPress={p.onEmergency} />
          <SubRow label="공지사항" onPress={p.onNotice} />
          {/* 와이어프레임 ⑧: "고객센터 · 약관" 한 줄 — 둘 다 드물게 찾는 곳이라 줄 하나에 두 글자 버튼(CI는 글자 "고객센터"·"약관"으로 누름) */}
          <View style={s.pairRow}>
            <Press onPress={p.onSupport} scaleTo={0.97} style={s.pairItem} accessibilityLabel="고객센터">
              <Text style={[type.t6, s.subText]}>고객센터</Text>
            </Press>
            {/* 가운뎃점은 보이기만 — 스크린리더가 "점"을 따로 읽지 않게 */}
            <Text style={type.t6} accessibilityElementsHidden importantForAccessibility="no">·</Text>
            <Press onPress={p.onPolicy} scaleTo={0.97} style={s.pairItem} accessibilityLabel="약관">
              <Text style={[type.t6, s.subText]}>약관</Text>
            </Press>
            {/* 와이어프레임 ⑧은 이 줄에도 › — 위 세 줄과 오른쪽 끝이 같게(예전엔 이 줄만 화살표가 없어 목록이 끝난 것처럼 보였음) */}
            <View style={s.rowLabel} />
            <Ionicons name="chevron-forward" size={iconSize.s} color={kit.text3} style={s.pairChevron} />
          </View>
        </FadeUp>

        {/* 계정: 드물게, 실수로 누르면 안 되는 것 — 화살표 없는 조용한 글자(확인창은 container) */}
        <FadeUp index={3} style={s.block}>
          <Press onPress={p.onLogout} style={s.quiet} accessibilityLabel="로그아웃">
            <Text style={type.t7}>로그아웃</Text>
          </Press>
          <Press onPress={p.onDelete} style={s.quiet} accessibilityLabel="회원 탈퇴">
            <Text style={type.t7}>회원 탈퇴</Text>
          </Press>
        </FadeUp>
      </ScrollView>
    </View>
  );
}

function MainRow({ icon, label, count, onPress }: { icon: keyof typeof Ionicons.glyphMap; label: string; count: number | null; onPress: () => void }) {
  return (
    <Press onPress={onPress} scaleTo={0.985} pressedBg={kit.press} style={s.row} accessibilityLabel={label}>
      <Ionicons name={icon} size={iconSize.m} color={ui.body} />
      <Text style={[type.t5, s.rowLabel]} numberOfLines={1}>{label}</Text>
      {count !== null ? <Text style={[type.t7, tabular]}>{count}</Text> : null}
      <Ionicons name="chevron-forward" size={iconSize.s} color={kit.text3} />
    </Press>
  );
}

function SubRow({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Press onPress={onPress} scaleTo={0.985} pressedBg={kit.press} style={s.row} accessibilityLabel={label}>
      <Text style={[type.t6, s.subLabel]} numberOfLines={1}>{label}</Text>
      <Ionicons name="chevron-forward" size={iconSize.s} color={kit.text3} />
    </Press>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: ui.page },
  scroll: { paddingTop: spacing.xs, paddingBottom: rhythm.block },
  block: { marginTop: rhythm.block },
  profile: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingHorizontal: kit.gutter, paddingVertical: spacing.md },
  avatar: { width: AVATAR, height: AVATAR, borderRadius: corner.full, backgroundColor: ui.tint },
  avatarEmpty: { alignItems: "center", justifyContent: "center" },
  profileText: { flex: 1, gap: spacing.xs },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingHorizontal: kit.gutter, paddingVertical: spacing.md },
  rowLabel: { flex: 1 },
  subLabel: { flex: 1, color: ui.ink },
  subText: { color: ui.ink },
  // 두 글자 버튼 줄 — 다른 줄과 같은 세로 12(글자 버튼 자체가 위아래 12를 가져 누를 자리 44 이상).
  // 예전엔 버튼 폭이 글자 폭뿐이라 "약관"은 가로 28쯤 — 좌우 8을 버튼 안으로 넣어 누를 자리를 넓히고,
  // 그만큼 줄 여백을 줄여 글자 위치(왼쪽 gutter)·가운뎃점 간격(8)은 그대로
  pairRow: { flexDirection: "row", alignItems: "center", paddingHorizontal: kit.gutter - spacing.sm },
  pairItem: { paddingVertical: spacing.md, paddingHorizontal: spacing.sm },
  pairChevron: { marginRight: spacing.sm }, // 위 줄들의 › 와 오른쪽 끝을 맞춤(줄 여백을 8 줄인 만큼)
  header: { paddingHorizontal: kit.gutter, marginBottom: spacing.sm },
  // t7(줄 높이 19) + 위아래 12 = 43이라 44에 1 모자랐음 → 최소 높이 44, 글자는 세로 가운데
  quiet: { minHeight: TOUCH, justifyContent: "center", paddingHorizontal: kit.gutter, paddingVertical: spacing.md },
});
