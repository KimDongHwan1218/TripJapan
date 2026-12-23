// 위키미디어 공용 사진의 작가·라이선스 표시.
// 사진 주소는 DB places.thumbnail_url에 들어 있다(scripts/apply-place-photos.mjs, 바꾸기 전 값은 백업 파일로 되돌릴 수 있음).
// 2026-12-23 사용자: "저작권 문제 없는 범위에서 이미지 채우기". CC BY·BY-SA는 작가·라이선스 표시가 의무라
// 주소에서 공용 파일명을 꺼내 data/commonsCredits.json에서 찾고, 상세 화면이 사진 위에 작게 보여 준다.
// 처음엔 앱 안의 장소→사진 표로 채웠는데, 서버가 사진 유무를 몰라 사진 있는 곳이 뒤쪽 페이지에 묻혔음 → DB로 옮김.

// { 공용 파일명: [작가, 라이선스] }
const CREDITS = require("@/data/commonsCredits.json") as Record<string, [string, string]>;

// text가 있으면 그 문구 그대로 표시(핫페퍼: 「画像提供：ホットペッパー グルメ」), 없으면 "사진 작가 · 라이선스 · Wikimedia Commons"
export type PhotoCredit = { author: string; license: string; pageUrl: string; text?: string };

const FILEPATH = /^https:\/\/commons\.wikimedia\.org\/wiki\/Special:FilePath\/([^?#]+)/;

export function commonsCredit(url?: string | null): PhotoCredit | null {
  const m = FILEPATH.exec(url ?? "");
  if (!m) return null;
  let file: string;
  try { file = decodeURIComponent(m[1]).replace(/_/g, " "); } catch { return null; }
  const row = CREDITS[file];
  if (!row) return null;
  return { author: row[0], license: row[1], pageUrl: `https://commons.wikimedia.org/wiki/File:${m[1]}` };
}

// 서버에서 받은 장소의 사진이 공용 사진이면 출처를 붙인다.
export function withPlaceImage<T extends { thumbnail_url?: string | null }>(p: T): T & { photo_credit?: PhotoCredit } {
  const c = p ? commonsCredit(p.thumbnail_url) : null;
  return c ? { ...p, photo_credit: c } : p;
}
