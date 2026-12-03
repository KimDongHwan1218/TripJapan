# 디자인 시스템 v2 — 상용 앱 수준으로(작업 중)

2026-12-03 사용자 지시(대시보드 #45·#46): 코드 리뷰를 넘어 **기능·디자인 모두 상용 앱처럼**. 디자인 시스템을 최우선으로 잡고
그 기준으로 고친다(마구잡이 금지). 아이콘·자간·글꼴까지 전부. 앱 성격(SNS + 정보가 많음 + 지도)에 맞춰 상용 앱의 장점을 흡수.
시안 브랜치는 무한히 늘리지 말고 선택지 몇 개만. 스크린샷은 코드 확인에 필요할 때만.

규칙의 단일 출처는 [../DESIGN.md](../DESIGN.md)·`styles/foundation.ts`. 이 문서는 v2를 만드는 동안의 점검·근거·선택지 기록이고,
확정된 규칙은 DESIGN.md로 옮긴다.

## 1. 지금 상태(2026-12-03 코드 집계, master)

| 항목 | 지금 | 문제 |
|---|---|---|
| 아이콘 | Ionicons 하나(113곳, MaterialIcons 1곳) — 선 아이콘 36·채운 아이콘 51 섞임 | 선/채움 규칙 없음. 같은 뜻(하트·시계)이 화면마다 다를 수 있음 |
| 아이콘 크기 | 숫자 직접 80곳(16×32, 20×20, 48·32·24×8 …), 토큰 `iconSize` 33곳 | 토큰을 안 쓰는 곳이 더 많음 |
| 글자 크기 | `fontSize` 숫자 직접 275곳/64파일(14×94, 12×73, 16×55, 18×42, 13×7, 11×3) | 값은 대부분 단계(t5~t8) 안이지만 토큰을 안 씀 → 단계를 바꿔도 안 따라옴. 13·11은 단계 밖 |
| 글자 굵기 | `fontWeight` 직접 224곳(700×125, 600×74, 500×22) | 단계별 굵기가 정해져 있지 않음 |
| 색 | 화면 파일에 hex 70곳/18파일 | 토큰 밖 색 |
| 모서리 | radius 토큰 5단계 + 직접 숫자 몇 곳 | 대체로 괜찮음 |
| 자간 | `components/ui/Text`가 -2.5% 자동 | 괜찮음(큰 제목은 더 좁혀도 됨 — 확인) |
| 글자 많은 파일 | TripEditScreen.view.search 22, TaviTalkPostDetailView 18, TripEditScreen.view 10 | 먼저 맞출 후보 |

숫자는 `node scripts/design-tokens-report.js`로 다시 셀 수 있다(항공·호텔·투어 제외: fontSize 247·fontWeight 204·hex 65·아이콘 크기 숫자 76, 2026-12-03). 화면을 맞출 때마다 줄어드는지 본다.

## 2. 빈 곳 점검 목록(다음 회차부터 하나씩 채움)

- [ ] 아이콘: 선/채움 규칙(기본 선, 켜진 상태만 채움 — 인스타그램·토스 방식), 굵기, 크기 4단계(16·20·24·28)와 터치 범위 44
- [ ] 글자: t1~t8에 굵기·행간까지 묶은 "글자 스타일" 이름(제목·본문·보조·숫자) — 숫자 전용(환율·온도·거리) tabular
- [ ] 색: 정보 층·표현 층·지도 위 세 맥락별 쓰는 색, 상태 색(성공·경고·오류) 한 벌
- [ ] 지도: 핀·묶음·선택 핀·내 위치·경로선·지도 위 버튼·시트 손잡이 규격(네이버 지도·구글 지도 참고)
- [ ] 목록·카드: 줄 목록 높이·썸네일 크기·사진 카드 비율 단계(1:1·4:5·16:9)
- [ ] 상태 화면: 빈 화면·로딩(스켈레톤 vs 점 세 개)·오류·오프라인을 한 부품으로
- [ ] SNS 쪽: 프로필·글·댓글·좋아요의 밀도(인스타그램·스레드), 사진 탭
- [ ] 움직임: 눌림·화면 전환·시트(지금 두 가지만) — 상용 앱 수준의 눌림 피드백
- [ ] 바꾼 규칙을 lint처럼 지키게 하는 장치(숫자 fontSize·hex 금지 검사 스크립트)

## 3. 진행 방식

1. 위 목록마다 참고 앱 2~3개에서 근거를 모은다(무엇을·왜).
2. 방향이 걸린 것만 캔버스 시안 2~3개 → 사용자 선택. 나머지는 규칙으로 바로.
3. 고른 것을 토큰·kit에 넣고(결재) → 화면을 글자 많은 파일부터 하나씩 맞춘다(각각 결재·CI 스크린샷).

## 4. 아이콘 점검(2026-12-03, 글자로 박힌 이름만 — 변수로 넘기는 곳은 빠짐)

- 같은 뜻이 선·채움 둘 다 쓰임: camera / camera-outline, location / location-outline, pencil / pencil-outline, search / search-outline,
  alert-circle / -outline, megaphone, map, chatbubble, call, airplane, flame, document-text. 상태(저장됨·좋아요)를 뜻하는 star·heart만 정당한 쌍.
- 많이 쓰는 것: chevron-forward 11(목록 ›), alert-circle-outline 5(오류), close·checkmark 4.
- 규칙 후보(선택지 2개만):
  - **A. 선이 기본, 켜진 상태만 채움** — 탭 바 선택 탭·저장됨·좋아요·선택된 칩. 인스타그램·토스·애플 기본 앱 방식. 화면이 가볍고 "켜짐"이 바로 읽힘.
  - **B. 회색 칸(kit Asset) 안은 채움, 맨 바탕 위는 선** — 지금 DESIGN.md의 "회색 칸 + 글리프"를 살림. 홈 도구·카테고리 칸이 또렷하지만 규칙이 둘.
  - 추천은 A(규칙 하나, SNS 쪽 상용 앱과 같은 문법). **`styles/foundation.ts` 주석에 이미 A("기본은 -outline, 선택된 것만 채운 모양")와 크기 네 단계(16·20·24·32)가 정해져 있는데 DESIGN.md엔 없고 화면 50곳이 안 따름** → 새로 고를 일이 아니라 DESIGN.md에 올리고 맞추면 됨.

## 5. 글자 정의가 셋(2026-12-03)

- `foundation.text` t1~t8(마디아 기준, 정본) — 화면 11파일이 `text.t*`, 일부는 `type`이라는 이름으로 같은 것을 씀(`type.t2` 등).
- `typography.ts`의 `typography.*`(caption·body·title …) — 13파일. 크기·행간이 t단계와 조금씩 다름(body 14/20 vs t6 14/21).
- `typography.ts`의 `type`(display·number·title·section …)과 `textStyles`(Figma display/h1…, 쓰는 곳 0) — 옛 정의.
- 화면마다 만든 지역 스타일 `t.sub`(23곳)·`t.body`·`t.section`.
- → v2 첫 일: 정본을 t1~t8 하나로 정하고(숫자 전용 `number` 하나만 예외), `typography.*`·지역 `t.*`를 t단계로 옮긴 뒤 옛 정의 삭제. 화면 모양이 거의 안 바뀌는 정리라 시안 없이 결재로.

## 6. 부품이 역할마다 여럿(2026-12-03)

화면에서 실제로 쓰는 수(master, `<부품` 개수): Spinner 20 · BackButton 14 · Button 11 · EmptyState 6 · Skeleton 3 · Title 2 · LinkTitle 2 · Chip 2 · SquareButton 2 · TextLink 1 · MoreRow 1.
- 버튼: kit `Button`(7파일)과 `components/ui/Button`(1파일), 아이콘 버튼은 `ui/IconButton`(4파일)·kit `IconBtn`(0)·`FloatButton`·`SquareButton`이 따로.
- 섹션 제목: kit `Title`·`ListHeader`·`Section`, mix `SectionTitle`, express `LinkTitle` — 다섯 개가 같은 일. 대부분 화면은 아직 부품 없이 `Text` + 숫자 여백.
- 빈 화면: `ui/EmptyState` 6곳, 나머지 11파일은 `ListEmptyComponent`에 글자 직접 — 문구·그림·다시 시도 버튼이 화면마다 다름.
- 로딩: Spinner(점 세 개) 20곳 vs Skeleton 3곳. 상용 앱은 목록·카드는 스켈레톤, 버튼·짧은 대기만 스피너가 보통 → 정할 것.
- 쓰는 곳 0인 부품(kit `IconBtn`·`Hairline`·`StatusCover`, mix `SectionTitle`·`MoreLink` 등)은 v2 정리 때 지우거나 하나로 합침.
- → v2 방향: **역할마다 부품 하나**(버튼 1·아이콘 버튼 1(바탕 위/사진·지도 위 두 모양)·섹션 제목 1·빈 화면 1·로딩 2(스켈레톤/스피너 쓰임 구분)). 모양이 걸린 건 로딩(스켈레톤 범위) 하나뿐이라 시안은 그것만.

