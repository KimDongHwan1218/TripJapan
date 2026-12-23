// 서버가 새 계정에 넣는 기본 프로필 사진(routes/auth.js DEFAULT_PROFILE_IMAGE — 검은 테두리 사람 그림).
// 화면에서 제일 무거운 덩어리가 돼서(46회차 CI 프로필 편집 사진) 앱은 이 주소를 '사진 없음'으로 보고 옅은 회색 원을 그린다.
const DEFAULT_PROFILE_IMAGES = ["encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRbFQcO-4Xn3BmOajGASg21cqBAAQvPz7zYpw"];

export function realProfileImage(uri?: string | null): string | null {
  if (!uri) return null;
  // 서버가 서명 주소로 바꾸기 전의 경로(u1/profile/….jpg, 사진 접근 7절 ③)는 그릴 수 없음 → 기본 그림
  if (!/^[a-z][a-z0-9+.-]*:/i.test(uri.trim())) return null;
  return DEFAULT_PROFILE_IMAGES.some((d) => uri.includes(d)) ? null : uri;
}
