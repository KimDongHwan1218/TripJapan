import React from "react";
import { View, StyleSheet, Image, ScrollView, ActivityIndicator, KeyboardAvoidingView, Platform } from "react-native";
import Text, { TextInput } from "@/components/ui/Text";
import { Ionicons } from "@expo/vector-icons";
import { BottomCTA, Button, Card, Press, SubTop, kit, type } from "@/components/kit";
import { Avatar } from "@/components/express";
import { corner } from "@/styles/foundation";
import profilePlaceholder from "@/assets/images/profile-placeholder.png";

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
export default function ProfileEditScreenView({ nickname, email, profileImage, uploading, saving, canSave, onChangeNickname, onPickImage, onSave, onBack }: Props) {
  return (
    <KeyboardAvoidingView style={s.screen} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <SubTop onBack={onBack} title="프로필" background={kit.bg} />

      <ScrollView contentContainerStyle={s.content} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        {/* 사진 */}
        <Press onPress={onPickImage} style={s.avatarWrap} accessibilityLabel="프로필 사진 바꾸기" disabled={uploading}>
          <Image source={profileImage ? { uri: profileImage } : profilePlaceholder} style={s.avatar} />
          <View style={s.cameraBadge}>
            {uploading ? <ActivityIndicator size="small" color="#FFFFFF" /> : <Ionicons name="camera" size={16} color="#FFFFFF" />}
          </View>
        </Press>
        <Text style={[type.t7, s.center]}>{uploading ? "사진을 올리는 중이에요" : "사진을 눌러 바꿀 수 있어요"}</Text>

        {/* 닉네임 — 타비톡 글·댓글의 작성자 이름 */}
        <Card style={s.card}>
          <View style={s.labelRow}>
            <Text style={[type.t7, { color: kit.text3 }]}>닉네임</Text>
            <Text style={[type.t8, { color: nickname.length > NICK_MAX ? kit.red : kit.text3 }]}>
              {nickname.length}/{NICK_MAX}
            </Text>
          </View>
          <TextInput
            style={[type.t4, s.nickInput]}
            value={nickname}
            onChangeText={onChangeNickname}
            placeholder="다른 여행자에게 보일 이름"
            placeholderTextColor={kit.text3}
            maxLength={NICK_MAX}
            autoCapitalize="none"
            returnKeyType="done"
          />
          <View style={s.preview}>
            <Text style={[type.t8, { color: kit.text3 }]}>니루톡에 이렇게 보여요</Text>
            <View style={s.previewRow}>
              <Avatar uri={profileImage || null} size={28} />
              <Text style={[type.t6, { color: kit.text1, fontWeight: "600" }]} numberOfLines={1}>
                {nickname.trim() || "닉네임"}
              </Text>
            </View>
          </View>
        </Card>

        {/* 로그인 계정 — 소셜 로그인 이메일이라 여기서 바꿔도 의미가 없었음(전엔 고칠 수 있는 칸) */}
        {email ? (
          <Card style={s.card}>
            <Text style={[type.t7, { color: kit.text3 }]}>로그인 계정</Text>
            <Text style={[type.t6, { color: kit.text1, marginTop: 4 }]} numberOfLines={1}>{email}</Text>
          </Card>
        ) : null}
      </ScrollView>

      <BottomCTA background={kit.bg}>
        <View style={{ flex: 1 }}>
          <Button label="저장" onPress={onSave} disabled={!canSave || uploading} loading={saving} />
        </View>
      </BottomCTA>
    </KeyboardAvoidingView>
  );
}

const AVATAR = 96;

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: kit.bg },
  content: { paddingHorizontal: kit.gutter, paddingTop: 16, paddingBottom: 140, gap: 12 },
  avatarWrap: { alignSelf: "center", width: AVATAR, height: AVATAR },
  avatar: { width: AVATAR, height: AVATAR, borderRadius: AVATAR / 2, backgroundColor: kit.iconBg },
  cameraBadge: {
    position: "absolute",
    right: 0,
    bottom: 0,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: kit.text1,
    borderWidth: 2,
    borderColor: kit.card,
    alignItems: "center",
    justifyContent: "center",
  },
  center: { textAlign: "center", color: kit.text3, marginBottom: 8 },
  card: { padding: 16 },
  labelRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  nickInput: { color: kit.text1, paddingVertical: 6, paddingHorizontal: 0 },
  preview: { marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: kit.line, gap: 8 },
  previewRow: { flexDirection: "row", alignItems: "center", gap: 8, padding: 10, borderRadius: corner.control, backgroundColor: kit.bg },
});
