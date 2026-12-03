import { useCallback, useEffect, useState } from "react";
import { ENV } from "@/config/env";
import type { ProfileData } from "../ProfileScreen.view";

// 프로필 자료: 서버 /community/users/:id/profile(뱃지 = 다녀온 도시, utils/badges.js) + 그 사람 글 중 사진.
// 타비톡 프로필 화면과 내 정보 '프로필형'(정보 구조 B) 첫 화면이 같이 씀 — 화면마다 같은 요청을 따로 쓰지 않으려고 훅으로.
export function useProfile(userId: number | string | null | undefined) {
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [photos, setPhotos] = useState<{ id: number; uri: string }[]>([]);
  const [loading, setLoading] = useState(true);
  // 다시 받기 — 내 정보(탭 루트, 안 내려감)에서 프로필을 고치고 돌아올 때(17회차 버그 찾기: 닉네임·사진이 옛 값 그대로)
  const [nonce, setNonce] = useState(0);
  const reload = useCallback(() => setNonce((n) => n + 1), []);

  useEffect(() => {
    if (userId == null) {
      setLoading(false);
      return;
    }
    let alive = true;
    if (nonce === 0) setLoading(true); // 다시 받을 땐 화면을 그대로 두고 조용히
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
  }, [userId, nonce]);

  return { profile, photos, loading, reload };
}
