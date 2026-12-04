#!/usr/bin/env node
// 디자인 토큰을 안 쓰고 숫자·색을 직접 쓴 곳 세기 — 디자인 시스템 v2(docs/research/design-system-v2.md)를
// 화면에 맞춰 가는 동안 "얼마나 남았나"를 숫자로 보려고(2026-12-03). 고치는 도구가 아니라 세는 도구.
//   node scripts/design-tokens-report.js          → 항목별 합계 + 많이 쓴 파일 10개
//   node scripts/design-tokens-report.js --json   → 기계가 읽을 결과
//   node scripts/design-tokens-report.js --check  → 파일마다 기준(scripts/design-tokens-baseline.json)보다 늘었으면 실패(exit 1)
//   node scripts/design-tokens-report.js --write-baseline → 지금 숫자를 기준으로 저장(줄였을 때 갱신)
// --check는 "규칙을 lint처럼 지키게 하는 장치"(design-system-v2.md 2절 마지막 줄): 옛 화면을 한 번에 다 고칠 순 없으니
// 지금보다 늘리지만 못하게 막고(래칫), 고칠 때마다 기준을 낮춘다(2026-12-03 오토파일럿 18회차)
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const DIRS = ["screens", "components", "navigation"];
// 지울 예정이거나 안 쓰는 화면(항공·호텔·투어)은 세지 않음
const SKIP = [/screens[\\/]home[\\/](flight|hotel|tour)[\\/]/];

const RULES = {
  fontSize: /fontSize:\s*\d+/g, // 글자 단계 type.t1~t8 대신 숫자
  fontWeight: /fontWeight:\s*["']\d{3}["']/g, // 단계에 묶인 굵기 대신 숫자
  hexColor: /["']#[0-9A-Fa-f]{3,8}["']/g, // colors·ui 토큰 대신 색 값
  iconSizeLiteral: /<(Ionicons|MaterialIcons)[^>]*\bsize=\{\d+\}/g, // iconSize 토큰 대신 숫자
  iconOutline: /name=["'][a-z-]+-outline["']/g, // 선 아이콘(선/채움 규칙 점검용)
  iconFilled: /<Ionicons[^>]*\bname=["'](?![a-z-]+-outline["'])[a-z-]+["']/g, // 채운 아이콘
};

function walk(dir, out) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (/\.tsx?$/.test(e.name) && !SKIP.some((r) => r.test(p))) out.push(p);
  }
  return out;
}

const files = DIRS.flatMap((d) => (fs.existsSync(path.join(ROOT, d)) ? walk(path.join(ROOT, d), []) : []));
const totals = Object.fromEntries(Object.keys(RULES).map((k) => [k, 0]));
const perFile = [];
for (const f of files) {
  const src = fs.readFileSync(f, "utf8");
  const row = { file: path.relative(ROOT, f).replace(/\\/g, "/"), total: 0 };
  for (const [k, re] of Object.entries(RULES)) {
    const n = (src.match(re) || []).length;
    row[k] = n;
    totals[k] += n;
    if (!k.startsWith("icon") || k === "iconSizeLiteral") row.total += n; // 선/채움 개수는 위반이 아님
  }
  if (row.total) perFile.push(row);
}
perFile.sort((a, b) => b.total - a.total);

const BASELINE = path.join(__dirname, "design-tokens-baseline.json");
if (process.argv.includes("--write-baseline")) {
  const base = Object.fromEntries(perFile.map((r) => [r.file, r.total]).sort(([a], [b]) => a.localeCompare(b)));
  fs.writeFileSync(BASELINE, JSON.stringify(base, null, 2) + "\n");
  console.log(`기준 저장: 파일 ${Object.keys(base).length}개, 합계 ${perFile.reduce((n, r) => n + r.total, 0)}`);
} else if (process.argv.includes("--check")) {
  const base = fs.existsSync(BASELINE) ? JSON.parse(fs.readFileSync(BASELINE, "utf8")) : {};
  const worse = perFile.filter((r) => r.total > (base[r.file] ?? 0));
  if (worse.length) {
    console.log("디자인 토큰 대신 숫자·색을 직접 쓴 곳이 늘었어요(styles 토큰·text.t1~t8·iconSize를 쓰세요):");
    for (const r of worse) {
      const kinds = ["fontSize", "fontWeight", "hexColor", "iconSizeLiteral"].filter((k) => r[k]).map((k) => `${k} ${r[k]}`).join(", ");
      console.log(`  ${r.file}: ${base[r.file] ?? 0} → ${r.total} (${kinds})`);
    }
    process.exit(1);
  }
  const better = Object.entries(base).filter(([f, n]) => (perFile.find((r) => r.file === f)?.total ?? 0) < n).length;
  console.log(`통과: 늘어난 파일 0개${better ? `, 줄어든 파일 ${better}개 — --write-baseline으로 기준을 낮춰 주세요` : ""}`);
} else if (process.argv.includes("--json")) {
  console.log(JSON.stringify({ files: files.length, totals, top: perFile.slice(0, 20) }, null, 2));
} else {
  console.log(`파일 ${files.length}개`);
  for (const [k, v] of Object.entries(totals)) console.log(`  ${k.padEnd(16)} ${v}`);
  console.log("많이 쓴 파일(fontSize+fontWeight+hex+아이콘 크기 숫자):");
  for (const r of perFile.slice(0, 10)) console.log(`  ${String(r.total).padStart(3)}  ${r.file}`);
}
