import React from "react";
import { RouteProp, useNavigation, useRoute } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { CommunityStackParamList } from "@/navigation/CommunityStackNavigator";
import { useReturnToTab } from "@/hooks/useReturnToTab";
import ProfileView from "./ProfileScreen.view";
import { useProfile } from "./hooks/useProfile";

type Route = RouteProp<CommunityStackParamList, "ProfileScreen">;
type Nav = NativeStackNavigationProp<CommunityStackParamList, "ProfileScreen">;

// 프로필: 자료는 hooks/useProfile(내 정보 프로필형 첫 화면과 공용)
export default function ProfileScreenContainer() {
  const { userId } = useRoute<Route>().params;
  const navigation = useNavigation<Nav>();
  const { profile, photos, loading, failed, photosFailed, reload } = useProfile(userId);
  // 내 정보 → 내 프로필로 왔으면 뒤로 = 내 정보 탭(예전엔 타비톡 스택에 깔려 니루톡 허브로 감, 2026-12-20 버그 찾기).
  // 글 상세 등 타비톡 안에서 온 경우는 returnTo가 없어 그대로 goBack
  const backToTab = useReturnToTab();

  return (
    <ProfileView
      profile={profile}
      loading={loading}
      failed={failed}
      onRetry={reload}
      photos={photos}
      photosFailed={photosFailed}
      onBack={backToTab ?? (() => navigation.goBack())}
      onPressPhoto={(postId) => navigation.navigate("PostDetailScreen", { postId })}
    />
  );
}
