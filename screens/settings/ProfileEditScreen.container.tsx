import React, { useState } from "react";
import { Alert } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { useNavigation } from "@react-navigation/native";
import { useAuth } from "@/contexts/AuthContext";
import { uploadProfileImage } from "./hooks/useProfileUpload";
import ProfileEditScreenView from "./ProfileEditScreen.view";

// 정보 구조(ia-audit 프로필 편집, 2026-12-03 오토파일럿 15회차): 다른 여행자에게 보이는 건 사진·닉네임뿐 →
// 이 둘만 고치고, 이메일은 '로그인 계정' 읽기 전용, 전화번호·소개는 앱 어디에도 안 쓰여서 칸을 뺌(값은 건드리지 않음 — 보내지 않음).
export default function ProfileEditScreenContainer() {
  const navigation = useNavigation();
  const { user, updateProfile } = useAuth();
  // 훅은 return 전에 전부(예전엔 user가 없으면 useState 전에 return null — Hooks 규칙 위반, 2026-12-02 코드 리뷰)
  const [nickname, setNickname] = useState(user?.nickname ?? "");
  const [profileImage, setProfileImage] = useState(user?.profile_image ?? "");
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  if (!user) return null;

  const handlePickImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      Alert.alert("사진 권한이 필요해요", "휴대폰 설정에서 niru의 사진 접근을 허용해 주세요.");
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });

    if (result.canceled) return;

    setUploading(true);
    try {
      const uploadedUrl = await uploadProfileImage(Number(user.id), result.assets[0].uri);
      setProfileImage(uploadedUrl);
    } catch {
      Alert.alert("사진을 올리지 못했어요", "잠시 후 다시 해 주세요.");
    } finally {
      setUploading(false);
    }
  };

  // 저장 실패가 처리되지 않아 버튼이 아무 반응 없었음 → 저장 중 표시·실패 알림, 겹쳐 누르기 막기(settings-fixes #30과 같음)
  const handleSave = async () => {
    if (saving || uploading) return;
    setSaving(true);
    try {
      await updateProfile({ nickname: nickname.trim(), profile_image: profileImage });
      navigation.goBack();
    } catch {
      Alert.alert("저장하지 못했어요", "잠시 후 다시 해 주세요.");
    } finally {
      setSaving(false);
    }
  };

  const changed = nickname.trim() !== (user.nickname ?? "") || profileImage !== (user.profile_image ?? "");

  return (
    <ProfileEditScreenView
      nickname={nickname}
      email={user.email ?? ""}
      profileImage={profileImage}
      uploading={uploading}
      saving={saving}
      canSave={changed && nickname.trim().length > 0}
      onChangeNickname={setNickname}
      onPickImage={handlePickImage}
      onSave={handleSave}
      onBack={() => navigation.goBack()}
    />
  );
}
