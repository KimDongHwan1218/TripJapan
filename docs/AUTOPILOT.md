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

- [ ] **1. 에뮬레이터 시험(GitHub Actions)** — 가장 불확실한 부분부터
  - [x] 계획 문서(이 파일)
  - [x] 서버 `POST /auth/test-login` (TEST_LOGIN_SECRET 없으면 404, 테스트 계정 자동 생성)
  - [x] 앱: CI 빌드에만 들어가는 테스트 로그인(EXPO_PUBLIC_TEST_LOGIN_SECRET 있을 때)
  - [x] `.github/workflows/emulator.yml` + `maestro/flows/ci_smoke.yaml`
  - [x] 사용자 준비: Render 환경변수, GitHub Secrets, Supabase 버킷 `autopilot` (2026-12-02 완료, push는 Claude가 하기로)
  - [x] 서버 배포 확인: test-login 틀린 값 → 401
  - [ ] 첫 실행 → 홈 스크린샷이 Supabase에 올라오면 완료
- [ ] **2. 대시보드 4페이지 + 대기열 테이블**(서버·관리자 사이트, SQL은 사용자 실행)
  - [x] 마이그레이션 `TripJapan_Server/supabase/migrations/20261202000000_autopilot.sql` (작업자·작업·로그·대화·시안·관리자상태)
  - [x] API `TripJapan_Server/routes/autopilot.js` (`/autopilot/*`) — 사용자 = 관리자 사이트 토큰, 에이전트 = `x-autopilot-key`
  - [x] 페이지 `/admin-panel/autopilot.html` 4탭(관리자 사이트 오른쪽 위 링크)
  - [x] 로컬 검증: 무인증 401, 사용자가 로그 쓰기 403, runs 200
  - [ ] 사용자: SQL 실행, Render 환경변수 `AUTOPILOT_KEY`(긴 무작위 문자열)
  - [ ] 배포 후 대시보드 열어 보기 → 완료
- [ ] **3. 관리자 루프** — 클라우드 세션 + 예약 작업(한도 확인 → 대기열 이어서)
- [ ] **4. 작업자 풀 연결**(무료 한도 도구부터)

## 관리자 에이전트가 쓰는 API(3단계에서 사용)

헤더 `x-autopilot-key`. 깨어나면 `GET /autopilot/inbox`(안 읽은 메시지·선택·승인) → `PUT /state`(working, heartbeat) →
작업마다 `PATCH /tasks/:id`·`POST /logs` → 질문은 `POST /messages`(options로 선택지) → 쉴 때 `PUT /state`(idle/limited, next_resume_at).
자세한 칸은 routes/autopilot.js.

## 사용자 준비물(1단계)

| 어디 | 이름 | 값 |
|---|---|---|
| Render 환경변수(서버) | `TEST_LOGIN_SECRET` | 긴 무작위 문자열(아래 GitHub 값과 같게) |
| GitHub Secrets(앱 저장소) | `TEST_LOGIN_SECRET` | 위와 같은 값 |
| GitHub Secrets | `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`, `MAPS_PLATFORM_API_KEY` | 앱 `.env`와 같은 값 |
| GitHub Secrets | `SUPABASE_SERVICE_ROLE_KEY` | 서버 `.env` 값(스크린샷 업로드용, 비공개 버킷) |
| Supabase | Storage 버킷 `autopilot` | 비공개(Public 끔) |
