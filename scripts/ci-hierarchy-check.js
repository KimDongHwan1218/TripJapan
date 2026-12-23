#!/usr/bin/env node
// 에뮬레이터 CI 구조 판정(docs/AUTOPILOT.md) — `maestro hierarchy` JSON을 글자로 판정한다.
// 클라우드 관리자는 스크린샷을 못 보므로(공개 저장소라 사진은 비공개 Supabase로만 감) 화면 상태를 글로 남기는 용도.
//
// 쓰는 법: node scripts/ci-hierarchy-check.js <json 폴더 또는 파일...>
//   - 파일 이름(확장자 뺀 것)이 흐름 이름(ci_smoke 등) → 아래 EXPECTED에서 기대 글자를 찾음
//   - 결과는 마크다운으로 stdout에, $GITHUB_STEP_SUMMARY가 있으면 거기에도 덧붙임
//   - 무엇이 나와도 종료 코드 0(보고만, CI를 실패시키지 않음)
//
// 판정 항목
//   1) 기대 글자: 흐름 마지막 화면에 있어야 할 글자(정규식)가 보이는지
//   2) 일본어: 가나(히라가나·가타카나)가 보이는지 — 화면에 일본어 금지(docs/DESIGN.md)
//   3) 겹침: 누를 수 있는 요소끼리 bounds가 일부 겹치는지(한쪽이 다른 쪽을 감싸는 부모-자식은 제외)
//   4) 화면 밖: 글자·누를 수 있는 요소가 화면 크기를 넘는지

const fs = require('fs');
const path = require('path');

// 흐름별 마지막 화면 기대 글자(정규식). 흐름 끝 화면이 바뀌면 여기도 고친다 — 틀리면 '없음' 경고만 뜬다.
const EXPECTED = {
  ci_smoke: [/애니/], // 마지막: 애니성지 목록(ci_12_anime_list)
  ci_trip: [/여행/], // 마지막: 여행 지운 뒤 지난 여행 목록(ci_t7)
  ci_deep: [/카카오|구글|Google|로그인/], // 마지막: 로그아웃 뒤 로그인 화면(ci_d22)
  ci_offline: [/날씨/], // 마지막: 오프라인 날씨 화면(ci_off_07)
};

const KANA = /[\u3040-\u309F\u30A0-\u30FF\uFF66-\uFF9F]/;
const MIN_OVERLAP = 4; // px — 경계선 1~2px 닿음은 무시
const MAX_LIST = 10; // 항목당 표에 찍는 최대 개수(공개 로그라 길게 안 찍음)

function parseBounds(b) {
  if (!b || typeof b !== 'string') return null;
  const m = b.match(/\[(-?\d+),(-?\d+)\]\[(-?\d+),(-?\d+)\]/);
  if (!m) return null;
  const [x1, y1, x2, y2] = m.slice(1).map(Number);
  return { x1, y1, x2, y2 };
}

// maestro hierarchy 출력 앞에 안내 줄이 섞일 수 있어 첫 '{'부터 읽음
function loadJson(file) {
  const raw = fs.readFileSync(file, 'utf8');
  const i = raw.indexOf('{');
  if (i < 0) throw new Error('JSON 없음');
  return JSON.parse(raw.slice(i));
}

function isTrue(v) {
  return v === true || v === 'true';
}

// 트리를 펼쳐 요소 목록으로
function flatten(root) {
  const out = [];
  (function walk(n) {
    if (!n || typeof n !== 'object') return;
    const a = n.attributes || {};
    const label = a.text || a.accessibilityText || a.hintText || '';
    out.push({
      label: String(label),
      id: a['resource-id'] || '',
      bounds: parseBounds(a.bounds),
      clickable: isTrue(a.clickable) || isTrue(n.clickable),
      enabled: !(a.enabled === 'false' || n.enabled === false),
    });
    (n.children || []).forEach(walk);
  })(root);
  return out;
}

function area(b) {
  return Math.max(0, b.x2 - b.x1) * Math.max(0, b.y2 - b.y1);
}
function contains(a, b) {
  return a.x1 <= b.x1 && a.y1 <= b.y1 && a.x2 >= b.x2 && a.y2 >= b.y2;
}
function intersect(a, b) {
  const w = Math.min(a.x2, b.x2) - Math.max(a.x1, b.x1);
  const h = Math.min(a.y2, b.y2) - Math.max(a.y1, b.y1);
  return w >= MIN_OVERLAP && h >= MIN_OVERLAP ? { w, h } : null;
}

function short(s, n = 30) {
  s = String(s).replace(/\s+/g, ' ').replace(/\|/g, '/').trim();
  return s.length > n ? s.slice(0, n) + '…' : s;
}
function nameOf(e) {
  return short(e.label || e.id || '(이름 없음)');
}

function checkTree(root, flow) {
  const nodes = flatten(root);
  const withB = nodes.filter((n) => n.bounds && area(n.bounds) > 0);
  // 화면 크기 = 가장 큰 bounds(루트가 0,0 크기로 오는 경우가 있어 최대값으로)
  const screen = withB.reduce(
    (s, n) => ({ w: Math.max(s.w, n.bounds.x2), h: Math.max(s.h, n.bounds.y2) }),
    { w: 0, h: 0 },
  );
  // 루트 bounds가 있으면 그것을 화면으로 봄(자식이 넘친 것을 화면으로 착각하지 않게)
  const rb = parseBounds((root.attributes || {}).bounds);
  if (rb && area(rb) > 0) {
    screen.w = rb.x2;
    screen.h = rb.y2;
  }

  const allText = nodes.map((n) => n.label).join('\n');

  const expected = (EXPECTED[flow] || []).map((re) => ({ re: String(re), ok: re.test(allText) }));

  const kana = [...new Set(nodes.filter((n) => KANA.test(n.label)).map((n) => short(n.label, 40)))];

  const clickables = withB.filter((n) => n.clickable && n.enabled);
  const overlaps = [];
  for (let i = 0; i < clickables.length; i++) {
    for (let j = i + 1; j < clickables.length; j++) {
      const a = clickables[i].bounds;
      const b = clickables[j].bounds;
      if (contains(a, b) || contains(b, a)) continue; // 부모-자식(카드 안 버튼 등)은 정상
      const r = intersect(a, b);
      if (r) overlaps.push(`${nameOf(clickables[i])} ↔ ${nameOf(clickables[j])} (${r.w}×${r.h}px)`);
    }
  }

  const offscreen = [];
  if (screen.w > 0 && screen.h > 0) {
    for (const n of withB) {
      if (!(n.clickable || n.label)) continue;
      const b = n.bounds;
      if (b.x1 < 0 || b.y1 < 0 || b.x2 > screen.w || b.y2 > screen.h) {
        offscreen.push(`${nameOf(n)} [${b.x1},${b.y1}][${b.x2},${b.y2}]`);
      }
    }
  }

  return { nodes: nodes.length, clickables: clickables.length, screen, expected, kana, overlaps, offscreen };
}

function collectFiles(args) {
  const files = [];
  for (const a of args) {
    if (!fs.existsSync(a)) continue;
    if (fs.statSync(a).isDirectory()) {
      for (const f of fs.readdirSync(a).sort()) if (f.endsWith('.json')) files.push(path.join(a, f));
    } else files.push(a);
  }
  return files;
}

function list(items) {
  if (!items.length) return '';
  const shown = items.slice(0, MAX_LIST).map((s) => `  - ${s}`);
  if (items.length > MAX_LIST) shown.push(`  - …외 ${items.length - MAX_LIST}개`);
  return shown.join('\n') + '\n';
}

function report(files) {
  let md = '## 구조 판정(maestro hierarchy)\n\n';
  if (!files.length) return md + '판정할 hierarchy JSON이 없음(에뮬레이터 단계가 그 전에 멈췄을 수 있음)\n';
  md += '| 흐름 | 요소/누름 | 기대 글자 | 일본어 | 겹침 | 화면 밖 |\n|---|---|---|---|---|---|\n';
  let detail = '';
  for (const f of files) {
    const flow = path.basename(f, '.json');
    let r;
    try {
      r = checkTree(loadJson(f), flow);
    } catch (e) {
      md += `| ${flow} | 읽기 실패: ${short(e.message, 40)} | | | | |\n`;
      continue;
    }
    const exp = r.expected.length ? (r.expected.every((x) => x.ok) ? '✅' : '❌ 없음') : '-';
    const mark = (arr) => (arr.length ? `⚠️ ${arr.length}` : '✅');
    md += `| ${flow} | ${r.nodes}/${r.clickables} | ${exp} | ${mark(r.kana)} | ${mark(r.overlaps)} | ${mark(r.offscreen)} |\n`;
    const missing = r.expected.filter((x) => !x.ok).map((x) => x.re);
    if (missing.length || r.kana.length || r.overlaps.length || r.offscreen.length) {
      detail += `\n**${flow}** (화면 ${r.screen.w}×${r.screen.h})\n`;
      if (missing.length) detail += `- 기대 글자 없음\n${list(missing)}`;
      if (r.kana.length) detail += `- 일본어 글자\n${list(r.kana)}`;
      if (r.overlaps.length) detail += `- 누름 영역 겹침\n${list(r.overlaps)}`;
      if (r.offscreen.length) detail += `- 화면 밖\n${list(r.offscreen)}`;
    }
  }
  md += detail;
  md += '\n_보고만 함 — 이 판정은 CI를 실패시키지 않음. 각 흐름이 끝난 화면(실패하면 멈춘 화면) 기준._\n';
  return md;
}

module.exports = { checkTree, parseBounds, report, EXPECTED };

if (require.main === module) {
  try {
    const md = report(collectFiles(process.argv.slice(2)));
    process.stdout.write(md);
    if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, md + '\n');
  } catch (e) {
    console.log('구조 판정 중 오류(무시):', e.message);
  }
  process.exit(0);
}
