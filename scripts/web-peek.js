#!/usr/bin/env node
// 웹 모드로 앱을 띄워 화면을 글(접근성 트리)로 읽고 눌러 보는 도구.
// 클라우드 세션처럼 폰·에뮬레이터가 없는 곳에서 화면 구조를 빠르게 확인하려고 만듦.
//
// 사용법: node scripts/web-peek.js [--build] [--clean] [--shot] [--login] [--text] [/경로] [눌러볼 글자 ...]
//   예) node scripts/web-peek.js 일정            첫 화면 출력 → '일정' 눌러 다시 출력
//       node scripts/web-peek.js --build 둘러보기 맛집
//   --build  dist/를 다시 만든다(없으면 자동으로 만듦). 코드 고친 뒤엔 꼭 붙일 것.
//   --clean  Metro 캐시를 지우고 빌드(환경변수를 바꿨을 때. 24초쯤 걸림)
//   --shot   단계마다 스크린샷을 /tmp/web-peek-N.png 로 저장(저장소에 넣지 말 것)
//   --login  가짜 로그인 세션(localStorage)으로 시작 — 탭 화면부터. 인증 API는 401이라 오류·빈 상태가 보임
//   --text   접근성 트리 대신 보이는 글자(innerText)를 출력
//
// 한계: 지도(react-native-maps)는 metro.config.js에서 웹일 때 회색 상자로 바꿔 둠.
//       .env가 없으면 config/env.ts 기본 서버 주소를 쓰고, 로그인 필요한 화면은 못 봄.
//       Playwright는 미리 설치된 것을 쓴다(require('playwright')).
const { execSync } = require('child_process');
const fs = require('fs');
const http = require('http');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');

const args = process.argv.slice(2);
const flags = new Set(args.filter((a) => a.startsWith('--')));
const rest = args.filter((a) => !a.startsWith('--'));
const startPath = rest[0] && rest[0].startsWith('/') ? rest.shift() : '/';
const taps = rest;

const t0 = Date.now();
const sec = (t) => ((Date.now() - t) / 1000).toFixed(1) + 's';

function build() {
  const t = Date.now();
  console.error('[web-peek] 웹 빌드 중 (expo export -p web)...');
  // .env가 없으면 config/env.ts가 시작하자마자 throw해 빈 화면이 된다 → 빌드에만 가짜 값을 넣는다.
  // (Supabase 직접 조회는 실패하지만 화면 구조는 보임. 진짜 값이 환경변수에 있으면 그것을 씀)
  const env = {
    EXPO_PUBLIC_SUPABASE_URL: 'https://web-peek-placeholder.supabase.co',
    EXPO_PUBLIC_SUPABASE_ANON_KEY: 'web-peek-placeholder',
    ...process.env,
  };
  execSync(`npx expo export -p web${flags.has('--clean') ? ' --clear' : ''} --output-dir dist`, { cwd: ROOT, env, stdio: ['ignore', 'ignore', 'inherit'] });
  console.error(`[web-peek] 빌드 ${sec(t)}`);
}

const MIME = {
  '.html': 'text/html', '.js': 'application/javascript', '.json': 'application/json',
  '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml',
  '.ttf': 'font/ttf', '.woff': 'font/woff', '.woff2': 'font/woff2', '.ico': 'image/x-icon',
};

// 정적 파일 서버. 없는 경로는 index.html로 돌려 SPA 라우팅이 되게 한다.
function serve() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const url = decodeURIComponent(req.url.split('?')[0]);
      let file = path.join(DIST, url);
      if (!file.startsWith(DIST) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
        file = path.join(DIST, 'index.html');
      }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
      fs.createReadStream(file).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}

async function dump(page, label, step) {
  // 렌더가 끝날 때까지 잠깐 기다린다(네트워크 대기는 서버 콜드스타트 때문에 길게 잡지 않음)
  await page.waitForLoadState('networkidle', { timeout: 4000 }).catch(() => {});
  await page.waitForTimeout(500);
  console.log(`\n===== ${label} (${page.url().replace(/^http:\/\/[^/]+/, '')}) =====`);
  if (flags.has('--text')) {
    console.log(await page.evaluate(() => document.body.innerText));
  } else {
    console.log(await page.locator('body').ariaSnapshot());
  }
  if (flags.has('--shot')) {
    const f = `/tmp/web-peek-${step}.png`;
    await page.screenshot({ path: f });
    console.error(`[web-peek] 스크린샷 ${f}`);
  }
}

(async () => {
  if (flags.has('--build') || !fs.existsSync(path.join(DIST, 'index.html'))) build();
  const { chromium } = require('playwright');
  const server = await serve();
  const base = `http://127.0.0.1:${server.address().port}`;
  const t = Date.now();
  const browser = await chromium.launch();
  // 갤럭시 S23 비슷한 크기
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: 'ko-KR' });
  page.on('pageerror', (e) => console.error('[페이지 오류]', e.message));
  if (flags.has('--login')) {
    // 로그인 뒤 화면 보기: 웹의 AsyncStorage는 localStorage라 저장된 세션을 미리 넣으면 AuthContext가
    // '저장된 토큰으로 바로 진입'한다(앱 코드 수정 없음). refreshToken이 없어 갱신·로그아웃은 안 일어나고,
    // 가짜 토큰이라 인증 API는 401 → 화면의 오류·빈 상태가 보인다. 권한 안내도 본 것으로 둔다.
    await page.addInitScript(() => {
      localStorage.setItem('user', JSON.stringify({ id: 'web-peek', nickname: '웹확인' }));
      localStorage.setItem('accessToken', 'web-peek-fake');
      localStorage.setItem('@permission_notice_v1', '1');
    });
  }
  try {
    await page.goto(base + startPath);
    await dump(page, '첫 화면', 0);
    for (let i = 0; i < taps.length; i++) {
      const label = taps[i];
      // 버튼/탭 역할을 먼저 찾고, 없으면 글자로 찾는다. 같은 글자가 여럿이면 보이는 첫 번째.
      let target = page.getByRole('tab', { name: label }).or(page.getByRole('button', { name: label }));
      if ((await target.count()) === 0) target = page.getByText(label, { exact: true });
      if ((await target.count()) === 0) target = page.getByText(label);
      const n = await target.count();
      if (n === 0) { console.log(`\n[web-peek] '${label}' 을(를) 찾지 못함 — 중단`); break; }
      await target.filter({ visible: true }).first().click({ timeout: 5000 });
      await dump(page, `'${label}' 누른 뒤`, i + 1);
    }
  } finally {
    await browser.close();
    server.close();
  }
  console.error(`[web-peek] 확인 ${sec(t)} / 전체 ${sec(t0)}`);
})().catch((e) => { console.error(e); process.exit(1); });
