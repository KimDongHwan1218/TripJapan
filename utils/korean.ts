// 화면에 일본어를 보여주지 않기 위한 도구. 일본어가 섞인 값은 표시하지 않는 쪽으로 처리한다.
// 원인이 우리 데이터가 아니면(구글 응답 등) 언어 지정으로 먼저 해결할 것 — docs/DESIGN.md "공통 동작".
const JAPANESE = /[぀-ヿ一-鿿]/;

export const hasJapanese = (text?: string | null) => !!text && JAPANESE.test(text);

// 일본어가 있으면 null
export const koreanOnly = (text?: string | null) => (text && !hasJapanese(text) ? text : null);
