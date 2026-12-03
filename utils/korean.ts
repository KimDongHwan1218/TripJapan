// 화면에 일본어를 보여주지 않기 위한 도구. 일본어가 섞인 값은 표시하지 않는 쪽으로 처리한다.
// 원인이 우리 데이터가 아니면(구글 응답 등) 언어 지정으로 먼저 해결할 것 — docs/DESIGN.md "공통 동작".
const JAPANESE = /[぀-ヿ一-鿿]/;

export const hasJapanese = (text?: string | null) => !!text && JAPANESE.test(text);

// 일본어가 있으면 null
export const koreanOnly = (text?: string | null) => (text && !hasJapanese(text) ? text : null);

// 오류 문구: 한글이 있는 메시지(서버가 준 안내 등)만 그대로 보여 주고, 아니면 fallback.
// 인터넷이 끊기면 fetch가 'Network request failed', 잠든 서버의 HTML 응답은 'JSON Parse error …'(영어)를 던져서
// 토스트·알림에 영어가 그대로 떴음(2026-12-03 오토파일럿 23회차)
const HANGUL = /[가-힣]/;
export const errorText = (err: unknown, fallback: string) => {
  const msg = (err as { message?: unknown } | null)?.message;
  return typeof msg === "string" && HANGUL.test(msg) ? msg : fallback;
};
