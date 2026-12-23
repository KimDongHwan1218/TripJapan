#!/usr/bin/env node
// 에뮬레이터 CI 사진 자동 비교(docs/AUTOPILOT.md) — 같은 이름 스크린샷을 기준과 픽셀 비교.
//
// 쓰는 법: node scripts/ci-screenshot-diff.js <기준 폴더> <이번 폴더> <차이 이미지 폴더>
//   - 두 폴더를 하위까지 뒤져 같은 파일 이름(ci_*.png)끼리 비교(Maestro가 하위 폴더에 넣는 일이 있었음)
//   - 차이 이미지: diff_<이름>.png — 원본을 흐리게 깔고 바뀐 픽셀만 빨갛게(pixelmatch 기본 출력)
//     이름을 diff_로 시작하게 한 건 업로드 단계의 ci_*.png 찾기에 섞이지 않게 하려는 것
//   - 결과 표(바뀐 비율)를 stdout과 $GITHUB_STEP_SUMMARY에. 무엇이 나와도 종료 코드 0(보고만)
//   - 사진 자체는 요약에 넣지 않음 — 공개 저장소라 실행 기록이 공개됨(사진은 비공개 Supabase로만)

const fs = require('fs');
const path = require('path');
const { PNG } = require('pngjs');
const pixelmatch = require('pixelmatch');

const THRESHOLD = 0.1; // 색 차이 민감도(pixelmatch 기본값). 안티에일리어싱은 pixelmatch가 따로 거름
const NOTICE = 0.005; // 0.5% 넘게 바뀌면 표에서 눈에 띄게

function collect(dir) {
  const map = new Map();
  if (!dir || !fs.existsSync(dir)) return map;
  (function walk(d) {
    for (const f of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, f.name);
      if (f.isDirectory()) walk(p);
      else if (/\.png$/i.test(f.name) && !f.name.startsWith('diff_')) map.set(f.name, p);
    }
  })(dir);
  return map;
}

function diffOne(basePath, curPath, outPath) {
  const a = PNG.sync.read(fs.readFileSync(basePath));
  const b = PNG.sync.read(fs.readFileSync(curPath));
  if (a.width !== b.width || a.height !== b.height) {
    return { sizeMismatch: `${a.width}×${a.height} → ${b.width}×${b.height}`, ratio: 1 };
  }
  const { width, height } = a;
  const out = new PNG({ width, height });
  const changed = pixelmatch(a.data, b.data, out.data, width, height, { threshold: THRESHOLD });
  if (changed > 0 && outPath) fs.writeFileSync(outPath, PNG.sync.write(out));
  return { changed, ratio: changed / (width * height) };
}

function run(baseDir, curDir, outDir) {
  const base = collect(baseDir);
  const cur = collect(curDir);
  if (outDir) fs.mkdirSync(outDir, { recursive: true });
  const rows = [];
  const onlyNew = [];
  for (const [name, p] of [...cur.entries()].sort()) {
    if (!base.has(name)) {
      onlyNew.push(name);
      continue;
    }
    try {
      const outPath = outDir ? path.join(outDir, 'diff_' + name) : null;
      rows.push({ name, ...diffOne(base.get(name), p, outPath) });
    } catch (e) {
      rows.push({ name, error: e.message, ratio: -1 });
    }
  }
  const missing = [...base.keys()].filter((n) => !cur.has(n)).sort();
  return { rows, onlyNew, missing };
}

function report({ rows, onlyNew, missing }) {
  let md = '## 사진 비교(기준: autopilot/baseline)\n\n';
  if (!rows.length && !onlyNew.length) return md + '비교할 사진이 없음(기준을 못 받았거나 이번 스크린샷이 없음)\n';
  const changed = rows.filter((r) => r.ratio > 0);
  md += `비교 ${rows.length}장 · 바뀜 ${changed.length}장 · 기준에 없음 ${onlyNew.length}장 · 이번에 없음 ${missing.length}장\n\n`;
  if (rows.length) {
    md += '| 사진 | 바뀐 비율 | 비고 |\n|---|---|---|\n';
    for (const r of [...rows].sort((x, y) => y.ratio - x.ratio)) {
      let pct = r.error ? '-' : `${(r.ratio * 100).toFixed(2)}%`;
      if (r.ratio >= NOTICE) pct = `**${pct}**`;
      const note = r.error ? `읽기 실패: ${r.error}` : r.sizeMismatch ? `크기 다름 ${r.sizeMismatch}` : r.ratio === 0 ? '같음' : '';
      md += `| ${r.name} | ${pct} | ${note} |\n`;
    }
  }
  if (onlyNew.length) md += `\n기준에 없는 사진: ${onlyNew.join(', ')}\n`;
  if (missing.length) md += `\n이번에 안 찍힌 사진: ${missing.join(', ')}\n`;
  md += '\n_보고만 함 — 차이 이미지(diff_*.png, 바뀐 곳 빨강)는 비공개 Supabase runs/<실행번호>/diff/에._\n';
  return md;
}

module.exports = { run, report, diffOne };

if (require.main === module) {
  try {
    const [baseDir, curDir, outDir] = process.argv.slice(2);
    const md = report(run(baseDir, curDir, outDir));
    process.stdout.write(md);
    if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, md + '\n');
  } catch (e) {
    console.log('사진 비교 중 오류(무시):', e.message);
  }
  process.exit(0);
}
