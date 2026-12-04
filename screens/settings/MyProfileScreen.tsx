import React, { useCallback, useRef } from "react";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { useAuth } from "@/contexts/AuthContext";
import ProfileView from "@/screens/community/ProfileScreen.view";
import { useProfile } from "@/screens/community/hooks/useProfile";

// 내 정보 선택지 2「프로필형」(정보 구조 B 발견 중심, 2026-12-03 사용자 #54, docs/research/ia-pages.md 내 정보 2).
// 의심: 내 정보 첫 화면이 설정 목록이면 열 이유가 없음 — 인스타그램처럼 '내가 남긴 것'(다녀온 도시 스탬프·사진)이 첫 화면, 설정은 오른쪽 위 톱니.
// 화면은 타비톡 프로필(ProfileScreen.view)을 그대로 쓴다(나와 남이 같은 모양이어야 '내 프로필이 남에게 이렇게 보인다'가 됨).
export default function MyProfileScreen() {
  const navigation = useNavigation<any>();
  const { user } = useAuth();
  const { profile, photos, loading, failed, photosFailed, reload } = useProfile(user?.id);
  // 탭 루트라 안 내려감 → 프로필 편집·글쓰기에서 돌아오면 다시 받기(처음 포커스는 훅이 이미 받으니 건너뜀)
  const first = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (first.current) {
        first.current = false;
        return;
      }
      reload();
    }, [reload])
  );

  return (
    <ProfileView
      profile={profile}
      loading={loading}
      failed={failed}
      onRetry={reload}
      photos={photos}
      photosFailed={photosFailed}
      onBack={() => {}}
      onSettings={() => navigation.navigate("SettingsScreen")}
      onPressPhoto={(postId) => navigation.navigate("타비톡", { screen: "PostDetailScreen", params: { postId }, initial: false })}
    />
  );
}
