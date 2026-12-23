// 장소 사진 채우기 — 서버 thumbnail_url이 비었거나 더미면, 위키미디어 공용의 자유 라이선스 사진 링크로 채운다.
// 연결표는 data/placeImages.json(scripts/build-place-images.mjs가 OSM·위키데이터에서 만듦, DB는 안 건드림).
// 2026-12-23 사용자: "저작권 문제 없는 범위에서 이미지 채우기, 링크로 로딩해도 됨, 되돌리기 쉽게".
// 사진은 저장하지 않고 공용 서버에서 바로 받는다(Special:FilePath가 알맞은 크기 썸네일로 넘겨 줌).
// CC BY·BY-SA는 작가·라이선스 표시가 의무라 photo_credit을 같이 달고, 상세 화면이 사진 아래에 보여 준다.
import { photoUrl } from "@/utils/photoUrl";

// { placeId: [공용 파일명, 작가, 라이선스] }
const TABLE = require("@/data/placeImages.json") as Record<string, [string, string, string]>;

// text가 있으면 그 문구 그대로 표시(핫페퍼: 「画像提供：ホットペッパー グルメ」), 없으면 "사진 작가 · 라이선스 · Wikimedia Commons"
export type PhotoCredit = { author: string; license: string; pageUrl: string; text?: string };

export function commonsThumb(file: string, width = 640): string {
  return `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(file.replace(/ /g, "_"))}?width=${width}`;
}

export function placeCommons(id: unknown): { url: string; credit: PhotoCredit } | null {
  const row = TABLE[String(id)];
  if (!row) return null;
  const [file, author, license] = row;
  return {
    url: commonsThumb(file),
    credit: { author, license, pageUrl: `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(file.replace(/ /g, "_"))}` },
  };
}

// 서버에서 받은 장소에 사진 링크를 채움. 서버 사진(진짜)이 있으면 그대로 둔다.
export function withPlaceImage<T extends { id?: unknown; thumbnail_url?: string | null }>(p: T): T & { photo_credit?: PhotoCredit } {
  if (!p || photoUrl(p.thumbnail_url)) return p;
  const c = placeCommons(p.id);
  return c ? { ...p, thumbnail_url: c.url, photo_credit: c.credit } : p;
}
