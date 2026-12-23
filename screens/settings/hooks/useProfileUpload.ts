import AsyncStorage from "@react-native-async-storage/async-storage";
import { ENV } from "@/config/env";
import { storedPhotoValue } from "@/utils/uploadedPhoto";

const API_BASE = ENV.API_BASE_URL;

export async function uploadProfileImage(userId: number, uri: string): Promise<string> {
  const filename = `profile_${userId}_${Date.now()}.jpg`;

  try {
    const token = await AsyncStorage.getItem("accessToken").catch(() => null);
    const res = await fetch(`${API_BASE}/profiles/upload-url`, {
      method: "POST",
      // 토큰을 같이 보냄 — 서버가 아직 확인하진 않지만(깔린 앱 호환), 이 빌드가 퍼지면 서버에서 인증을 필수로 바꿈(2026-12-02 서버 리뷰).
      // 함수 모양을 안 바꾸려고 AuthContext가 저장해 둔 값을 직접 읽음
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify({ filename }),
    });
    if (!res.ok) throw new Error(`업로드 URL 발급 실패: ${res.status}`);
    const presign = await res.json();
    const { url } = presign;

    const file = await fetch(uri);
    const blob = await file.blob();
    const putRes = await fetch(url, { method: "PUT", headers: { "Content-Type": "image/jpeg" }, body: blob });
    if (!putRes.ok) throw new Error(`이미지 업로드 실패: ${putRes.status}`);

    // 새 서버(토큰을 보낸 요청)면 비공개 버킷 경로만, 옛 서버·토큰 없는 요청이면 예전처럼 공개 주소(utils/uploadedPhoto, 사진 접근 7절 ③).
    // 경로는 화면에 바로 못 그리므로 미리보기는 부르는 쪽이 고른 사진(로컬 uri)으로(ProfileEditScreen.container)
    return storedPhotoValue(presign, "profile-images");
  } catch (err) {
    console.error("프로필 이미지 업로드 실패", err);
    throw err;
  }
}
