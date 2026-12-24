import { useCallback, useEffect, useState } from "react";
import { ENV } from "@/config/env";
import type { ProfileData } from "../ProfileScreen.view";
import { sessionFetch } from "@/utils/sessionFetch";
import { listPosts } from "@/services/community";

// 프로필 자료: 서버 /community/users/:id/profile(뱃지 = 다녀온 도시, utils/badges.js) + 그 사람 글 중 사진.
// 타비톡 프로필 화면과 내 정보 '프로필형'(정보 구조 B) 첫 화면이 같이 씀 — 화면마다 같은 요청을 따로 쓰지 않으려고 훅으로.
export function useProfile(userId: number | string | null | undefined) {
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [photos, setPhotos] = useState<{ id: number; uri: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  // 글 목록만 실패하면 사진 칸이 말없이 사라졌음(2026-12-03 오토파일럿) → 프로필은 보여 주고 사진 자리에 한 줄
  const [photosFailed, setPhotosFailed] = useState(false);
  // 다시 받기 — 내 정보(탭 루트, 안 내려감)에서 프로필을 고치고 돌아올 때(17회차 버그 찾기: 닉네임·사진이 옛 값 그대로)
  const [nonce, setNonce] = useState(0);
  const reload = useCallback(() => setNonce((n) => n + 1), []);

  useEffect(() => {
    if (userId == null) {
      setLoading(false);
      return;
    }
    let alive = true;
    // 다시 받을 땐 화면을 그대로 두고 조용히 — 단 프로필이 아예 없을 땐(실패 후 다시 시도) 스피너
    if (nonce === 0 || !profile) setLoading(true);
    setFailed(false);
    Promise.all([
      // 프로필 실패를 null로 삼키면 "여행자 · 다녀온 도시가 없어요"가 사실처럼 보였음(2026-12-02 오토파일럿 8회차) → 실패로 던짐
      sessionFetch(`${ENV.API_BASE_URL}/community/users/${userId}/profile`).then((r) => {
        if (!r.ok) throw new Error(`profile ${r.status}`);
        return r.json();
      }),
      // 실패(!ok·네트워크)는 null(사진 실패 문구), 배열 아닌 응답은 빈 목록 — 예전 동작 그대로
      listPosts({ userId, limit: 60, offset: 0 })
        .then((list) => list ?? [])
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
        console.warn("[useProfile] 프로필 불러오기 실패", e?.message ?? e);
        if (alive) setFailed(true);
      })
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
    // profile은 다시 시도 때 스피너를 띄울지만 정함 — 의존성에 넣으면 받을 때마다 다시 요청함
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, nonce]);

  return { profile, photos, loading, failed, photosFailed, reload };
}
