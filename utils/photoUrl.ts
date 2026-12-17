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
