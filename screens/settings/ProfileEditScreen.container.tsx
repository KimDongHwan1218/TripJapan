import React, { useState } from "react";
import { Alert } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { useNavigation } from "@react-navigation/native";
import { useAuth } from "@/contexts/AuthContext";
import { uploadProfileImage } from "./hooks/useProfileUpload";
import ProfileEditScreenView from "./ProfileEditScreen.view";

export default function ProfileEditScreenContainer() {
  const navigation = useNavigation();
  const { user, updateProfile } = useAuth();
  // 훅은 return 전에 전부(예전엔 user가 없으면 useState 전에 return null — Hooks 규칙 위반, 2026-12-02 코드 리뷰)
  const [nickname, setNickname] = useState(user?.nickname ?? "");
  const [phone, setPhone] = useState(user?.phone ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [bio, setBio] = useState(user?.bio ?? "");
  const [profileImage, setProfileImage] = useState(user?.profile_image ?? "");
  const [loading, setLoading] = useState(false);
  if (!user) return null;

  const handlePickImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      Alert.alert("권한 필요", "사진 권한이 필요해요. 설정에서 켜 주세요.");
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      quality: 0.8,
    });

    if (result.canceled) return;

    setLoading(true);
    try {
      const uploadedUrl = await uploadProfileImage(Number(user.id), result.assets[0].uri);
      setProfileImage(uploadedUrl);
    } catch {
      Alert.alert("업로드 실패", "사진을 올리지 못했어요. 다시 해 주세요.");
    } finally {
      setLoading(false);
    }
  };

  // 저장 실패가 처리되지 않아 버튼이 아무 반응 없었음 → 저장 중 표시·실패 알림, 겹쳐 누르기 막기
  const handleSave = async () => {
    if (loading) return;
    setLoading(true);
    try {
      await updateProfile({ nickname, phone, email, bio, profile_image: profileImage });
      navigation.goBack();
    } catch {
      Alert.alert("저장하지 못했어요", "잠시 후 다시 시도해주세요.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <ProfileEditScreenView
      nickname={nickname}
      phone={phone}
      email={email}
      bio={bio}
      profileImage={profileImage}
      loading={loading}
      onChangeNickname={setNickname}
      onChangePhone={setPhone}
      onChangeEmail={setEmail}
      onChangeBio={setBio}
      onPickImage={handlePickImage}
      onSave={handleSave}
    />
  );
}
