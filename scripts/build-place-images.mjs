// 장소 사진 연결표 만들기 — DB는 읽기만 하고, 결과는 data/placeImages.json에 쓴다(이후 apply-place-photos.mjs로 DB에 넣고, 출처는 data/commonsCredits.json).
// 2026-12-23 사용자: "저작권 문제 없는 범위에서, 링크로 로딩해도 좋으니 이미지 채우기. 되돌리기 쉽게, DB는 건드리지 말 것."
//
// 흐름: OSM(Overpass로 미리 받은 JSON들)에서 우리 장소 osm_id에 붙은 wikidata·wikimedia_commons·image 태그
//   → 위키데이터 P18(대표 사진) → 위키미디어 공용 파일의 라이선스·작가(extmetadata)
//   → 자유 라이선스(CC0·퍼블릭 도메인·CC BY·CC BY-SA)만 남김 → { placeId: [파일명, 작가, 라이선스] }
// 앱은 파일명으로 Special:FilePath 썸네일 주소를 만들고, 상세 화면에 작가·라이선스를 표시한다(CC BY·BY-SA 표시 의무).
//
// 사용: node scripts/build-place-images.mjs <overpass JSON 폴더>
//   (Supabase 읽기용 키는 ../TripJapan_Server/.env의 SUPABASE_URL·SUPABASE_SERVICE_ROLE_KEY — 출력하지 않음)
import fs from "fs";
import path from "path";
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const SERVER = path.resolve(import.meta.dirname, "../../TripJapan_Server");
require(path.join(SERVER, "node_modules/dotenv")).config({ path: path.join(SERVER, ".env") });
const { createClient } = require(path.join(SERVER, "node_modules/@supabase/supabase-js"));

const UA = "niru-image-sync/1.0";
const OSM_DIR = process.argv[2];
if (!OSM_DIR) throw new Error("overpass JSON 폴더를 주세요");
const OUT = path.resolve(import.meta.dirname, "../data/placeImages.json");
const CACHE = path.join(OSM_DIR, "_cache.json"); // 위키데이터·공용 응답 캐시(다시 돌릴 때 요청 줄이기)
const cache = fs.existsSync(CACHE) ? JSON.parse(fs.readFileSync(CACHE, "utf8")) : { wd: {}, file: {} };
const saveCache = () => fs.writeFileSync(CACHE, JSON.stringify(cache));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getJson(url, tries = 8, body = null) {
  for (let i = 0; i < tries; i++) {
    try {
      // 공용 API는 POST(form)로 — 일본어 파일명이 많으면 GET 주소가 너무 길어 거절됨
      const r = await fetch(url, body ? { method: "POST", body: new URLSearchParams(body), headers: { "User-Agent": UA, "Api-User-Agent": UA } } : { headers: { "User-Agent": UA, "Api-User-Agent": UA } });
      // 위키미디어는 빠르게 부르면 429 — Retry-After만큼(없으면 점점 길게) 쉬었다가 다시
      if (r.status === 429 || r.status >= 500) { const ra = Number(r.headers.get("retry-after")) || 10 * (i + 1); console.log("  HTTP", r.status, "쉬기", ra, "초"); await sleep(ra * 1000); continue; }
      return await r.json();
    } catch (e) { console.log("  재시도", i + 1, String(e?.cause?.code ?? e?.message ?? e).slice(0, 120)); await sleep(3000 * (i + 1)); }
  }
  throw new Error("요청 실패: " + url.slice(0, 120));
}

// 1) OSM 태그: "node/123" → tags
const osm = new Map();
for (const f of fs.readdirSync(OSM_DIR).filter((n) => n.endsWith(".json") && !n.startsWith("_"))) {
  const j = JSON.parse(fs.readFileSync(path.join(OSM_DIR, f), "utf8"));
  for (const e of j.elements ?? []) osm.set(`${e.type}/${e.id}`, e.tags ?? {});
}
console.log("OSM 객체", osm.size);

// 2) 우리 장소(읽기만): osm_id가 위 목록에 있는 것
const sb = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
const mine = []; // { id, osm, category }
for (let from = 0; ; from += 1000) {
  const { data, error } = await sb.from("places").select("id, osm_id, category").not("osm_id", "is", null).order("id").range(from, from + 999);
  if (error) throw error;
  for (const r of data) if (osm.has(r.osm_id)) mine.push({ id: r.id, osm: r.osm_id, category: r.category });
  if (data.length < 1000) break;
}
console.log("우리 장소 중 OSM 사진 단서 있음", mine.length);

// 3) 파일명 후보: wikimedia_commons(File:) > wikidata P18 > image(공용 주소일 때만)
const normFile = (s) => {
  if (!s) return null;
  let t = decodeURIComponent(String(s).trim());
  const m = t.match(/commons\.wikimedia\.org\/wiki\/(File:[^?#]+)/i) || t.match(/upload\.wikimedia\.org\/wikipedia\/commons\/(?:thumb\/)?[0-9a-f]\/[0-9a-f]{2}\/([^/?#]+)/i);
  if (m) t = m[1].startsWith("File:") ? m[1] : "File:" + m[1];
  if (!/^File:/i.test(t)) return null;
  return "File:" + t.slice(5).replace(/_/g, " ").trim();
};
const needWd = new Set();
for (const p of mine) {
  const t = osm.get(p.osm);
  p.file = normFile(t.wikimedia_commons) || normFile(t.image);
  p.qid = /^Q\d+$/.test(t.wikidata ?? "") ? t.wikidata : null;
  if (!p.file && p.qid && !(p.qid in cache.wd)) needWd.add(p.qid);
}
const qids = [...needWd];
for (let i = 0; i < qids.length; i += 50) {
  const batch = qids.slice(i, i + 50);
  const j = await getJson(`https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&props=claims&ids=${batch.join("|")}`);
  for (const q of batch) {
    const v = j.entities?.[q]?.claims?.P18?.[0]?.mainsnak?.datavalue?.value;
    cache.wd[q] = v ? "File:" + v.replace(/_/g, " ") : null;
  }
  if ((i / 50) % 20 === 0) { saveCache(); console.log("위키데이터", i + batch.length, "/", qids.length); }
  await sleep(1500);
}
saveCache();
for (const p of mine) if (!p.file && p.qid) p.file = cache.wd[p.qid] ?? null;

// 4) 공용 파일 라이선스·작가
const files = [...new Set(mine.map((p) => p.file).filter((f) => f && !(f in cache.file)))];
const strip = (h) => String(h ?? "").replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, " ").trim();
// 일본어 파일명은 주소가 길어져 50개면 요청이 거절됨(414) → 15개씩
for (let i = 0; i < files.length; i += 15) {
  const batch = files.slice(i, i + 15);
  const j = await getJson("https://commons.wikimedia.org/w/api.php", 8, { action: "query", format: "json", prop: "imageinfo", iiprop: "extmetadata|mime", titles: batch.join("|") });
  const norm = new Map((j.query?.normalized ?? []).map((n) => [n.to, n.from]));
  for (const pg of Object.values(j.query?.pages ?? {})) {
    const from = norm.get(pg.title) ?? pg.title;
    const ii = pg.imageinfo?.[0];
    if (!ii) { cache.file[from] = null; continue; }
    const m = ii.extmetadata ?? {};
    cache.file[from] = {
      name: pg.title.slice(5),
      mime: ii.mime,
      license: strip(m.LicenseShortName?.value),
      artist: strip(m.Artist?.value).slice(0, 80),
      restrictions: strip(m.Restrictions?.value),
    };
  }
  for (const f of batch) if (!(f in cache.file)) cache.file[f] = null;
  if ((i / 15) % 20 === 0) { saveCache(); console.log("공용 파일", i + batch.length, "/", files.length); }
  await sleep(1500);
}
saveCache();

// 5) 자유 라이선스만. 사진 형식만(SVG 지도·로고 제외). 개인권·상표 제한(Restrictions)이 붙은 건 뺀다.
const FREE = /^(CC0|Public domain|PD|CC BY(-SA)? \d(\.\d)?|CC BY(-SA)?$)/i;
const out = {};
const stat = { 후보: 0, 파일없음: 0, 라이선스제외: 0, 형식제외: 0, 제한제외: 0, 채택: 0 };
const byCat = {};
for (const p of mine) {
  if (!p.file) continue;
  stat.후보++;
  // 가게(쇼핑·맛집·카페)는 OSM 태그가 가게가 아니라 들어 있는 건물·역 사진인 경우가 많아 뺀다
  // (예: 소프트뱅크 숍 → 포트시티 다케시바 건물 사진, 2026-12-23 표본 확인). 관광지만.
  if (p.category !== "attraction") { stat.가게제외 = (stat.가게제외 ?? 0) + 1; continue; }
  const info = cache.file[p.file];
  if (!info) { stat.파일없음++; continue; }
  if (!/^image\/(jpeg|png|webp)$/.test(info.mime ?? "")) { stat.형식제외++; continue; }
  if (!FREE.test(info.license)) { stat.라이선스제외++; continue; }
  if (info.restrictions) { stat.제한제외++; continue; }
  out[p.id] = [info.name, info.artist || "작가 미상", info.license];
  stat.채택++;
  byCat[p.category] = (byCat[p.category] ?? 0) + 1;
}
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(out));
console.log(stat, byCat, "→", OUT, fs.statSync(OUT).size, "bytes");
