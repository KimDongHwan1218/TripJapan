import AsyncStorage from "@react-native-async-storage/async-storage";

// 인증이 필요한 요청을 보내고, 401이면 토큰을 한 번 갱신해 다시 보냄(TripContext의 withAuth와 같은 규칙).
// 예전엔 AuthContext·FavoritesContext·리뷰 작성(useReviewWrite)에 같은 코드가 세 벌 있어 한쪽만 고치면
// 규칙이 어긋날 수 있었음(코드 리뷰) → 여기 하나로. refresh는 AuthContext의 refreshAccessToken을 넘겨받음
// (AuthContext를 여기서 import하면 AuthContext → utils → AuthContext로 순환이 생김)
//
// - 재시도 없이는: 며칠 안 켠 앱에서 백그라운드 갱신이 잠든 서버 때문에 늦으면 만료 토큰으로 나가 '실패'만 뜨고
//   다시 해도 같았음(탈퇴·프로필 수정·하트·리뷰).
// - auth.token은 갱신된 토큰으로 바뀜 — 프로필 수정처럼 요청을 두 번 보내는 곳에서 두 번째 요청이 또 401 →
//   또 갱신하지 않게. 부르는 쪽은 auth.token이 그대로인지로 '재시도하지 못한 401'을 가릴 수 있음.
// - token이 null이면 Authorization 없이 보냄(리뷰 작성의 비로그인 경로).
export async function authFetch(
  url: string,
  init: RequestInit,
  auth: { token: string | null },
  refresh: () => Promise<string | null>
): Promise<Response> {
  const send = (token: string | null) =>
    fetch(url, {
      ...init,
      headers: { ...(init.headers as Record<string, string>), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    });
  const used = auth.token;
  const res = await send(used);
  if (res.status !== 401) return res;
  // 시작 때 백그라운드 갱신이 먼저 끝났으면 이 갱신은 null(옛 세션 응답 무시 규칙) → 저장된 새 토큰으로 다시 보냄
  const newToken = (await refresh()) ?? (await AsyncStorage.getItem("accessToken").catch(() => null));
  if (!newToken || newToken === used) return res;
  auth.token = newToken;
  return send(newToken);
}
