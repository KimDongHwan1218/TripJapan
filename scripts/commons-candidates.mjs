// 위키미디어 공용에서 체인 브랜드 사진 후보 찾기(2026-12-24 오토파일럿, 클라우드는 429로 1개밖에 못 함 → 사용자 PC에서 돌려도 됨).
// 사용법: node scripts/commons-candidates.mjs data/commonsChainQueries.json 결과.json
// 목록: [[대상, 검색어, 이름 일치 정규식]]. 자유 라이선스·사진 형식·해외 지명 없음·이름 일치만 남김. 고른 뒤엔 꼭 눈으로 확인(본사 건물·해외 매장·로고 제외).
import fs from "fs";
const UA = "niru-autopilot/1.0 (https://www.mediawiki.org/wiki/API:Etiquette)";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let last = 0;
async function api(params) {
  const u = new URL("https://commons.wikimedia.org/w/api.php");
  for (const [k, v] of Object.entries({ format: "json", formatversion: "2", ...params })) u.searchParams.set(k, v);
  for (let t = 0; t < 6; t++) {
    const wait = last + 3000 - Date.now();
    if (wait > 0) await sleep(wait);
    last = Date.now();
    const r = await fetch(u, { headers: { "User-Agent": UA } });
    if (r.status === 429 || r.status >= 500) { process.stderr.write("429 wait\n"); await sleep(30000 * (t + 1)); continue; }
    if (!r.ok) throw new Error("HTTP " + r.status);
    const j = await r.json();
    if (j.error?.code === "cirrussearch-too-busy-error") { await sleep(8000 * (t + 1)); continue; }
    if (j.error) throw new Error(j.error.code);
    return j;
  }
  throw new Error("retries exhausted");
}
const list = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const strip = (s) => (s ?? "").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
const FREE = /^(CC0|CC BY(-SA)? [0-9.]+|Public domain|PD.*)$/i;
const ABROAD = /hong ?kong|\bHK\b|taiwan|taipei|singapore|korea|seoul|busan|china|shanghai|beijing|thailand|bangkok|manila|philippin|malaysia|indonesia|vietnam|usa|united states|california|hawaii|new york|london|paris|canada|australia|台灣|台湾|香港|上海|北京|서울|한국|guam|macau|dubai|india/i;
const BAD = /logo|\.svg|\.pdf|\.djvu|menu|receipt|headquarter|本社|map/i;
const out = {};
for (const [target, q, re] of list) {
  let pages = [];
  try {
    const j = await api({ action: "query", generator: "search", gsrsearch: q + " filetype:bitmap", gsrnamespace: "6", gsrlimit: "20", prop: "imageinfo", iiprop: "extmetadata|size|mime", iiextmetadatafilter: "LicenseShortName|Artist|ImageDescription|DateTimeOriginal|Restrictions|Categories" });
    pages = (j.query?.pages ?? []).sort((a, b) => a.index - b.index);
  } catch (e) { out[target] = { error: String(e) }; process.stderr.write(target + " ERR " + e + "\n"); continue; }
  const rx = new RegExp(re, "i");
  const c = [];
  for (const p of pages) {
    const ii = p.imageinfo?.[0] ?? {}; const m = ii.extmetadata ?? {};
    const file = p.title.replace(/^File:/, "");
    const lic = strip(m.LicenseShortName?.value);
    const desc = strip(m.ImageDescription?.value).slice(0, 120);
    const cats = strip(m.Categories?.value);
    const text = file + " " + desc + " " + cats;
    if (!FREE.test(lic) || BAD.test(file) || ABROAD.test(text) || !rx.test(text)) continue;
    if ((ii.width ?? 0) < 800) continue;
    c.push({ file, lic, artist: strip(m.Artist?.value).slice(0, 50), size: `${ii.width}x${ii.height}`, date: strip(m.DateTimeOriginal?.value).slice(0, 10), restr: strip(m.Restrictions?.value), japan: /japan|日本|tokyo|osaka|kyoto|東京|大阪|京都|県|市|区|町|駅|店|prefecture|-ku|-shi|-ken/i.test(text), nameInFile: rx.test(file), desc });
  }
  c.sort((a, b) => (b.nameInFile + b.japan) - (a.nameInFile + a.japan));
  out[target] = c.slice(0, 4);
  process.stderr.write(`${target}: ${c.length}\n`);
  fs.writeFileSync(process.argv[3], JSON.stringify(out, null, 1));
}
