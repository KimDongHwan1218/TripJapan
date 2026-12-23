// 서버가 준 시각 문자열 → epoch ms(못 읽으면 NaN).
// posts·comments의 created_at은 DB 칸이 timestamp without time zone이라 "2026-12-10T15:07:01.690403"처럼
// 시간대 없이 UTC 벽시계로 온다(글 사진 파일 이름의 Date.now()와 대조해 UTC임을 확인, 2026-12-21 버그 찾기 28차).
// new Date()는 시간대 없는 날짜+시간을 기기 현지 시각으로 읽어, 한국 폰에선 방금 쓴 글이 "9시간 전"으로 보였음
// (CI 에뮬레이터는 UTC라 안 드러남) → 시간대 표시가 없으면 UTC로 읽는다. 날짜만("YYYY-MM-DD")은 그대로(이미 UTC로 읽힘).
// 공백 구분("YYYY-MM-DD HH:mm:ss")은 Hermes가 못 읽어 T로 바꿈.
const NO_ZONE = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?)$/;

export function parseServerTime(s?: string | null): number {
  if (!s) return NaN;
  const m = NO_ZONE.exec(s.trim());
  return new Date(m ? `${m[1]}T${m[2]}Z` : s).getTime();
}
