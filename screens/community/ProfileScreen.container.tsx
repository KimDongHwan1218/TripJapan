import React from "react";
import { RouteProp, useNavigation, useRoute } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { CommunityStackParamList } from "@/navigation/CommunityStackNavigator";
import ProfileView from "./ProfileScreen.view";
import { useProfile } from "./hooks/useProfile";

type Route = RouteProp<CommunityStackParamList, "ProfileScreen">;
type Nav = NativeStackNavigationProp<CommunityStackParamList, "ProfileScreen">;

// 프로필: 자료는 hooks/useProfile(내 정보 프로필형 첫 화면과 공용)
export default function ProfileScreenContainer() {
  const { userId } = useRoute<Route>().params;
  const navigation = useNavigation<Nav>();
  const { profile, photos, loading, failed, photosFailed, reload } = useProfile(userId);

  return (
    <ProfileView
      profile={profile}
      loading={loading}
      failed={failed}
      onRetry={reload}
      photos={photos}
      photosFailed={photosFailed}
      onBack={() => navigation.goBack()}
      onPressPhoto={(postId) => navigation.navigate("PostDetailScreen", { postId })}
    />
  );
}
