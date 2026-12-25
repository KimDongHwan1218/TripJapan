# CLAUDE.md — Tabi(TripJapan)

> **이 파일이 Claude의 장기 기억의 입구다.** 채팅 기록은 언제든 사라질 수 있다(2026-09 PC 포맷으로 실제로 전부 날아감).
> 매 세션 읽히므로 **항상 필요한 것만** 둔다. 나머지는 아래 표의 문서로 보내고, 작업에 해당하는 문서만 읽는다.
> `.claude/`는 gitignore라 여기 두면 날아간다 — 기록은 이 파일과 docs에.

## 문서 지도

| 이 작업을 할 때 | 읽을 문서 | 비고 |
|---|---|---|
| 화면·디자인 | [docs/DESIGN.md](docs/DESIGN.md) | 기본 디자인, 색 규칙, 일본어 금지 |
| DB, CSV 추가, 이미지, 관리자 사이트 | [../TripJapan_Server/docs/DB.md](../TripJapan_Server/docs/DB.md) | 스키마 표는 같은 폴더 DB.schema.md(자동 생성) |
| 빌드, 환경변수, 비밀키, 외부 API | [docs/OPS.md](docs/OPS.md) | |
| 폰 연결·조작 | [docs/DEVICE.md](docs/DEVICE.md) | |
| 유저플로우, 화면 간 이동, 알려진 버그 | [docs/USERFLOW.md](docs/USERFLOW.md) | 탐색할 때 갱신 |
| 디자인 기준 참고(마디아 철학·규격) | [docs/research/madia.md](docs/research/madia.md) | 글자·색 기준은 적용(DESIGN.md) |
| 이끌림·커뮤니티 방향(MZ, 유사 SNS) | [docs/research/attraction.md](docs/research/attraction.md) | 두 겹 시스템 적용(DESIGN.md) |
| 홈·타비톡 vs SNS·커뮤니티 비교 | [docs/research/community-designs.md](docs/research/community-designs.md) | 이미지 탭·글 목록 계층, 결정 대기 |
| 오토파일럿(노트북 없이 관리자 에이전트·작업자 풀·에뮬레이터 CI) | [docs/AUTOPILOT.md](docs/AUTOPILOT.md) | 계획 + 진행 체크리스트 |
| 핵심 작업: 상용 앱 수준 디자인 시스템 v2(점검·선택지) / 다크 모드(A 먹색 팔레트·단계·시작 시점) | [design-system-v2.md](docs/research/design-system-v2.md) / [dark-mode.md](docs/research/dark-mode.md) | 2026-12-03 사용자 지시, 작업 중 / #158 A 선택, 12-24 준비 점검 |
| 국내 앱다움(토스·배민·여기어때 등과 배지·숫자 표기·카드 밀도·간격 차이 표) | [docs/research/korean-app-feel.md](docs/research/korean-app-feel.md) | 사용자 #284, 2026-12-24 조사, 결정 대기 |
| 화면별 정보 구조(IA) 점검·세 방향 시안 | [docs/research/ia-audit.md](docs/research/ia-audit.md) | 사용자 #50, 브랜치 ia-a/b/c. 화면마다 고를 선택지·의심 목록은 [ia-pages.md](docs/research/ia-pages.md)(#53~55) |
| UX 전체 진단(사용자 #130~133) | [docs/research/ux-diagnosis.md](docs/research/ux-diagnosis.md) | 코드 수정 전 보고서 |
| 사용자 사진 공개 주소 → 비공개 버킷 이전·EXIF | [docs/research/photo-access.md](docs/research/photo-access.md) | 2026-12-21 계획, 결정 대기 |
| 코드 리뷰·최적화 제안(결재 대기 목록) / 결재 대기 묶음 승인 안내 | [code-review.md](docs/research/code-review.md) / [approval-bundles.md](docs/research/approval-bundles.md) | 오토파일럿이 화면별로 적음 / 2026-12-25 오토파일럿 |
| 장소 목록 순서(추천·정렬 알고리즘: 베이즈 별점·체인 중복·여행 맥락) | [docs/research/ranking.md](docs/research/ranking.md) | 2026-12-23 조사, 1단계는 서버 autopilot/ranking-v1 |
| 왜 이렇게 됐는지 찾기 / 이 문제 전에 있었나·고쳤나 | [docs/HISTORY.md](docs/HISTORY.md) / [../TripJapan_Server/docs/BUGS.md](../TripJapan_Server/docs/BUGS.md) | 필요할 때만. 대장은 자동 생성(bugs-ledger.js), 비공개 |
| 점검표(QA 체크리스트: 앱 전체·화면별 로딩·빈 화면·오류·CI 사진) | [docs/CHECKLIST.md](docs/CHECKLIST.md) | 칸 바꿀 땐 근거와 함께, 모르면 ? |
| 외부 데이터 출처·약관: 편의점(3사 신상품·저작권) / 장소 한국어 이름 YouTube 추론(#275) | [konbini-data.md](docs/research/konbini-data.md) / [place-names-youtube.md](docs/research/place-names-youtube.md) | 2026-12-23·24 조사, 결정 대기 |
| 장소 사진(위키미디어 공용 링크 점검·교체·체인/관광지 후보표, 적용 방법) | [docs/research/place-photos.md](docs/research/place-photos.md) | 2026-12-24, 적용은 PC에서 apply-place-photos.mjs |
| 출시 준비: 개인정보처리방침·Play 데이터 보안(권한·데이터 흐름) | [docs/research/data-flow.md](docs/research/data-flow.md) | 2026-12-21 조사, 사용자 확인 항목 있음 |
| 예정 기능 | [IMPROVEMENTS.md](IMPROVEMENTS.md) | |

읽지 않아도 되는 문서: `README.md`(포트폴리오 소개), `ONBOARDING.md`(오래됨, 사람용 인수인계), `docs/SCREENSHOTS.md`(스크린샷 목록).

**관리 규칙**
- 규칙·결정이 생기면 해당 문서에 적고, 작업이 끝나면 HISTORY.md 작업 로그 맨 위에 한 줄 남긴다.
- 틀린 내용은 지우거나 고친다. 같은 내용을 두 문서에 쓰지 않는다 — 한 곳에 쓰고 링크한다.
- 코드나 자동 생성 문서로 알 수 있는 내용은 적지 않는다. 표 대신 생성 스크립트를 둔다.
- 이 파일은 100줄 안쪽으로 유지한다. 새 문서를 만들면 위 표에 넣는다.

## 프로젝트 개요

- **앱**: niru(2026-12-04 타비에서 이름 변경, 구 Tabi / 타비료코) — 일본 여행을 준비하는 한국인용 올인원 여행 앱. 1인 개발(김동환, GitHub `KimDongHwan1218`).
- **프론트**: 이 저장소 `TripJapan` — Expo SDK 54 / React Native 0.81 / React 19 / TypeScript 5.9, New Architecture 켜짐.
- **백엔드**: 옆 폴더 `../TripJapan_Server` (구 이름 Tavi_Server) — Node/Express 5(ESM), Supabase(Postgres) 사용, Render 무료 티어 배포
  (`https://tavi-server.onrender.com`, 슬립 → 콜드스타트 30~60초). 백엔드 변경은 **그 저장소에 별도 커밋**한다.
- **DB/스토리지**: Supabase `wwmdmngncknalzfcpejn`. 마이그레이션은 양쪽 `supabase/migrations/`에 있음(대부분 서버 쪽).
- **Android 패키지/번들 ID**: `com.hwan1218.tripjapan`, EAS projectId `0c7d183b-...`.

### 탭 구성 (MainTabNavigator, 라우트 이름이 한글 — 보이는 이름은 오늘·일정·둘러보기·니루톡·내 정보. 니루톡 탭 보임(2026-12-24 확인). 정답은 코드의 TABS)
| 탭 | 스택 | 주요 내용 |
|---|---|---|
| 홈 | HomeStack | 히어로배너, 내 여행 카드(TomyTrip), 퀵액션(번역/날씨/환율/여행경보/타비톡), 타비PICK, 특가배너, 타비톡 미리보기, 여행지 슬라이드. 하위: 번역(텍스트/이미지/음성), 날씨·환율·여행경보 상세 |
| 일정 | ScheduleStack | 여행 생성(도시+날짜), Day별 일정, 드래그 재정렬, 지도 경로/이동 구간, 지난 여행, 리뷰 작성 |
| 타비톡 | CommunityStack | 커뮤니티(게시판, 인기글, 댓글, 좋아요, 내 글, 여행후기 작성) |
| 검색 | SearchStack | **허브형 IA**: SearchHub(타일) → CategoryScreen(관광/맛집/카페/쇼핑, 지도+시트) / 애니성지 / 편의점(정적 꿀템·이용 팁) / 편의시설(코인락커·충전, 지도+시트) / 즐겨찾기 → DetailScreen |
| 설정 | SettingsStack | 프로필 편집, 공지, 알림설정, 약관, 문의, 비상연락처 |

## 아키텍처·코드 규칙

- **화면 = container + view 분리**: `XxxScreen.tsx`(re-export 1줄) / `.container.tsx`(데이터·네비게이션) / `.view.tsx`(순수 UI, props만). 새 화면도 이 패턴을 따른다. 화면 전용 훅은 `screens/<탭>/hooks/`, 컴포넌트는 `screens/<탭>/components/`.
- **전역 상태 = Context** (`contexts/`): Auth, Trip, Community, Favorites, Toast. App.tsx에서 이 순서로 중첩(UI는 안 써서 2026-12-02 삭제).
- **도메인 로직은 `domain/`** 에 순수 함수로 (tripPhase, schedule, scheduleStatus …). 화면에 로직 중복 금지 — 여러 곳에서 쓰는 건 공통 훅/`constants/`로 끌어올린다.
- **도시 정보는 `constants/cities.ts`의 `CITY_META`가 단일 출처** (TripCity — 개수는 코드, ko/en/ja 라벨, 좌표, 이미지). 다른 곳에 도시 좌표 테이블을 하드코딩하지 말 것(과거 버그 원인).
- **디자인 토큰 `/styles`** (colors/spacing/radius/typography/shadows/layout) 사용, 하드코딩 금지. 브랜드 컬러 Primary Red `#E30003`. 디자인 기준은 Figma.
- **API 호출**: `ENV.API_BASE_URL`(config/env.ts) + fetch/axios 혼용. 인증 필요한 엔드포인트는 `Authorization: Bearer ${accessToken}` 필수(빠뜨려서 401 났던 전례 — PastTripScreen).
  일부는 Supabase 클라이언트 직접 조회(usePlaces의 `youtuber_places`, 이미지 업로드 등).
- **캐싱**: `hooks/useCachedQuery.ts` — key별 메모리 캐시 + 처음 보는 key는 즉시 스켈레톤.
- **인증**: Kakao/Google OAuth를 서버 프록시 방식으로(`/auth/session/init` → 브라우저 → `/auth/session/status` 폴링 → `consume`). accessToken 7일, `/auth/refresh`로 재발급. 시작 시 저장된 토큰으로 바로 진입하고 갱신은 백그라운드.
- 경로 alias: `@/` = 프로젝트 루트.
- 주석은 한국어, "왜 이렇게 했는지(과거 버그)"를 남기는 스타일.

### 데이터 규모/특이사항
- `places` 13만 건+ (OSM 일괄 임포트) → 반드시 페이지네이션(`limit/offset`, PAGE_SIZE 30). `name_ko` 번역 필드 있음.
- 애니 성지순례: `/anime-pilgrimage/titles`, `/titles/:id/spots`. 원본 데이터 `tabi_anime_seichi_master_v1_2480.csv`(2480 스팟).
- 편의시설: places에 source=facility로 들어감, 종류는 서버 `config/facilityKinds.js`가 단일 출처(앱에 하드코딩 금지).
- 유튜버 추천 장소: Supabase `youtuber_places` 테이블(배지 `YOUTUBER_PICK`).
- 리뷰: 장소당 1인 1개, 작성 후 7일 이내만 수정/삭제.

## 작업 방식

### 기본 루프 (2026-10-01 사용자가 직접 정의)
1. 사용자가 준 **거시 목표**에 맞춰 앱 탐색 계획을 세운다.
2. 계획대로 실기기에서 **스크린샷 찍고 화면 조작(탭/스와이프/뒤로)으로 이동**을 반복한다.
3. 스크린샷을 근거로 문제점·수정사항·알아봐야 할 것을 뽑는다.
   **동의가 필요 없는 사소하거나 당연한 것, 지시받은 것은 바로 수정**한다. 기획/디자인 방향이 걸린 큰 변경은 보고 후 결정.
4. 사용자에게 보고하고 진행상황을 해당 문서와 docs/HISTORY.md에 기록한다.
5. 사용자가 다음 거시 목표를 정해준다 → 1로.

- 답변은 한국어로.
- 화면마다 디자인은 하나다. 시안을 코드에 두지 않는다(2026-11-07 전부 삭제, 토스 강하게가 기본). 화면에 일본어가 보이면 원인을 찾아 고친다(DESIGN.md).

### 커밋·브랜치

- **작업 단위마다 브랜치** (`fix/...`, `feat/...`, 디자인은 `search-redesign-minimal` / `-warm`처럼 **A/B 시안 브랜치 병행** 후 하나 채택) → master(또는 KDH)에 merge.
- **커밋 메시지는 한국어**, 접두어 `fix:` / `feat:` / `design:` / `chore:`. 본문에 **원인 → 수정 내용 → 검증 결과**를 구체적으로. 여러 건이면 `- 파일명: 설명` 불릿.
- **실기기 검증**: Galaxy S23을 adb로 연결해 직접 재현·수정 확인 후 커밋 본문에 "실기기에서 확인" 명시. 검증 못 했으면 못 했다고 쓴다.
- 디자인 피드백은 사용자 감각("짜쳐 보인다", "밍밍하다")으로 오므로 실루엣/레이아웃 수준에서 차별화해 반복 개선. 큰 디자인 변경은 아티팩트로 시안 비교 페이지를 만든 적 있음(「검색탭 리디자인 제안」 https://claude.ai/artifact/TVRc4R9cciw1ttzFaBzEYF).

## 현재 상태

- 기본 브랜치 master, 서버 main(push하면 Render 자동 배포). 앱 master는 origin보다 앞서 있음(push 안 함). 앱 빌드는 사용자 지시가 있을 때만. 항공·호텔·투어와 안 쓰는 옛 화면 조각은 2026-12-02 사용자 지시로 삭제(장소 종류 이름은 `constants/placeCategories.ts`, '관광').
- 그대로 두기로 한 것: 장소 데이터 품질, 테스트 데이터·더미(USERFLOW.md ⚠️), 장소 사진(사용자가 구하는 중).
- 미해결: 이미지 원본 크기 업로드, Maps 콘솔 설정(OPS.md).

## 주의

- ⚠️ Claude 주의: 이 PC에서 `.env`가 추적되던 커밋 → 추적 해제 커밋으로 merge/checkout하면 git이 작업폴더의 .env를 지움(2026-10-02 앱·서버 둘 다 발생, 기록에서 복구함). 브랜치 전환 후 .env 존재 확인할 것.
- ⚠️ Claude 주의: Metro를 백그라운드로 띄울 때 `CI=1`이면 파일 변경 감시가 꺼져 수정이 반영 안 됨 → CI 없이 `npx expo start --port 8081`. 종료는 8081 포트 PID로만.
- ⚠️ Claude 주의: 로컬 서버 테스트 후 `taskkill //IM node.exe`로 끄면 사용자 Metro까지 죽음(2026-10-01 실제로 발생). PID로만 종료할 것.
- ⚠️ Claude 주의: 긴 Bash heredoc은 한글·따옴표로 파싱이 깨짐 → 스크립트·문서는 Write로 쓴다. 공개 저장소에 `.env`, `credentials.json`, 스크린샷, 시설 CSV를 올리지 않는다.
