# 다크 모드(A 먹색) 준비 점검

2026-12-24 오토파일럿 조사, **코드 변경 없음**. 결재 대기열 "다크 모드: 바탕 먹색(A) 적용"의 준비 문서.
숫자는 origin/master `2ba5ca8` 기준 grep 수치(styles/ 제외 .ts/.tsx 277개).

## 0. 지금까지의 경과

| 때 | 일 | 근거 |
|---|---|---|
| 12-02 | 폰이 다크면 색 안 준 글자·Alert가 흰 바탕에서 사라짐 → `userInterfaceStyle: "light"`로 밝게 고정(#76) | 커밋 f914da5, origin/autopilot/dark-mode-light·dark-mode-before(CI 다크 전후 촬영) |
| 12-03 | 다크 시안 4장: 밝게 고정(#152) / **A 먹색(추천) — 아주 짙은 회색** / B 완전 검정(OLED) / C 따뜻한 밤(갈색) | design-board.seed.json(c112ba7), 그림은 비공개 버킷 `shots/2026-12-03/…-dark-A.png` |
| #158 | 사용자가 **A 먹색** 선택 | CHECKLIST.md '폰 다크 모드' 줄 |

- A안의 **정확한 색값은 기록에 없다**(시안 그림만 남음, HISTORY에도 없음). 아래 3절 팔레트는 "아주 짙은 회색" 설명에 맞춘 새 초안 — 적용 전 시안 그림과 나란히 확인 필요.
- dark-mode-light 브랜치의 light 고정은 이미 master에 들어와 있음(아래 1절). 그 브랜치의 CI 줄(브랜치 이름에 `dark-mode`가 있으면 에뮬레이터를 다크로 촬영)은 다크 작업 때 다시 쓸 수 있다.

## 1. 지금 상태

| 항목 | 상태 |
|---|---|
| `app.config.js` userInterfaceStyle | `"light"` — 폰 설정과 무관하게 밝게 고정 |
| `useColorScheme` / `Appearance` | **사용 0곳** |
| 토큰 구조 | `styles/colors.ts`(평면 `as const` 객체 69줄) → `styles/foundation.ts`의 `ui`·`text`가 colors를 **모듈 로드 시점에 값 복사**. `tones.ts`(종류 색 fg/bg 8쌍), `shadows.ts`(#000 고정) |
| 토큰 소비 | 색 토큰 쓰는 파일 **74개** — `colors.*` 52파일 375회, `ui.*` 40파일 280회, `text.t1~8` 62회, tones 14파일 |
| 스타일 작성 | `StyleSheet.create` 72파일, 그중 색 토큰을 쓰는 곳 **70파일** → 색이 전부 모듈 최상단에서 굳음(다크로 바꾸려면 이 구조를 손봐야 함) |
| 상태바 | `expo-status-bar` `style="dark"` 고정 4곳(MainTabNavigator, Login, Intro, PermissionNotice) |
| 지도 | `config/mapStyle.ts`의 `MAP_STYLE = []`(기본 Google 지도) 8파일에서 사용 |
| 내비게이션 | `NavigationContainer`에 theme 안 줌(기본 밝은 테마) |

## 2. 하드코딩 색과 바꿔야 할 토큰

### 2-1. 하드코딩 색 (토큰 래칫 덕에 이미 적음)

| 종류 | 개수 |
|---|---|
| 따옴표 hex(`"#FFF"` 등) | **13** |
| `rgba(…)` | **11** |
| `"white"`/`"black"` 이름 | 0 |
| 걸린 파일 | **12** |

파일별(전부, 20개 미만):

| 파일 | 수 | 내용 | 다크에서 |
|---|---|---|---|
| components/GoogleMapsIcon.tsx | 5 | 구글 로고 4색+흰색 | 그대로(브랜드 로고) |
| screens/search/FacilityScreen.view.tsx | 3 | `#FFFFFF` | 토큰으로(textInverse/surface 판단) |
| components/ui/ImageLightbox.tsx | 3 | 검정 0.95, 흰 0.15 | 그대로(사진 뷰어는 늘 검정) |
| stubs/web/react-native-maps.tsx | 2 | 웹 스텁 | 무관 |
| screens/schedules/TripEditScreen.view.search.tsx | 2 | 시트 뒤 검정 0.4 | scrim 토큰으로 |
| screens/home/ReviewWriteScreen.tsx | 2 | `#FFFFFF`, 검정 0.55 | 토큰으로 |
| screens/community/PostCreateScreen.view.tsx | 2 | 사진 위 검정 0.55 | 그대로(사진 위) |
| screens/schedules/components/TimeSheet.tsx | 1 | 검정 0.4 | scrim 토큰으로 |
| screens/schedules/TripEditScreen.view.tsx | 1 | `#FF6B6B` | 토큰으로 |
| contexts/ToastContext.tsx | 1 | `#000` | 확인(토스트 바탕) |
| components/ui/ImageGrid.tsx | 1 | 검정 0.5 | 그대로(사진 위) |
| components/express/index.tsx | 1 | `rgba(244,244,245,0.55)` 밝은 회색 반투명 | **다크 토큰 필요** |

→ 하드코딩 정리는 6파일·약 10곳이면 끝. 진짜 일은 **토큰 값 교체 + 굳은 StyleSheet 풀기**.

### 2-2. 다크에서 값이 바뀌어야 할 토큰 (사용 횟수순)

| 토큰 | 쓰는 횟수 | 다크에서 |
|---|---|---|
| `ui.page`(=surface) / `colors.surface` | 72 / 53 | 바꿈 — 면 |
| `colors.textPrimary` / `ui.ink` | 56 / 51 | 바꿈 — 글자1(text.t1~t5도 ui.ink 복사본이라 같이) |
| `colors.primary` / `ui.red` | 49 / 27 | **채움은 유지, 글자로 쓸 때만** 밝은 빨강(3절) — 두 용도를 토큰으로 나눠야 함 |
| `ui.tint` / `colors.neutral100` | 47 / 21 | 바꿈 — 회색 면 |
| `ui.sub` / `colors.textTertiary` | 36 / 33 | 바꿈 — 글자3 |
| `colors.textWhite`·`textInverse` | 29 / 18 | 대부분 유지(빨강 버튼·사진 위). 단 "어두운 버튼 위 흰 글자"는 뒤집힘 — 쓰임별 확인 |
| `ui.line`·`borderSubtle`·`divider` | 20 / 10 / 6 | 바꿈 — 선 |
| `ui.lineStrong`·`border`·`neutral300` | 12 / 10 / 17 | 바꿈 — 강한 선 |
| `colors.textSecondary`·`ui.body` | 11 / 7 | 바꿈 — 글자2 |
| `colors.background` | 8 | 바꿈 — 바탕 |
| `neutral500`·`neutral200`·`neutral800`·`secondary` | 7 / 4 / 1 | 바꿈 — 회색 단계 뒤집기 |
| `primarySoft`·`lightbutton`·`ui.redWeak`·`dangerSoft` | 6 / 1 / 4 | 바꿈 — 짙은 붉은 면 |
| `ui.press` | 4 | 바꿈 — 누름 배경 |
| `successText`·`info`·`fall`·`danger` | 3 / 1 / 1 / 7 | 바꿈 — 밝게 |
| `tones.*.bg`(8쌍) | 14파일 | 바꿈 — 파스텔 → 짙은 색조, fg도 한 단계 밝게 |
| `shadows.*` | 0회(사용처 없음) | 다크에선 그림자 대신 면 밝기로 층 구분 |
| `scrim`·`scrimHero`·`glass`·`onPhotoMuted`·`black` | 각 1~5 | **유지**(사진 위·사진 뷰어) |

## 3. A안(먹색) 팔레트 초안

WCAG 2.x 상대 휘도로 계산(스크립트 값). 기준: 읽는 글자 4.5:1, 큰 글자·아이콘·채움 3:1. "바탕" = 화면 바탕, "면" = 카드·시트·입력칸.

| 역할 | 라이트(지금) | **다크 A 초안** | 대비 (바탕 / 면 / 회색 면) |
|---|---|---|---|
| 바탕 background | #FAFAFA | **#17181A** | — |
| 면 surface(ui.page) | #FFFFFF | **#1F2023** | 바탕과 1.09(층 구분은 선·밝기로) |
| 회색 면 tint(neutral100) | #F4F4F5 | **#26272A** | — |
| 누름·떠 있는 면 press/elevated | #FAFAFA | **#2C2D31** | — |
| 선 line(borderSubtle) | #E9E9EA | **#2E3034** | 1.34 / 1.23 (장식선이라 기준 없음) |
| 강한 선 lineStrong(border) | #D9D9DB | **#45484E** | 1.94 / 1.78 |
| 글자1 ink(textPrimary) | #191C20 | **#F2F3F5** | 16.0 / 14.7 / 13.5 |
| 글자2 body(textSecondary) | #55575B | **#C2C5CA** | 10.3 / 9.4 / 8.6 |
| 글자3 sub(textTertiary) | #6B6F74 | **#9EA2A8** | 6.9 / 6.4 / 5.8 |
| 아이콘·placeholder(neutral500) | #8E9196 | **#80848B** | 4.7 / 4.3 / 4.0 (3:1 통과) |
| 브랜드 빨강 채움(primary) | #E30003 | **#E30003 유지** | 바탕 3.61 / 면 3.31 / 회색 면 3.04 → 채움·아이콘 3:1 통과. 흰 글자 얹기 4.92(라이트와 같음) |
| 빨강 글자(새 토큰 primaryText) | #E30003 | **#FF5254** | 5.57 / 5.11 / 4.68 — #E30003을 글자로 쓰면 3.3~3.6으로 **미달** |
| 짙은 붉은 면(primarySoft) | #FFE5E3 | **#3A1D1F** | 그 위 #FF6B6D 5.5, #FF8A8B 6.7 |
| 성공 글자(successText) | #1E7E34 | **#4CC36A** | 7.9 / 7.2 |
| 정보·하락 파랑(info/fall) | #1D4ED8 | **#7AA7FF** | 7.4 / 6.8 |
| 경고(warning) | #F4B400 | 유지 | 9.6 / 8.8 |
| 사진 위 글자 | #FFFFFF + scrim 0.32/0.42 | **유지** | 사진은 모드와 무관 — scrim 그대로 |
| 사진 뷰어 | #000 | 유지 | — |
| 지도 | 기본 Google | Google **night 스타일 JSON**을 `MAP_STYLE` 다크판으로 | 핀(빨강 채움·흰 숫자)은 유지, 핀 테두리 흰색은 다크에서 #1F2023 고려 |
| 상태바 | style="dark" | style="auto"(또는 테마 따라 light) | — |

- 먹색 바탕 #17181A는 B안(완전 검정 #000)보다 OLED 번짐이 적고, C안처럼 색 기운이 없는 중립 회색. 라이트 잉크 #191C20과 거의 같은 값이라 "잉크를 바탕으로 뒤집은" 느낌.
- **빨강을 두 토큰으로 나누는 게 핵심**: `primary`(채움, 그대로) / `primaryText`(글자·링크, 다크에서 #FF5254). 지금 `colors.primary` 49회·`ui.red` 27회 중 글자색으로 쓰인 곳을 골라 바꾼다.
- tones 8쌍 다크판(예: blue fg #8AB4F8 / bg #1E2A3D)은 2단계에서 같은 스크립트로 4.5:1 확인 후 확정.

## 4. 구현 방법

### 4-1. 두 가지 비교

| | **가. 토큰을 Context/함수로**<br>`useTheme()` → `{colors, ui, text}`, 스타일은 `makeStyles(theme => StyleSheet.create(...))` + `useMemo` | **나. StyleSheet는 두고 색만 훅**<br>레이아웃 StyleSheet 그대로, 색만 `const c = useColors()`로 받아 `style={[s.card, {backgroundColor: c.surface}]}` |
|---|---|---|
| 바뀌는 범위 | 색 쓰는 70파일 전부 구조 변경(StyleSheet를 함수 안으로) | 같은 70파일이지만 색 줄만 JSX로 이동, 레이아웃 줄은 안 건드림 |
| diff 크기 | 큼(StyleSheet 블록 통째 들여쓰기 → 결재 대기 브랜치와 충돌 큼) | 중간(색 속성만 빠짐) |
| 실행 중 전환 | 자연스러움(테마 바뀌면 재계산) | 자연스러움 |
| 성능 | 화면당 useMemo 한 번 — 문제 없음 | 매 렌더 인라인 객체 — 목록 행에선 memo 필요 |
| 일관성 | 높음 — 색 누락이 타입으로 드러남 | 낮음 — 색 하나 빠뜨리면 다크에서 흰 면이 남음(린트 필요) |
| kit/공통 부품 | 한 번 바꾸면 끝 | 동일 |
| 권장 | **공통 부품(components/kit·ui·mix·express, Text)과 새 화면** | 결재 대기와 겹치는 **화면 파일 이행기** |

- 대안(참고): 앱 재시작 없이 바꿀 필요가 없다면 "모듈 로드 시 `Appearance.getColorScheme()`로 colors 값을 고르기"가 가장 싸다(파일 변경 ~5). 단 실행 중 폰 설정을 바꾸면 앱을 다시 켜야 반영되고, foundation의 복사 구조 때문에 import 순서에 민감. **1단계 실험용으로만** 권장.
- 결론: **가를 기본으로, 공통 부품부터**. 화면은 kit만 쓰는 곳이 많아 공통 부품이 다크가 되면 절반은 따라온다.

### 4-2. 결재 단위 단계

| # | 단계 | 바뀌는 파일(추정) | 확인 방법 |
|---|---|---|---|
| 1 | 다크 팔레트 토큰 추가(`colors.dark`·`ui` 다크판·`primaryText` 분리·tones 다크판) + 대비 검사 스크립트. 화면 변화 없음 | 4~5 (styles/*, scripts) | 대비 표 자동 출력 |
| 2 | `ThemeProvider`·`useTheme()`·`makeStyles` 도입, App.tsx·NavigationContainer theme·상태바 auto. userInterfaceStyle은 여전히 light | 5~7 | 라이트 화면 변화 0 (CI 스크린샷 같음) |
| 3 | 하드코딩 10곳 토큰화 + 빨강 글자 → `primaryText` 교체 | 10~15 | 라이트 변화 0 |
| 4 | 공통 부품 다크 대응: components/ui(Text 포함)·kit·mix·express·Header·StripBanner·SaveButton 등 | 15~20 | 다크 강제 개발 스위치로 kit 위주 화면 촬영 |
| 5 | 탭별 화면 대응 — 홈·일정(지도 night 스타일 포함) | 15~18 | CI 다크 촬영(브랜치 이름에 dark-mode) |
| 6 | 탭별 화면 — 둘러보기·니루톡·내 정보·로그인 | 20~25 | 같음 |
| 7 | 설정에 "화면 모드: 시스템/밝게/어둡게" + `userInterfaceStyle: "automatic"`(네이티브 → 개발 빌드 필요) | 4~6 | 실기기 S23 다크 전환 |
| 8 | 린트: StyleSheet 안 색 토큰 직접 참조 금지(래칫) + CHECKLIST 다크 줄 ✅ | 2~3 | CI |

합계 약 75~95파일(색 토큰 쓰는 74파일 + 기반). 5·6은 탭별로 더 쪼개도 됨.

## 5. 결재 대기 브랜치와 충돌 위험 · 시작 시점

| 묶음 | 개수 | 겹침 |
|---|---|---|
| origin/autopilot/* 안 합쳐진 것 | **208** | — |
| 12-02~04 묶음 | 161 | master와 갈라진 지점이 오래돼 diff가 200~340파일 — 사실상 재작성 필요, 다크 시작 여부와 무관 |
| 12-17 와이어프레임(dl-*, ia-b-sync, type-space-33) | 16 | 200파일대, styles/ 2~3파일 — 다크 1·2단계와 **foundation.ts에서 충돌** |
| 12-24 밀도·테스트·a11y(*-dense, tests-screens-*, a11y-labels-*) | 31 | 0~15파일씩. styles/foundation.ts 4건, kit/index.tsx 4건, express 3건, Button·ImageGrid·TimeSheet 각 2건 → 다크 1~4단계 대상과 **정면으로 겹침** |

- 다크 4~6단계는 색 쓰는 70파일의 StyleSheet를 손대므로, 그 사이에 화면 디자인 브랜치(*-dense, 와이어프레임)가 들어오면 거의 매번 충돌한다.
- **권고: 지금 바로 시작하지 말고, 12-24 밀도(*-dense)·와이어프레임 결재가 정리된 뒤 시작.** 단 1단계(토큰 추가만, 기존 키 안 바꿈)는 충돌이 거의 없어 지금 해도 된다. 2~8은 "다크 주간"처럼 다른 디자인 브랜치를 잠시 멈추고 연달아 진행하는 게 충돌 비용이 가장 적다.
- 다크 작업 중 새 화면 브랜치는 `useTheme()`/`makeStyles` 방식으로 쓰도록 DESIGN.md에 한 줄 추가(2단계 때).
