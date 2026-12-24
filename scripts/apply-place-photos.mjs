// 위키미디어 공용 사진 주소를 places.thumbnail_url에 넣는다(사진이 비어 있는 곳만).
// 2026-12-23 사용자: 브랜드 사진은 DB에 넣어도 됨, 목록은 사진 있는 곳 먼저 → 서버가 사진 유무로 정렬하려면 DB에 있어야 함.
// 되돌리기: 실행할 때마다 바뀌기 전 값을 백업 파일로 남기고, --revert <백업>으로 그대로 되돌린다.
//
// 사용법(서버 폴더의 .env 사용):
//   node scripts/apply-place-photos.mjs <서버폴더> <매핑.json> <백업.json>     매핑: { placeId: 공용파일명 }
//   node scripts/apply-place-photos.mjs <서버폴더> --revert <백업.json>
import fs from "fs";
import path from "path";
import { createRequire } from "module";

const [serverDir, a, b] = process.argv.slice(2);
const req = createRequire(path.join(path.resolve(serverDir), "package.json"));
req("dotenv").config({ path: path.join(serverDir, ".env") });
const { createClient } = req("@supabase/supabase-js");
const s = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

const thumb = (file) => `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(file.replace(/ /g, "_"))}?width=640`;

async function updateEach(pairs) {
  let n = 0;
  // 값이 제각각이라 한 건씩. 같은 값끼리 묶어 in()으로 보냄.
  const byVal = new Map();
  for (const [id, v] of pairs) { const k = v ?? "\u0000"; if (!byVal.has(k)) byVal.set(k, []); byVal.get(k).push(id); }
  for (const [k, ids] of byVal) {
    for (let i = 0; i < ids.length; i += 200) {
      const { error } = await s.from("places").update({ thumbnail_url: k === "\u0000" ? null : k }).in("id", ids.slice(i, i + 200));
      if (error) throw error;
      n += Math.min(200, ids.length - i);
    }
  }
  return n;
}

if (a === "--revert") {
  const bak = JSON.parse(fs.readFileSync(b, "utf8"));
  console.log("reverted", await updateEach(Object.entries(bak.old).map(([id, v]) => [Number(id), v])));
} else {
  const map = JSON.parse(fs.readFileSync(a, "utf8"));
  const ids = Object.keys(map).map(Number);
  const old = {};
  for (let i = 0; i < ids.length; i += 500) {
    const { data, error } = await s.from("places").select("id, thumbnail_url").in("id", ids.slice(i, i + 500));
    if (error) throw error;
    for (const r of data) if (!r.thumbnail_url || /dummy\.image/.test(r.thumbnail_url)) old[r.id] = r.thumbnail_url;
  }
  fs.writeFileSync(b, JSON.stringify({ at: new Date().toISOString(), old }, null, 1));
  console.log("backup", b, Object.keys(old).length);
  console.log("updated", await updateEach(Object.keys(old).map((id) => [Number(id), thumb(map[id])])));
}
