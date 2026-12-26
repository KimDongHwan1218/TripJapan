import React, { useEffect, useRef, useState } from "react";
import { Alert } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { useNavigation } from "@react-navigation/native";
import { useAuth } from "@/contexts/AuthContext";
import { errorText } from "@/utils/korean";
import { uploadProfileImage } from "./hooks/useProfileUpload";
import { isDrawableUri } from "@/utils/uploadedPhoto";
import { ENV } from "@/config/env";
import { sessionFetch } from "@/utils/sessionFetch";
import ProfileEditScreenView from "./ProfileEditScreen.view";

// 정보 구조(ia-audit 프로필 편집, 2026-12-03 오토파일럿 15회차): 다른 여행자에게 보이는 건 사진·닉네임뿐 →
// 이 둘만 고치고, 이메일은 '로그인 계정' 읽기 전용, 전화번호·소개는 앱 어디에도 안 쓰여서 칸을 뺌(값은 건드리지 않음 — 보내지 않음).
export default function ProfileEditScreenContainer() {
  const navigation = useNavigation();
  const { user, updateProfile } = useAuth();
  // 훅은 return 전에 전부(예전엔 user가 없으면 useState 전에 return null — Hooks 규칙 위반, 2026-12-02 코드 리뷰)
  const [nickname, setNickname] = useState(user?.nickname ?? "");
  const [profileImage, setProfileImage] = useState(user?.profile_image ?? "");
  // 방금 고른 사진의 로컬 uri — 새 서버는 업로드 뒤 주소가 아닌 경로(u1/profile/….jpg)를 줘서 그대로는 못 그림(사진 접근 7절 ③)
  const [preview, setPreview] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  // 사진을 올리는 중에 뒤로 가면, 나중에 실패 알림창이 다른 화면 위에 떴음(36회차 버그 찾기) → 떠난 뒤엔 알림·상태 갱신 안 함
  const alive = useRef(true);
  useEffect(() => () => {
    alive.current = false;
  }, []);
  // 지금 사진의 새 서명 주소 — 기기에 저장된 user.profile_image는 로그인·저장 때 받은 서명 주소(1시간)거나 경로라
  // 그대로 그리면 1시간 뒤 빈 원이 됐음(2026-12-26 10:34 회차 코드 리뷰 3). 내 정보 화면(SettingsScreen의 freshAvatar)과 같은 API로 다시 받음.
  // 기기 사본(AuthContext)은 여기서 고치지 않음 — 그리기만 새 주소로
  const [freshAvatar, setFreshAvatar] = useState<string | null>(null);
  const userId = user?.id;
  useEffect(() => {
    if (userId == null) return;
    let on = true;
    sessionFetch(`${ENV.API_BASE_URL}/community/users/${userId}/profile`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (on && typeof d?.profile_image_url === "string") setFreshAvatar(d.profile_image_url);
      })
      .catch(() => {});
    return () => {
      on = false;
    };
  }, [userId]);
  if (!user) return null;

  const handlePickImage = async () => {
    // 저장 중에 사진을 바꾸면 저장된 건 옛 사진인데 화면은 새 사진으로 바뀌고 곧 닫힘 → 저장·업로드 중엔 막음
    if (saving || uploading) return;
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

    if (result.canceled || !alive.current) return;

    setUploading(true);
    try {
      const localUri = result.assets[0].uri;
      const stored = await uploadProfileImage(Number(user.id), localUri);
      if (alive.current) {
        setProfileImage(stored);
        setPreview(localUri);
      }
    } catch {
      if (alive.current) Alert.alert("사진을 올리지 못했어요", "잠시 후 다시 해 주세요.");
    } finally {
      if (alive.current) setUploading(false);
    }
  };

  // 저장 실패가 처리되지 않아 버튼이 아무 반응 없었음 → 저장 중 표시·실패 알림, 겹쳐 누르기 막기(settings-fixes #30과 같음)
  const handleSave = async () => {
    if (saving || uploading) return;
    setSaving(true);
    try {
      await updateProfile({ nickname: nickname.trim(), profile_image: profileImage });
      // 저장이 오래 걸리는 사이(잠든 서버 30~60초) 뒤로 가서 이미 떠났으면, 늦게 온 성공이 goBack을 한 번 더 불러
      // 내 정보 화면까지 닫혔음(리뷰 쓰기 useReviewWrite와 같은 문제, 2026-12-20 버그 찾기 13차) → 떠났으면 안 부름
      if (alive.current) navigation.goBack();
    } catch (err) {
      // 로그인 만료 같은 이유는 그대로 보여 줌(영어 오류는 errorText가 걸러 냄)
      if (alive.current) Alert.alert("저장하지 못했어요", errorText(err, "잠시 후 다시 해 주세요."));
    } finally {
      if (alive.current) setSaving(false);
    }
  };

  // 그릴 사진: 방금 고른 로컬 사진 → (안 바꿨으면) 서버가 새로 준 서명 주소 → 저장된 값(그릴 수 있을 때만)
  const shown = preview ?? (profileImage === (user.profile_image ?? "") && freshAvatar ? freshAvatar : isDrawableUri(profileImage) ? profileImage : "");

  const changed = nickname.trim() !== (user.nickname ?? "") || profileImage !== (user.profile_image ?? "");

  return (
    <ProfileEditScreenView
      nickname={nickname}
      email={user.email ?? ""}
      profileImage={shown}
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
