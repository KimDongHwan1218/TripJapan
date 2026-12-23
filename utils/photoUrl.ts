// 실제로 그려질 수 있는 사진 주소만 돌려줌(아니면 null).
// 서버 places의 thumbnail_url은 대부분 테스트 더미 'https://dummy.image/place_N.jpg'(없는 도메인)라
// '사진 있음'으로 걸러져 가볼 곳에 들어가고, 에뮬레이터에선 onError가 늦거나 안 와서 큰 회색 칸으로 남았음(39회차 CI).
// 빈 문자열·'null' 문자열·http(안드로이드 cleartext 차단)·상대경로도 사진 없음으로 본다.
const FAKE_HOSTS = ["dummy.image"];

export function photoUrl(url?: string | null): string | null {
  const u = (url ?? "").trim();
  if (!/^https:\/\/[^/]/i.test(u)) return null;
  const host = u.slice(8).split(/[/?#:]/)[0].toLowerCase();
  if (FAKE_HOSTS.some((h) => host === h || host.endsWith(`.${h}`))) return null;
  return u;
}

// <Image source>용. 위키미디어는 User-Agent가 없거나 기본값(okhttp)이면 403이라 안드로이드에서 회색 칸만 남았음(2026-12-23 실기기).
// 위키미디어 UA 정책대로 앱 이름과 연락처(공개 저장소)를 밝힌다. 다른 주소는 그대로.
const WIKIMEDIA = /^https:\/\/(commons|upload)\.wikimedia\.org\//;
const UA = "niru/1.0 (https://github.com/KimDongHwan1218/TripJapan)";
export function imgSrc(uri: string): { uri: string; headers?: Record<string, string> } {
  return WIKIMEDIA.test(uri) ? { uri, headers: { "User-Agent": UA } } : { uri };
}
