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
   **결재는 대시보드 작업·변경 로그 탭에서만**(2026-12-02 사용자 지시 #15): 대화 탭은 대화만 — 지시 듣고 질문에 답하고, "결재 n건 기다려요" 정도만 알림(options 선택지 안 씀).
   결재 카드는 쉬운 설명(`explain`: 무엇이 달라지나) + 전후 이미지(`images` 또는 에뮬레이터 실행 비교). 같은 주제는 `grp`(묶음 이름)·`grp_note`(묶음 설명 한 번)로 묶고 승인·반려는 작업마다.
   사용자가 해야 할 일(SQL 실행·비밀값·실기기 확인)은 `kind=user_todo` 작업으로 — `explain`에 왜·어디서·어떻게·끝나면 무엇이 되는지. (칸은 서버 마이그레이션 20261202020000 이후)
   서버·대시보드처럼 에뮬레이터가 없는 변경은 Playwright로 그린 전후 그림을 `POST /autopilot/shots`(PNG)로 올리고 받은 경로를 `images`에.
   **지금 하는 일 한 줄**(사용자 #18): 일을 바꿀 때마다 `PUT /state {activity: "무엇을 하는 중", activity_at: 지금}` — 대시보드 위 '지금: …' 줄(10초마다 읽음). 칸은 SQL 실행 후에만 보낼 것(전엔 500).
   전후 비교의 "전"은 `autopilot/baseline`(= master를 그대로 올린 브랜치) 실행 — master push엔 에뮬레이터가 안 돈다. master가 바뀌면 baseline도 다시 push.
   **결재 요청은 스크린샷과 함께**(2026-12-02 사용자 지시, 이후 모든 작업): 코드를 고쳐 브랜치에 push → CI 스크린샷이 나오면 전(master 실행)·후(브랜치 실행) 비교를
   `POST /assets`(시안·스크린샷 탭)로 올리고 그 메시지에 승인/반려를 건다. CI가 아직이면 그 회차엔 결재 요청을 미루고 다음 회차에. 반려 = 원상회복(브랜치 삭제, 이미 합쳤으면 revert).
   결재 없이 해도 되는 것: 디자인 아이디어·UX/UI 개선 제안, 코드 리뷰·최적화 제안(문서·대화로), 조사.
5. 끝나면 `PATCH /tasks/:id`(result = 원인 → 변경 → 검증, commit_sha), `POST /logs`, docs/HISTORY.md 한 줄.
6. 한도가 가까우면 하던 일을 커밋하고 `PUT /state` → limited, next_resume_at. 일이 없으면 idle.

클라우드 세션의 한계(2026-12-02 4·5회차 확인): master 직접 push는 거부됨(기록 문서도 autopilot/ 브랜치로 올리고 결재 때 같이 합침), Supabase에 직접 못 붙음(프록시 차단 — 스크린샷 서명 주소도 못 열어서 그림은 대시보드에서만 보임), DB 키 없음(→ 장소 이름 재번역은 서버 `/autopilot/place-names` 경유, 결재 #26), 브랜치 삭제는 권한 거부(반려 브랜치는 남겨 두고 작업을 done 처리). 서브에이전트로 코드 리뷰를 돌릴 땐 작업 폴더 브랜치를 바꾸지 말고 git worktree로 따로 작업. 6회차: 한 회차에 브랜치를 여러 개 push하면 뒤쪽 push에 에뮬레이터가 안 뜨는 일이 있음 → `POST actions/workflows/emulator.yml/dispatches {ref}`로 직접 실행(됨). 대기열에 1시간 넘게 멈춘 실행은 취소 API가 거부돼서 같은 브랜치에 다시 push(concurrency가 옛 실행을 취소).
7회차: 기록은 회차마다 `autopilot/runN-records`(앞 회차 기록 브랜치 위에 쌓음 — 마지막 것 하나만 합치면 됨).
에뮬레이터 설정 바꿔 찍기(#71·#76이 합쳐진 뒤부터): 브랜치 이름에 `font-scale`이 있으면 글자 1.6배, `dark-mode`가 있으면 다크 모드.
전후 비교의 "전"은 master + 그 CI 줄만 넣은 `autopilot/<이름>-before` 브랜치를 같이 push.
줄바꿈 주의: `app.config.js` 등 일부 파일은 CRLF — 파이썬 text 모드로 고치면 LF로 바뀌어 파일 전체가 바뀐 diff·충돌이 됨(7회차 발생) → `open(p, newline="")` 또는 고친 뒤 CRLF로 되돌리고 `git diff --numstat`로 확인.
Maestro 흐름 쓰는 법(8회차): 탭 첫 화면에서 `back`을 누르면 앱이 닫힘 — 앱이 `navigate`로 스택 첫 화면에 돌아가는 곳(여행 만들기 등)이 있으니 back 대신 같은 탭을 두 번 눌러 첫 화면으로. 스크롤 아래 버튼은 `scrollUntilVisible`. 테스트 계정 상태(여행 등)는 흐름 시작 때 정리. 실패 원인은 공개 Actions 로그(`gh api .../actions/jobs/<id>/logs`)의 Maestro 줄로 찾음. 9회차: 달력 날짜를 숫자("29")로 누르지 말 것 — 첫 줄에 지난달 날짜도 보여서 엉뚱한(선택 불가) 칸을 누름. 접근성 이름("오늘 …")으로. ci_trip이 실패하면 워크플로가 멈춘 화면의 글자·id를 로그에 찍음(관리자는 스크린샷을 못 봐서).
같은 테스트 계정을 쓰는 실행이 겹치면 ci_trip끼리 방해함 → 문서만 바꾼 push는 에뮬레이터 안 돌림(#25에 paths-ignore), 같은 흐름을 담은 브랜치 둘을 동시에 push하면 하나는 취소(`POST actions/runs/<id>/cancel`, 진행 중인 건 됨).
합치기 전 충돌 점검: 임시 worktree에서 결재 대기 브랜치를 번호 순으로 `git merge` → 충돌 목록·tsc(7회차 로그 "충돌 지도").

지키는 것: 앱 저장소는 공개 — 비밀값·스크린샷·실사용자 정보를 커밋·로그·메시지에 넣지 않는다. 서버 main push = 배포라 서버 변경은 승인 받고. 앱 빌드·스토어 배포는 하지 않는다. 실기기 확인이 필요한 건 "실기기 확인 대기"로 남긴다.

## 대기열이 비었을 때 가져올 일(사용자가 잠시 멈춰 둔 것, 위에서부터)

1. ~~리듬: 구역 간격 토큰과 Section~~ — master 합침. 홈 적용은 결재 대기(#2)
2. ~~리듬: 옛 헤더 16화면~~ — 4묶음 브랜치로 전부 끝(#4·#6·#32·#39 결재 대기, 쌓인 순서대로 합칠 것). 남은 옛 헤더 0
3. 장소 상세에 "일정에 넣기" — 기획이 걸려 있어 시안·질문 먼저(needs_approval)
4. 화면마다 주인공 구역(홈·검색) — 시안 https://claude.ai/artifact/TqyGzFcRuj34HfrssfJC57 올림(#46), 사용자 선택 대기
5. 마디아 영상 4차 묶음 이후(docs/research/madia-videos.md) — 영상 처리 도구가 클라우드에 없으면 건너뜀
6. 코드 리뷰·최적화 제안 — 2026-12-02 5회차까지 모든 탭·공통 모듈 1바퀴 끝(남은 제안은 code-review.md). 다음은 고친 뒤 다시 보기(결재 전 코드 변경 없이 docs/research/code-review.md에 적고 메시지로 보고): 화면 하나씩 — 중복 로직, 불필요한 재렌더, 큰 목록 FlatList 여부, 안 쓰는 import·파일, 인증 헤더 빠진 fetch
7. 단위 테스트 늘리기(2026-12-03 시작) — 앱 `__tests__/`(jest, `npm run test:ci`, push하면 unit 워크플로 1분), 서버 `test/`(node:test, `npm test`, DB 없이). 순수 계산부터, 테스트로 찾은 버그는 같은 브랜치에서 고쳐 결재
8. 보안 점검(2026-12-03 시작) — 주 1회 `npm audit --omit=dev`(앱·서버, 호환 범위만 고치고 메이저는 따로 결재), 공개 저장소 모든 브랜치에 키 모양 문자열(값은 출력하지 않고 파일 이름만)

## 사용자가 이미 승인한 일(결재 없이 진행, 2026-12-02)

- **장소 한국어 이름 재번역**: 서버 `data/placeNamesKo.json` 사전(체인점 340개)은 적용 끝. 남은 이름(엉터리 번역·빈 문자열 약 11만 행)을
  많이 나오는 순서로 500개씩 직접 한국어로 옮겨 사전에 추가하고 `places.name_ko`에 반영(서버 저장소 data만 바뀌므로 main push 가능). 바꾸기 전 값은 로그에 개수만.
- **이미지 출처 모듈 원칙**: 모든 사진은 출처 대장에 기록. 저작권이 확인 안 된 사진은 버킷에 넣지 않고 대장에만(원본 URL 참조).
  저작권자 허락이 기록되면 그때 일괄로 버킷에 옮기는 기능을 둔다. 인스타그램·블로그·타베로그 대량 수집은 하지 않는다.

## 예약 작업 프롬프트(클라우드 세션은 기억이 없으므로 이것만으로 시작)

> 너는 타비(TripJapan) 앱의 오토파일럿 관리자다. 저장소의 CLAUDE.md와 docs/AUTOPILOT.md를 읽고 "관리자 루프"를 한 회차 실행해라.
> API는 https://tavi-server.onrender.com/autopilot, 헤더 x-autopilot-key: $AUTOPILOT_KEY(환경변수). 서버가 잠들어 있으면 첫 요청이 30~60초 걸린다.
> 답변·로그·메시지는 한국어 해요체. 비밀값은 어디에도 출력하지 않는다. 끝날 때 반드시 PUT /state로 상태를 남긴다.

## 사용자 준비물(1단계)

| 어디 | 이름 | 값 |
|---|---|---|
| Render 환경변수(서버) | `TEST_LOGIN_SECRET` | 긴 무작위 문자열(아래 GitHub 값과 같게) |
| GitHub Secrets(앱 저장소) | `TEST_LOGIN_SECRET` | 위와 같은 값 |
| GitHub Secrets | `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`, `MAPS_PLATFORM_API_KEY` | 앱 `.env`와 같은 값 |
| GitHub Secrets | `SUPABASE_SERVICE_ROLE_KEY` | 서버 `.env` 값(스크린샷 업로드용, 비공개 버킷) |
| Supabase | Storage 버킷 `autopilot` | 비공개(Public 끔) |
