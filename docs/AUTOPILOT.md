# 오토파일럿 — 노트북 없이 Claude가 관리자로 일하는 구조

2026-12-02 사용자 요청: "노트북을 안 켜도 계속 일하고, 네가 최고위 관리자로 여러 작업 에이전트를 다루며, 나는 너하고만 대화."
조건: **돈 0원, 상시 켜둔 PC 없음, 합법적인 작업자 풀만**(여러 Claude 구독 계정 돌려쓰기 금지 — 약관 위반).

## 구조

| 역할 | 어디서 | 무료인 이유 |
|---|---|---|
| 관리자(Claude, 최고위) | claude.ai 클라우드 세션 + 예약 작업 | 사용자 Claude 구독 안. 한도에 걸리면 쉬었다가 재개 |
| 에뮬레이터 테스트·작업자 실행 | GitHub Actions(공개 저장소라 무제한) | 리눅스 실행기에 KVM → 안드로이드 에뮬레이터 + Maestro |
| 대시보드·대기열 API | Render(무료, 기존 서버) + Supabase(무료) | 관리자 사이트에 페이지 추가 |
| 작업자 풀 | 각 도구의 본인 계정 무료 한도(Gemini CLI 등), 선택적으로 API 키 | 대시보드에서 켜기/끄기·예산 |

- Render 무료는 15분 무요청 시 잠들고 512MB·디스크 없음·cron 유료 → 관리자 실행용 아님, 대시보드·API용.
- GCP 상시 무료(e2-micro)는 메모리 1GB·중첩 가상화 없음 → 에뮬레이터 불가. 신규 크레딧은 기간 한정이라 제외.
- 실기기(Galaxy S23)는 큰 변경만 "실기기 확인 대기"로 모아 노트북이 켜질 때 확인.

## 공개 저장소 원칙(GitHub Actions 로그·첨부는 누구나 봄)

- 스크린샷·테스트 결과는 GitHub 첨부(artifact)로 올리지 않는다 → 비공개 Supabase 저장소(버킷 `autopilot`)로 바로.
- 비밀값은 GitHub Secrets로만, 로그에 찍지 않는다.
- 에뮬레이터는 **테스트 전용 계정**으로 로그인(서버 `/auth/test-login`, 비밀값이 맞을 때만, 실사용자 데이터·실명·사진 없음).
- 이미 공개되는 것: 앱 소스·커밋 메시지·docs(지금도 동일). 비공개 유지: `.env`, 스크린샷, 서버 저장소, DB.

## 대시보드 4페이지(관리자 사이트)

1. **에이전트** — 작업자 풀 현황(종류·상태·사용량·예산), 추가/끄기, 관리자 다음 재개 시각
2. **작업 내역·변경 로그** — 대기열(할 일→진행→검증 대기→완료), 작업마다 원인→변경→검증 요약·커밋 링크, 승인 필요 목록
3. **시안·스크린샷** — 캔버스 아티팩트와 에뮬레이터 스크린샷을 버전별로, 최신만 펼치고 구버전은 링크로 접기·오래되면 삭제
4. **대화** — 사용자 ↔ 관리자. 메시지는 대기열로, 관리자가 깨어 있으면 바로·쉬는 중이면 재개 때 답

## 단계와 진행 상황

- [x] **1. 에뮬레이터 시험(GitHub Actions)** — 가장 불확실한 부분부터
  - [x] 계획 문서(이 파일)
  - [x] 서버 `POST /auth/test-login` (TEST_LOGIN_SECRET 없으면 404, 테스트 계정 자동 생성)
  - [x] 앱: CI 빌드에만 들어가는 테스트 로그인(EXPO_PUBLIC_TEST_LOGIN_SECRET 있을 때)
  - [x] `.github/workflows/emulator.yml` + `maestro/flows/ci_smoke.yaml`
  - [x] 사용자 준비: Render 환경변수, GitHub Secrets, Supabase 버킷 `autopilot` (2026-12-02 완료, push는 Claude가 하기로)
  - [x] 서버 배포 확인: test-login 틀린 값 → 401
  - [x] 첫 실행 → 홈 스크린샷이 Supabase에 올라오면 완료 (2026-12-02 실행 46872029931: 7장, 테스트 계정 로그인·데이터 로딩 확인. 빌드~끝 약 20분)
- [ ] **2. 대시보드 4페이지 + 대기열 테이블**(서버·관리자 사이트, SQL은 사용자 실행)
  - [x] 마이그레이션 `TripJapan_Server/supabase/migrations/20261202000000_autopilot.sql` (작업자·작업·로그·대화·시안·관리자상태)
  - [x] API `TripJapan_Server/routes/autopilot.js` (`/autopilot/*`) — 사용자 = 관리자 사이트 토큰, 에이전트 = `x-autopilot-key`
  - [x] 페이지 `/admin-panel/autopilot.html` 4탭(관리자 사이트 오른쪽 위 링크)
  - [x] 로컬 검증: 무인증 401, 사용자가 로그 쓰기 403, runs 200
  - [x] 사용자: SQL 실행, Render 환경변수 `AUTOPILOT_KEY` (2026-12-02)
  - [ ] 사용자가 대시보드 열어 보기 → 완료
- [ ] **3. 관리자 루프** — 클라우드 세션 + 예약 작업(한도 확인 → 대기열 이어서)
  - [x] 깨어날 때 순서(아래 "관리자 루프")
  - [x] 사용자: GitHub 연결, 클라우드 환경 "Default" 환경변수 `AUTOPILOT_KEY`·네트워크 허용
  - [x] 예약 작업 「타비 오토파일럿 관리자」 매시 34분, Opus 5.5 (https://claude.ai/code/routines/trig_013DW5C56m5BpRBdtBZavTUq)
  - [x] 첫 수동 실행: 상태 신호·inbox 확인, 대기열 1번(리듬 토큰·Section) 작업 → autopilot/rhythm-section push·CI 시작
  - [ ] 작업자 API 키 칸 SQL(20261202010000) 실행 후 대시보드·관리자 overview 정상 확인 → 완료
  - 한도(5시간)에 걸린 시각에 깨면 그 회차는 실패하고 다음 정시에 다시 → 따로 재개 장치 필요 없음(최소 간격 1시간)
- [ ] **4. 작업자 풀 연결**(무료 한도 도구부터)

## 관리자 에이전트가 쓰는 API(3단계에서 사용)

헤더 `x-autopilot-key`. 깨어나면 `GET /autopilot/inbox`(안 읽은 메시지·선택·승인) → `PUT /state`(working, heartbeat) →
작업마다 `PATCH /tasks/:id`·`POST /logs` → 질문은 `POST /messages`(options로 선택지) → 쉴 때 `PUT /state`(idle/limited, next_resume_at).
자세한 칸은 routes/autopilot.js.

## 관리자 루프(3단계 — 예약 작업이 깨울 때마다 이 순서)

1. CLAUDE.md와 이 파일을 읽는다. `PUT /state` → working, heartbeat_at = 지금.
2. `GET /inbox` → 사용자 메시지는 작업으로 쪼개 `POST /tasks`, 처리한 메시지는 `PATCH /messages/:id {handled:true}`. 선택·승인 결과를 반영.
3. 대기열에서 todo 하나 → doing. 브랜치 `autopilot/<작업>`에서 고치고 push → GitHub Actions 에뮬레이터 실행 → 스크린샷 확인.
4. **코드 변경은 전부 사용자 결재 후**(2026-12-02 사용자 지시). 코드는 `autopilot/<작업>` 브랜치에 올리고 CI까지만 — master merge는 하지 않는다.
   작업은 needs_approval=true, status=review로 두고, 승인(approval=approved)된 것만 다음 회차에 merge.
   서버 dashboard-fixes-21(#184) 배포 뒤엔 에이전트 키로 needs_approval=false를 보낼 수 없음(결재 칸에서 빼기 막기) — 끝난 작업은 status=done만.
   **결재는 대시보드 작업·변경 로그 탭에서만**(2026-12-02 사용자 지시 #15): 대화 탭은 대화만 — 지시 듣고 질문에 답하고, "결재 n건 기다려요" 정도만 알림(options 선택지 안 씀).
   결재 카드는 쉬운 설명(`explain`: 무엇이 달라지나) + 전후 이미지(`images` 또는 에뮬레이터 실행 비교). 같은 주제는 `grp`(묶음 이름)·`grp_note`(묶음 설명 한 번)로 묶고 승인·반려는 작업마다.
   **의견이 필요한 건 결재와 분리**(2026-12-03 사용자 #75·#79): 시안 고르기·의견은 `kind=user_choice`(detail JSON: question·options[key,label,desc,images,branch]·text·step, 단계는 같은 grp). 사용자가 '최종 선택'하면 메시지 "[최종 선택] …"로 옴. 대시보드 칸(서버 autopilot/user-choice)이 배포되기 전엔 user_todo에 "[고르기 — '#번호 선택: 가']" 형식으로. 결재 메시지에 '반려'와 '승인'이 섞이면 해석하지 말고 고르기로 다시 묻는다.
   **SQL 할 일엔 SQL 전문을 explain에 그대로**(사용자 #73) — 파일 경로만 주지 않는다.
   **결재 이미지는 바뀐 화면만 골라서**(사용자 #82): 실행 스크린샷 전부를 맡기지 말고, 변경이 보이는 화면 1~3장만 `images`(before/after 버킷 경로 — `/runs/:id`의 path)로 붙인다. 전부 보기는 카드 아래 접힌 칸.
   사용자가 해야 할 일(SQL 실행·비밀값·실기기 확인)은 `kind=user_todo` 작업으로 — `explain`에 왜·어디서·어떻게·끝나면 무엇이 되는지. (칸은 서버 마이그레이션 20261202020000 이후)
   서버·대시보드처럼 에뮬레이터가 없는 변경은 Playwright로 그린 전후 그림을 `POST /autopilot/shots`(PNG)로 올리고 받은 경로를 `images`에.
   **지금 하는 일 한 줄**(사용자 #18): 일을 바꿀 때마다 `PUT /state {activity: "무엇을 하는 중", activity_at: 지금}` — 대시보드 위 '지금: …' 줄(10초마다 읽음). 칸은 SQL 실행 후에만 보낼 것(전엔 500).
   전후 비교의 "전"은 `autopilot/baseline`(= master를 그대로 올린 브랜치) 실행 — master push는 빌드까지만(Gradle·npm 캐시 채우기, 에뮬레이터·스크린샷 없음 — ci-gradle-retry 브랜치 이후). master가 바뀌면 baseline도 다시 push.
   **빠른 반복 도구(사용자 #239, 2026-12-23 시험 후 도입 — 반복은 웹·테스트로, 결재 카드엔 에뮬레이터 사진 한 번)**:
   ① 웹 모드 — `node scripts/web-peek.js [--build] [--login] [--text] [--shot] [/경로] [눌러볼 글자 ...]`: expo export -p web(6~7초, 캐시 없으면 24초) → Playwright로 접근성 트리를 글로 출력하고 글자로 눌러 이동(2~3초). `--login`은 가짜 저장 세션(localStorage)으로 탭 화면부터(인증 API는 401). 지도는 metro.config.js가 웹일 때만 stubs/web/react-native-maps.tsx(회색 상자)로 바꿈. .env 없으면 가짜 Supabase 값으로 빌드. 지도·그림자·글꼴은 안드로이드와 다름.
   ② 컴포넌트 테스트 — `npm run test:ci`(jest-expo + @testing-library/react-native, `__tests__/**/*.test.tsx`, 2~6초): view는 props로 로딩·빈·오류·다시 시도, container는 fetch 목으로 401·500. 화면 하나에 목 5~6개(safe-area·AsyncStorage·config/env·supabaseClient·useNavigation·vector-icons) — 늘리면 jest setupFiles로 모을 것. 예: __tests__/screens/ProfileScreen.test.tsx. unit.yml이 screens/components/contexts/hooks 변경에도 돔.
   **자동 판정(Job summary, 보고만·CI 실패 안 시킴)**: ③ 구조 판정 — 흐름마다 `maestro hierarchy`를 저장(scripts/ci-run-flows.sh)해 scripts/ci-hierarchy-check.js가 기대 글자·일본어(가나)·누름 영역 겹침·화면 밖을 표로. ④ 사진 비교 — baseline 실행이 비공개 Supabase `autopilot/baseline/`에 사진을 덮어 올리고, 다른 브랜치는 같은 이름끼리 scripts/ci-screenshot-diff.js(pixelmatch)로 바뀐 비율을 요약, 차이 이미지는 `runs/<실행번호>/diff/diff_*.png`(바뀐 곳 빨강). 흐름 끝 화면이 바뀌면 ci-hierarchy-check.js의 EXPECTED도 고칠 것.
   **결재 요청은 스크린샷과 함께**(2026-12-02 사용자 지시, 이후 모든 작업): 코드를 고쳐 브랜치에 push → CI 스크린샷이 나오면 전(master 실행)·후(브랜치 실행) 비교를
   `POST /assets`(시안·스크린샷 탭)로 올리고 그 메시지에 승인/반려를 건다. CI가 아직이면 그 회차엔 결재 요청을 미루고 다음 회차에. 반려 = 원상회복(브랜치 삭제, 이미 합쳤으면 revert).
   결재 없이 해도 되는 것: 디자인 아이디어·UX/UI 개선 제안, 코드 리뷰·최적화 제안(문서·대화로), 조사.
   **합치기 전 쌓인 브랜치 확인**(2026-12-03 18회차 — #122를 합치다 그 아래 #52가 승인 없이 같이 배포됨): `git log --oneline <기본>..<브랜치>`에 다른 결재 대기 작업 커밋이 섞였으면, 그 작업도 승인됐을 때만 합친다. 안 됐으면 사용자에게 묻고 보류. 쌓인 표는 docs/research/code-review.md 18회차.
5. 끝나면 `PATCH /tasks/:id`(result = 원인 → 변경 → 검증, commit_sha), `POST /logs`, docs/HISTORY.md 한 줄.
6. 한도가 가까우면 하던 일을 커밋하고 `PUT /state` → limited, next_resume_at. 일이 없으면 idle.

클라우드 세션의 한계(2026-12-02 4회차 확인): Supabase에 직접 못 붙음(프록시 차단 — 스크린샷 서명 주소도 못 열어서 그림은 대시보드에서만 보임), DB 키 없음(→ 장소 이름 재번역은 서버 `/autopilot/place-names` 경유, 결재 #26), 브랜치 삭제는 권한 거부(반려 브랜치는 남겨 두고 작업을 done 처리). 서브에이전트로 코드 리뷰를 돌릴 땐 작업 폴더 브랜치를 바꾸지 말고 git worktree로 따로 작업.
2026-12-23 23:34 회차 확인: commons.wikimedia.org·query.wikidata.org·namu.wiki·google은 프록시 403(WebSearch는 됨, arxiv·medium 본문 WebFetch도 막힘) — 사진 후보·위키데이터 일은 사용자 허용(할 일 #336) 전엔 못 함. 서버 main push는 자동 모드가 막을 수 있음 → 그땐 결재 카드로.
23회차 확인: npm 저장소는 열려 있어서 `npm ci --ignore-scripts`(앱 12초·서버 3초)로 node_modules를 깔고 tsc·jest·서버 테스트(node --test)를 직접 돌릴 수 있음
(가짜 환경값으로 서버도 켜서 경로 확인 가능). `npx -y`로 새 도구를 받아 실행하는 건 권한에서 막힘. 서버 main 직접 push도 막혀서 장소 이름 사전도 브랜치 + 결재로.

지키는 것: 앱 저장소는 공개 — 비밀값·스크린샷·실사용자 정보를 커밋·로그·메시지에 넣지 않는다. 서버 main push = 배포라 서버 변경은 승인 받고. 앱 빌드·스토어 배포는 하지 않는다. 실기기 확인이 필요한 건 "실기기 확인 대기"로 남긴다.

## 대기열이 비었을 때 가져올 일(사용자가 잠시 멈춰 둔 것, 위에서부터)
**2026-12-21 사용자 #223: "버그는 이제 그만 찾아, 디자인 깎는 거 집중해".** 버그 찾기(하위 에이전트로 화면별 버그 찾기, 30차까지)는 하지 않는다. 대기열이 비면 design-loop CI 스크린샷을 와이어프레임(메모로 고치는 와이어프레임 https://claude.ai/artifact/CaafmTLJWPukmunf5ymRxs)과 화면별로 비교해 다른 곳을 고치는 일만 한다. 사용자가 직접 말한 버그만 고친다. **2026-12-23 #245·#246**: design-loop는 master에 합쳐짐(5e2fc5d) → 앞으로 새 작업은 master 기준 새 `autopilot/` 브랜치(design-loop에 쌓지 않음). 코드 훑기식 버그 찾기는 계속 끔 — 사용자가 폰에서 찾아 전달한 문제만 고친다. 클라우드 master push는 12-23에 성공함(막히면 승인된 것만 모은 브랜치 이름을 알림).

**2026-12-17 사용자 #150·#155(12-23 master 합침으로 'master 안 바꿈'은 끝, 디자인 깎기 루프 방식은 유지):** ① 디자인을 스스로·사용자 피드백대로 와이어프레임·아티팩트로 다듬고(시안·스크린샷 탭 `POST /assets`) ② 디자인 브랜치(autopilot/design-loop, 시안 B autopilot/ia-b-sync에서 시작)에서 코딩 → 에뮬레이터 CI 스크린샷 → 와이어프레임과 최대한 같게, 다르면 이유 분석 후 다시 고침 — 이걸 반복. 기준 문서 docs/research/ux-diagnosis.md(F·G·H절), 와이어프레임 v1 https://claude.ai/artifact/CuMNnzq9PtXHhXh68wWWxH. **메모로 고치는 와이어프레임**(사용자 #163, 35회차): https://claude.ai/artifact/CaafmTLJWPukmunf5ymRxs — 사용자가 화면 아래 메모를 남기면 페이지가 직접 Claude에게 물어 고치고 새 판으로 저장(채팅·결재 없음). 관리자는 회차 시작 때 이 아티팩트를 read해서 맨 아래 「메모 기록」(state.memos 중 applied 칸 없는 것)과 바뀐 화면을 design-loop 코드에 옮기고, 옮긴 메모엔 applied(커밋)를 적어 다시 게시한다. 아래 목록의 다른 코드 작업은 보류.

1. 리듬: 구역 간격 토큰(8/32/56)과 Section 컴포넌트 — 시스템 먼저(docs/DESIGN.md), 화면 적용은 하나씩
2. 리듬: 옛 헤더 화면 16개를 새 헤더로(목록은 docs/HISTORY.md 2026-11-26 리듬 점검) — 한 회차에 2~3개
3. 장소 상세에 "일정에 넣기" — 기획이 걸려 있어 시안·질문 먼저(needs_approval)
4. 화면마다 주인공 구역(홈·검색) — 디자인 방향이라 캔버스 시안 후 질문
5. 마디아 영상 4차 묶음 이후(docs/research/madia-videos.md) — 영상 처리 도구가 클라우드에 없으면 건너뜀
6. 코드 리뷰·최적화 제안(결재 전 코드 변경 없이 docs/research/code-review.md에 적고 메시지로 보고): 화면 하나씩 — 중복 로직, 불필요한 재렌더, 큰 목록 FlatList 여부, 안 쓰는 import·파일, 인증 헤더 빠진 fetch

## 사용자가 이미 승인한 일(결재 없이 진행, 2026-12-02)

- **2026-12-23 루프 변경(사용자 #247) — '번역'이 아니라 '한국 사람이 실제로 부르는 이름'으로 고치기.** 우선순위는 #226 출시 준비 다음, 사용자 요청·결재 대기보다 뒤.
  기준: ① 한국에 알려진 곳은 한국 여행자가 실제로 쓰는 표기(블로그·카페·나무위키·여행사·유튜브 제목에서 가장 흔한 것: 伏見稲荷大社→후시미 이나리 신사, 清水寺→기요미즈데라, 道頓堀→도톤보리, 一蘭→이치란)
  ② 한국에 들어온 체인·브랜드는 한국 표기(スターバックス→스타벅스, ドン・キホーテ→돈키호테, ユニクロ→유니클로) ③ 덜 알려진 가게는 읽기(ラーメン=라멘, 珈琲=커피, うどん=우동) + 필요하면 뒤에 종류 한 단어, 뜻 풀이 번역 금지
  ④ 근거가 없거나 애매하면 바꾸지 말고 목록에만 ⑤ 순서: 큰 도시(도쿄·오사카·교토·후쿠오카 등) 관광 → 맛집·카페 → 쇼핑, 미용실·병원 같은 잡음은 뒤로
  ⑥ 되돌리기: 바꾸기 전 name_ko를 기록(파일/사전)으로 남기고 회차당 2,000개 이하 ⑦ 웹 검색이 클라우드에서 안 되면 curl로 공개 페이지, 그것도 막히면 사용자에게 알림. 방식이 정해지면 예시 20개를 메시지로 먼저 보여 준다.
- **장소 한국어 이름 재번역(옛 방식, 위 기준으로 대체)**: 서버 `data/placeNamesKo.json` 사전(체인점 340개)은 적용 끝. 남은 이름(엉터리 번역·빈 문자열 약 11만 행)을
  많이 나오는 순서로 500개씩 직접 한국어로 옮겨 사전에 추가하고 `places.name_ko`에 반영(서버 저장소 data만 바뀌므로 main push 가능). 바꾸기 전 값은 로그에 개수만.
  25회차(2026-12-04): 한글 없는·빈 이름(`GET /place-names` 기본 only_bad) 목록 끝 — 사전 14,457개, 남은 21개는 깨진 글자(?)·영문 체인명이라 그대로. 다음은 한글이지만 엉터리인 번역(서버 data/placeNameKoGarbage.json 기준) 찾기.
  26회차: `GET /place-names?only_bad=0&limit=1000&skip=N`(1000개씩, 7만 4천 묶음 약 75번, 몇 초)로 전부 받아 name_ko가 문구 목록에 있거나 같은 한국어 이름이 서로 다른 일본어 이름 8곳 넘게 붙은 것을 골라 재번역(서브에이전트 700~750개씩). 문구 목록 72→127. 사전 31,636, 남은 엉터리 약 7,400. ⚠️ 번역 서브에이전트가 글자 변환 스크립트를 만들어 쓰면 가타카나 외래어가 글자대로 나옴(ナチュラル→나추라루, コック→곳쿠) — 프롬프트에 '변환 스크립트 금지, 직접 읽고 쓰기'를 넣고 표본에서 가타카나를 꼭 볼 것. 26회차 한 묶음(2,250개)은 한자 읽기도 틀려(三平すし→미다이라스시) 버리고 '변환 스크립트 금지' 프롬프트로 손 번역해 반영(750개 약 2~3분). 다음 회차는 목록을 GET으로 다시 뽑아 이어서.
  27회차: 남은 문구 목록 엉터리 8,234개 손 번역(700개×12, 병렬 서브에이전트 약 3분) → 사전 39,021, DB 10,897행. 그중 848개는 사전엔 맞는 값이 있는데 DB가 엉터리였음 → **사전에 있는 이름은 사전 값을 그대로 다시 보낸다**(apply 때 D.get 우선). 문구 목록 기준 남은 엉터리 7개(실제 이름).
  다음 유형: 같은 한국어 이름이 서로 다른 일본어 이름 2~8곳에 붙은 것(天満宮→미야기현, レモン→모리셔스, ビストロ…→비스듬한). '틀린 것만 고쳐 쓰기' 프롬프트로 검사(3~8곳 3,922줄 27회차, 2곳 5,166줄은 다음).
  28회차: 2~8곳 묶음 전부(3,631묶음 9,088줄, 12몫 병렬 약 2.5분) → 3,033개 고침(DB 3,797행), 사전 39,021→41,852(서버 autopilot/place-names-run28). 사전엔 맞는데 DB가 엉터리인 것 492개(2,083행)가 또 있었음 → **회차 시작 때 사전↔DB 어긋남부터 다시 보내기**.
  다음 유형(28회차 시작): 일본어 이름엔 로마자가 없는데 한국어에 로마자가 남은 것(稲野整骨院→Inano 클리닉) 10,250개.
- **이미지 출처 모듈 원칙**: 모든 사진은 출처 대장에 기록. 저작권이 확인 안 된 사진은 버킷에 넣지 않고 대장에만(원본 URL 참조).
  저작권자 허락이 기록되면 그때 일괄로 버킷에 옮기는 기능을 둔다. 인스타그램·블로그·타베로그 대량 수집은 하지 않는다.

## 예약 작업 프롬프트(클라우드 세션은 기억이 없으므로 이것만으로 시작)

> 너는 타비(TripJapan) 앱의 오토파일럿 관리자다. 저장소의 CLAUDE.md와 docs/AUTOPILOT.md를 읽고 "관리자 루프"를 한 회차 실행해라.
> API는 https://tavi-server.onrender.com/autopilot, 헤더 x-autopilot-key: $AUTOPILOT_KEY(환경변수). 서버가 잠들어 있으면 첫 요청이 30~60초 걸린다.
> 답변·로그·메시지는 한국어 해요체. 비밀값은 어디에도 출력하지 않는다. 끝날 때 반드시 PUT /state로 상태를 남긴다.

위는 요지. 실제 전문은 예약 작업(trig_013DW5C56m5BpRBdtBZavTUq, 매시 34분, RemoteTrigger get으로 확인)에 있다.
2026-12-04 고침(0번 우선순위): 사용자가 "메시지가 오래 대기", "사소한 버그를 11분", "하위 에이전트를 안 씀"이라고 지적했고,
실제로는 하위 에이전트 14개로 장소 이름을 번역하다 **5시간 사용량 한도**를 써 버려 08:54~13:30 UTC 동안 매 회차가 4초 만에 끝났음
(사용자 본인 세션과 같은 한도를 나눠 씀). → 사용자 메시지 최우선(시작 직후·5분마다 inbox), 긴 일은 하위 에이전트에 맡기고 관리자는 응대,
사소한 버그는 5분 안에 결재 요청까지, 하위 에이전트 동시 최대 3개, 대량 번역은 회차당 2,000개 이하, 한도에 걸리면 바로 state=limited.
2026-12-18 고침(5-1번, 사용자 지시): 사용자가 승인한 서버 브랜치는 관리자가 직접 main에 합쳐 push(=배포) — 빨리 감기·서버 테스트 통과·배포 뒤 응답 확인. 사용자에게 git 명령을 부탁하지 않는다. 클라우드 권한에서 push가 막히면 브랜치 이름만 알리고, 사용자는 PC의 Claude에게 맡긴다.

## 사용자 준비물(1단계)

| 어디 | 이름 | 값 |
|---|---|---|
| Render 환경변수(서버) | `TEST_LOGIN_SECRET` | 긴 무작위 문자열(아래 GitHub 값과 같게) |
| GitHub Secrets(앱 저장소) | `TEST_LOGIN_SECRET` | 위와 같은 값 |
| GitHub Secrets | `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`, `MAPS_PLATFORM_API_KEY` | 앱 `.env`와 같은 값 |
| GitHub Secrets | `SUPABASE_SERVICE_ROLE_KEY` | 서버 `.env` 값(스크린샷 업로드용, 비공개 버킷) |
| Supabase | Storage 버킷 `autopilot` | 비공개(Public 끔) |
