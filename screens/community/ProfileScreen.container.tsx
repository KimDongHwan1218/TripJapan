import React, { useEffect, useState } from "react";
import { RouteProp, useNavigation, useRoute } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { ENV } from "@/config/env";
import { CommunityStackParamList } from "@/navigation/CommunityStackNavigator";
import ProfileView, { type ProfileData } from "./ProfileScreen.view";

type Route = RouteProp<CommunityStackParamList, "ProfileScreen">;
type Nav = NativeStackNavigationProp<CommunityStackParamList, "ProfileScreen">;

// 프로필: 서버 /community/users/:id/profile(뱃지 = 다녀온 도시, utils/badges.js) + 그 사람 글 중 사진
export default function ProfileScreenContainer() {
  const { userId } = useRoute<Route>().params;
  const navigation = useNavigation<Nav>();
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [photos, setPhotos] = useState<{ id: number; uri: string }[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    Promise.all([
      fetch(`${ENV.API_BASE_URL}/community/users/${userId}/profile`).then((r) => (r.ok ? r.json() : null)),
      fetch(`${ENV.API_BASE_URL}/community/posts?user_id=${userId}&limit=60&offset=0`).then((r) => (r.ok ? r.json() : [])),
    ])
      .then(([prof, posts]) => {
        if (!alive) return;
        setProfile(prof);
        setPhotos(
          (Array.isArray(posts) ? posts : [])
            .filter((p: any) => p.image_urls?.length)
            .map((p: any) => ({ id: p.id, uri: p.image_urls[0] }))
        );
      })
      .catch(() => {})
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [userId]);

  return (
    <ProfileView
      profile={profile}
      loading={loading}
      photos={photos}
      onBack={() => navigation.goBack()}
      onPressPhoto={(postId) => navigation.navigate("PostDetailScreen", { postId })}
    />
  );
}
