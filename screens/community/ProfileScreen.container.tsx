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
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0); // 다시 시도
  // 글 목록만 실패하면 사진 칸이 말없이 사라졌음(2026-12-03 오토파일럿) → 프로필은 보여 주고 사진 자리에 한 줄
  const [photosFailed, setPhotosFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setFailed(false);
    Promise.all([
      fetch(`${ENV.API_BASE_URL}/community/users/${userId}/profile`).then((r) => {
        if (!r.ok) throw new Error(`profile ${r.status}`);
        return r.json();
      }),
      fetch(`${ENV.API_BASE_URL}/community/posts?user_id=${userId}&limit=60&offset=0`)
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
    ])
      .then(([prof, posts]) => {
        if (!alive) return;
        setProfile(prof);
        setPhotosFailed(posts == null);
        setPhotos(
          (Array.isArray(posts) ? posts : [])
            .filter((p: any) => p.image_urls?.length)
            .map((p: any) => ({ id: p.id, uri: p.image_urls[0] }))
        );
      })
      .catch((e) => {
        console.warn("[ProfileScreen] 프로필 불러오기 실패", e?.message ?? e);
        if (alive) setFailed(true);
      })
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [userId, attempt]);

  return (
    <ProfileView
      profile={profile}
      loading={loading}
      failed={failed}
      onRetry={() => setAttempt((n) => n + 1)}
      photos={photos}
      photosFailed={photosFailed}
      onBack={() => navigation.goBack()}
      onPressPhoto={(postId) => navigation.navigate("PostDetailScreen", { postId })}
    />
  );
}
