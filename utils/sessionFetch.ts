import AsyncStorage from "@react-native-async-storage/async-storage";

// 읽기 요청(글 목록·글 상세·댓글·장소 상세·프로필)에 로그인했으면 토큰을 붙여 보냄.
// 왜: 사진 접근 7절 ②(서버 2026-12-23) — 서버는 PHOTO_MEMBERS_ONLY=1이면 토큰 없는 읽기 요청에 사용자 사진 칸을 비움.
// 예전 앱은 이 GET들에 토큰을 안 보내서, 그 스위치를 켜면 로그인한 사람에게도 사진이 전부 사라짐(docs/research/photo-access.md 7절).
// 서버 optionalAuth는 무효·만료 토큰이면 401 대신 비로그인으로 보므로, 갱신·재시도(utils/authFetch) 없이 저장된 토큰을 그대로 씀.
// 훅이 아닌 함수(HotPostsScreen의 fetchHotPosts 등)에서도 쓰려고 AuthContext 대신 AuthContext가 저장해 둔 값을 직접 읽음(useProfileUpload와 같은 방식).
export async function sessionHeaders(): Promise<Record<string, string>> {
  const token = await AsyncStorage.getItem("accessToken").catch(() => null);
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function sessionFetch(url: string, init: RequestInit = {}): Promise<Response> {
  const auth = await sessionHeaders();
  return fetch(url, { ...init, headers: { ...(init.headers as Record<string, string> | undefined), ...auth } });
}
