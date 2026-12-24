import React from "react";
import { View, StyleSheet, Image, ScrollView, ActivityIndicator, KeyboardAvoidingView, Platform } from "react-native";
import Text, { TextInput } from "@/components/ui/Text";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BottomCTA, Button, CTA_HEIGHT, Press, SectionBand, SubTop, kit, type } from "@/components/kit";
import { Avatar } from "@/components/express";
import { corner, iconSize, rhythm, ui } from "@/styles/foundation";
import { spacing } from "@/styles/spacing";
import { colors } from "@/styles";
import { realProfileImage } from "@/constants/profile";

const NICK_MAX = 20;

type Props = {
  nickname: string;
  email: string;
  profileImage: string;
  uploading: boolean;
  saving: boolean;
  canSave: boolean;
  onChangeNickname: (v: string) => void;
  onPickImage: () => void;
  onSave: () => void;
  onBack: () => void;
};

// 위→아래: 사진(누르면 바꾸기) → 닉네임 → '타비톡에 이렇게 보여요' 미리보기 → 로그인 계정(읽기 전용) → 아래 고정 저장
// 디자인 루프: 와이어프레임 L2(하위 화면) 골격 — 회색 바탕 + 흰 카드였던 것을 흰 바탕 · 라벨(t8) 위 칸 · 여백과 얇은 줄로.
// 기본 사진은 검은 테두리 사람 그림(placeholder png)이 화면에서 제일 무거워 보여서 옅은 회색 원 + text3 아이콘으로
export default function ProfileEditScreenView({ nickname, email, profileImage, uploading, saving, canSave, onChangeNickname, onPickImage, onSave, onBack }: Props) {
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView style={s.screen} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <SubTop onBack={onBack} title="프로필" background={ui.page} />

      <ScrollView
        // BottomCTA는 position: absolute — 버튼 높이 + 아래 안전영역만큼 비워야 마지막 줄(로그인 계정)이 버튼 밑에 안 깔림.
        // 24로 줄였더니 낮은 화면·키보드 열림에서 잘리고 스크롤해도 안 올라왔음(47회차 코드 리뷰). PostCreate·장소 상세와 같은 식
        contentContainerStyle={[s.content, { paddingBottom: CTA_HEIGHT + insets.bottom + spacing.lg }]} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        {/* 사진 + 안내(한 묶음, 사이 12) */}
        <View style={s.photo}>
        <Press onPress={onPickImage} style={s.avatarWrap} accessibilityLabel="프로필 사진 바꾸기" disabled={uploading || saving}>
          {realProfileImage(profileImage) ? (
            <Image source={{ uri: profileImage }} style={s.avatar} />
          ) : (
            <View style={[s.avatar, s.avatarEmpty]}>
              <Ionicons name="person" size={iconSize.xl} color={kit.text3} />
            </View>
          )}
          <View style={s.cameraBadge}>
            {uploading ? <ActivityIndicator size="small" color={colors.textInverse} /> : <Ionicons name="camera" size={iconSize.s} color={colors.textInverse} />}
          </View>
        </Press>
        {/* "사진을 눌러 바꿀 수 있어요" 안내는 뺌(H절 — 카메라 배지가 말함). 46회차 CI: 이 줄까지 있으면 로그인 계정 줄이 저장 버튼 위에서 잘림 */}
        {uploading ? <Text style={[type.t7, s.center]}>사진을 올리는 중이에요</Text> : null}
        </View>

        {/* 닉네임 — 타비톡 글·댓글의 작성자 이름. 라벨 위, 옅은 칸(리뷰 쓰기 내용 칸과 같은 tint) */}
        <View style={s.field}>
          <Text style={[type.t8, { color: kit.text3 }]}>닉네임</Text>
          {/* 글자 수는 칸 안 오른쪽(와이어프레임 ⑲) — 라벨 줄 끝에 있으면 라벨과 같은 무게로 읽혔음 */}
          <View style={s.nickBox}>
          <TextInput
            style={[type.t5, s.nickInput]}
            value={nickname}
            onChangeText={onChangeNickname}
            placeholder="다른 여행자에게 보일 이름"
            placeholderTextColor={kit.text3}
            maxLength={NICK_MAX}
            autoCapitalize="none"
            returnKeyType="done"
          />
          <Text style={[type.t7, s.count, { color: nickname.length > NICK_MAX ? kit.red : kit.text3 }]}>
            {nickname.length}/{NICK_MAX}
          </Text>
          </View>
        </View>

        {/* 미리보기 — 카드 없이 줄 하나 */}
        <View style={s.field}>
          <Text style={[type.t8, { color: kit.text3 }]}>니루톡에 이렇게 보여요</Text>
          <View style={s.previewRow}>
            <Avatar uri={profileImage || null} size={28} />
            {/* 니루톡 글 머리와 같은 한 줄(이름 · 시간 · 댓글) — 이름만 있으면 어디에 어떻게 보이는지 감이 안 왔음 */}
            <Text style={[type.t8, { color: kit.text1, flexShrink: 1 }]} numberOfLines={1}>
              {`${nickname.trim() || "닉네임"} · 방금 · 댓글 0`}
            </Text>
          </View>
        </View>

        {/* 로그인 계정 — 소셜 로그인 이메일이라 여기서 바꿔도 의미가 없었음(전엔 고칠 수 있는 칸).
            고치는 칸(위)과 읽기만 하는 정보(아래)는 성격이 달라서 얇은 줄 대신 8 회색 띠로 끊음(국내 앱식, korean-app-feel.md 4단계).
            줄은 설정 목록 줄처럼 라벨 t6 왼쪽 · 값 오른쪽 — 전엔 라벨이 t7 회색이라 값보다 약해 보여 줄로 안 읽혔음 */}
        {email ? (
          <View>
            <SectionBand style={s.band} />
            <View style={s.account}>
              <Text style={[type.t6, { color: kit.text2 }]}>로그인 계정</Text>
              <Text style={[type.t6, { color: kit.text1, flexShrink: 1 }]} numberOfLines={1}>{email}</Text>
            </View>
          </View>
        ) : null}
      </ScrollView>

      <BottomCTA safe background={ui.page}>
        <View style={{ flex: 1 }}>
          <Button label="저장" onPress={onSave} disabled={!canSave || uploading} loading={saving} />
        </View>
      </BottomCTA>
    </KeyboardAvoidingView>
  );
}

const AVATAR = 96;

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: ui.page },
  // 구역(사진 → 닉네임 → 미리보기 → 계정) 사이 rhythm.block(24) — 32는 낮은 화면에서 계정 줄이 버튼 밑으로 밀렸음(국내 앱 구역 간격 24)
  content: { paddingHorizontal: kit.gutter, paddingTop: spacing.lg, gap: rhythm.block },
  photo: { alignItems: "center", gap: spacing.md },
  avatarWrap: { alignSelf: "center", width: AVATAR, height: AVATAR },
  avatar: { width: AVATAR, height: AVATAR, borderRadius: AVATAR / 2, backgroundColor: ui.tint },
  avatarEmpty: { alignItems: "center", justifyContent: "center" },
  cameraBadge: {
    position: "absolute",
    right: 0,
    bottom: 0,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: kit.text1,
    borderWidth: 2,
    borderColor: ui.page,
    alignItems: "center",
    justifyContent: "center",
  },
  center: { textAlign: "center", color: kit.text3 },
  // 라벨과 칸 사이 8(와이어프레임 ⑲ 머리↔칸 8)
  field: { gap: spacing.sm },
  // 칸 안 여백은 좌우 16 · 위아래 12(값은 그대로, spacing 토큰으로)
  nickBox: { flexDirection: "row", alignItems: "center", borderRadius: corner.control, backgroundColor: ui.tint, paddingRight: spacing.lg },
  nickInput: { flex: 1, color: kit.text1, paddingVertical: spacing.md, paddingLeft: spacing.lg },
  count: { fontVariant: ["tabular-nums"] },
  // 미리보기 줄 위아래 8 여백을 뺌 — 라벨과 줄 사이가 field gap(8) + 8로 닉네임 칸보다 벌어져 따로 노는 것처럼 보였음
  previewRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  // 띠는 화면 끝까지(본문 좌우 여백만큼 밖으로), 위는 구역 간격(gap)이 이미 있어 띠 위 여백은 0
  band: { marginHorizontal: -kit.gutter, marginTop: 0, marginBottom: spacing.xs },
  // 라벨 왼쪽·이메일 오른쪽 한 줄(전엔 라벨 위 두 줄이라 화면 아래에서 잘림). 목록 줄처럼 위아래 16
  account: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: spacing.md, paddingVertical: spacing.lg },
});
