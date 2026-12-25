# 국내 앱다움 — 화면 구성·정보 밀도 차이 표(사용자 #284)

2026-12-24 조사, 문서만(코드 변경 없음). 사용자: "한국 앱 같지 않고 외국 앱을 번역한 느낌". **문구·말투·글꼴은 범위 밖**(제목 Pretendard Bold 유지, LINE Seed 시도는 되돌림).
비교 대상: 토스, 배달의민족, 여기어때, 마이리얼트립, NOL(야놀자), 당근. 근거가 출처에 없으면 **추정**(일반 지식·화면 기억)으로 표시했다.

## 1. 요약

- niru는 "한 화면에 덩어리 하나"(정사각 주인공 사진, 구역 간격 32/56, 사진 150 카드)라 에어비앤비·애플식 여백 화면에 가깝다. 국내 앱은 첫 화면에 **작은 덩어리를 여러 개** 촘촘히 쌓는다(아이콘 격자 + 띠배너 + 가로 줄 여러 개).
- 가장 큰 차이는 **배지·라벨이 아예 없다는 것**(kit에 Badge 부품 없음)과 **숫자 표기 규칙이 없다는 것**("리뷰 128"·"♡ 12"만 있고 4.8(1,234)·1.2만 형식 없음). 국내 앱은 카드마다 색 라벨과 숫자가 정보의 절반이다.
- 그다음은 밀도: 장소 목록이 반쯤 올라온 시트에서 1.5개, 홈 첫 화면에서 정보 단위 2개만 보인다. 국내 앱 숙소·맛집 목록은 왼쪽 썸네일 + 오른쪽 정보 줄로 한 화면 4~6개(추정).
- 탭·칩·고정 헤더 부품은 이미 있다(kit `Chip` 32, `Segment` 44, 타비톡 칩 줄 고정). 바꿀 것은 쓰는 자리와 개수다.

## 2. 차이 표

화면 높이 계산은 Galaxy S23(약 360×780dp) 기준 추정.

| 항목 | 국내 앱(근거·출처) | 지금 niru(파일) | 바꿀 것 | 우선순위 |
|---|---|---|---|---|
| 배지·라벨 색 | 당근 SEED Badge: 모양 solid/weak/outline × 톤 neutral·brand·informative·positive·warning·critical, 크기 medium/large [S1]. 배민(비공식 정리): 알약, 글자 11/800, 안쪽 3×9 [S2]. 할인율 빨강 굵은 숫자, 'NEW'·'BEST'·'예약 가능' 같은 연한 면 라벨은 국내 커머스·여행 앱 공통(추정) | 배지 부품 없음. 장소 카드에 라벨 0개, 메타는 회색 글자 한 줄(`screens/search/CategoryScreen.view.tsx` Meta). DESIGN.md "11은 배지·딱지만" 규칙만 있음 | kit `Badge({label, tone, variant})` 추가: 높이 20, 좌우 6, `radius.xs`(4), 글자 11/700. 톤은 SEED처럼 6개 중 **4개만**: neutral(회색 면), brand(빨강 `#E30003` 글자 + 연빨강 면), info(파랑, `tones.blue`), positive(초록, `tones.green`). weak(연한 면)가 기본, solid는 한 화면에 하나. 첫 사용처: 장소 카드 "유튜버 PICK"(youtuber_places), "내 일정", 리뷰 많은 곳 "인기", 편의시설 "24시간" | **1** |
| 숫자 표기 | 국내 앱은 별점 + 괄호 개수 "4.8(1,234)", 큰 수 "1.2만", 거리 "350m"가 표준(추정). 토스는 숫자를 정보의 중심에 둠 [S3] | 거리만 규칙 있음(`domain/geo.ts` formatKm "350m"/"1.2km"). 별점·개수는 "★4.5 · 리뷰 128"(CategoryScreen Meta), 좋아요·댓글 "댓글 3 · ♡ 12"(`screens/community/CommunityScreen.view.tsx` FeedRow). 천 단위 쉼표는 환율 화면만 | `domain/number.ts`에 `formatCount(n)`: 0~999 그대로, 1,000~9,999 쉼표, 1만 이상 "1.2만"(소수 한 자리, .0 버림). 장소 메타를 **"★4.5(128) · 350m"**로(별점 굵게, 괄호 개수 회색) — "리뷰" 글자를 빼서 한 줄이 짧아짐. 좋아요·댓글도 formatCount | **1** |
| 카드 밀도(한 화면 개수) | 여기어때·NOL 숙소 목록, 배민 가게 목록은 왼쪽 정사각 썸네일(약 88~110) + 오른쪽 이름·라벨·별점·가격 줄, 한 화면 4~6개(추정). 마이리얼트립 2023 개편은 반대로 큰 사진 카드지만 "중요도에 따라 계층화"하고 하위 메뉴는 톤을 낮춤 [S4] | 장소 시트: 사진 150 + 8 + 이름·메타 ≈ 카드 205, 중간 시트(45% ≈ 350)에 **1.5개**(`CategoryScreen.view.tsx` cardImg 150, gap 12). 홈 첫 화면: 정사각 주인공(320) + 2×2 칸 → 정보 단위 2개(`screens/home/HomeScreen.view.tsx` hero aspectRatio 1). 타비톡 글 줄 약 100 → 6개(당근 동네생활과 비슷, 문제 아님) | 장소 시트 카드를 **가로 줄형**으로: 왼쪽 사진 88×88(`radius.md`) + 오른쪽 이름 t5 2줄 · 배지 줄 · 메타 t7, 줄 높이 약 104 → 중간 시트에 3개, 올림 시트에 6개. 큰 사진 카드는 사진 있는 상위 1~2개만(또는 버림). 홈 주인공 비율 1 → 4:3(높이 240) | **1**(dense-cards 진행 중) |
| 섹션 간격 | 배민·여기어때·쿠팡류는 구역 사이를 8 높이 회색 띠(#F2F4F6 계열)로 끊고 구역 안 여백은 16~20(추정). 토스는 흰 바탕 + ListHeader로 구역을 나눔 [S5] | `foundation.rhythm` inner 8 / block 32 / chapter 56(`styles/foundation.ts`). 홈은 block·chapter만 써서 위아래 공백이 큼 | block 32 → **24**, chapter 56 → **8 회색 띠(`ui.tint`) + 위아래 20**(성격이 바뀌는 곳만, 화면당 1~2번). 값은 rhythm 토큰에서만 바꿈 → kit `Section` 쓰는 화면 전부에 반영 | **2**(dense-cards와 겹침 — 홈 여백은 그쪽) |
| 띠배너 | 국내 앱 홈 중간에 높이 64~90 가로 띠 배너, 오른쪽 아래 "1/5" 숫자 카운터, 3~4초 자동 넘김 [S6](광고 SDK의 1/N 표시 안내) | 없음. 둘러보기 도시 카드는 막대 인디케이터(`screens/search/components/CityPager.tsx` BAR 4) | autopilot/strip-banner가 진행 중. 남은 규칙 제안: 높이 72(`radius.md`), 카운터는 오른쪽 아래 검정 50% 알약 + 흰 11 tabular "1/5", 자동 넘김 4초, 1장이면 카운터 숨김 | **1**(진행 중) |
| 가로 스크롤 줄 | 국내 앱 홈은 "제목 + 전체보기 › / 가로 카드 줄"을 3~5줄 쌓음(배민 카테고리별, 마이리얼트립 상품 줄 — 추정, [S4]는 큰 이미지 카드 중심) | 홈 가로 줄 2개(여행자 사진 104 정사각 `PhotoStrip`, 가볼 곳 150×188 `PhotoTile`), 둘러보기 1개(저장한 곳 120×90). `components/express/index.tsx` | 가로 카드를 **두 크기만**: 사진 카드 140×140(+이름·배지·메타 3줄)과 작은 카드 104. 홈에 "유튜버 PICK"·"리뷰 많은 곳" 줄 추가 후보(데이터 있음: youtuber_places, review_count). 줄 사이 간격은 위 block 24 | 2 |
| 칩 필터 | 배민 2024 개편: 홈 위에 서비스별 탭(배민배달·가게배달·장보기…) [S7]. 당근 SEED Chip: solid/outlineStrong/outlineWeak, small/medium/large [S1]. 국내 목록은 정렬 칩("추천순 ▾") + 조건 칩(영업중·리뷰많은)을 한 줄에 같이 둠(추정) | kit `Chip`: 높이 32, 좌우 12, 선택 = 잉크 채움(`components/kit/index.tsx`). 장소 지도 위 칩은 종류 4개(관광·맛집·카페·쇼핑)만, 정렬·조건 칩 없음 | 칩 줄 맨 앞에 **정렬 칩**("추천순 ▾", 누르면 시트: 추천·거리·별점·리뷰 많은) + 조건 칩 1~2개("사진 있는 곳", "영업 중"은 데이터 생기면). Chip에 `size="s"`(28) 추가 — 지도 위처럼 좁은 곳 | 2 |
| 탭/세그먼트 | 토스 TDS 핵심 11개에 Tab 포함 [S5]. 국내 앱은 화면 상단 밑줄 탭(글자 16/700, 밑줄 2) + 화면 안 알약 칩을 구분해서 씀(추정) | `Segment`(44, 회색 판 + 흰 막대)·`Chip` 둘. 밑줄 탭은 와이어프레임 ⑦에서 칩으로 바꿈(타비톡) | 지금 체계 유지(칩 = 걸러 보기, Segment = 2~3개 전환). 바꿀 것 없음 — 대신 "같은 화면에 칩 줄 두 개" 금지 규칙만 DESIGN.md에 | 3 |
| 고정 탭/헤더 | 배민·여기어때 목록은 스크롤해도 검색·필터 줄이 위에 붙어 있음(sticky), 홈은 스크롤 시 검색창이 상단 바로 올라붙음(추정) | 타비톡 칩 줄은 FlatList 밖이라 고정(`CommunityScreen.view.tsx` Tabs). 홈·둘러보기는 `Top`(56)만 고정, 검색은 오른쪽 돋보기 아이콘 | 둘러보기 허브: 맨 위에 `SearchPill`(44)을 두고 스크롤 시 Top 아래 고정(`stickyHeaderIndices`). 국내 앱은 "검색창이 보이는 것" 자체가 첫인상(배민·여기어때·NOL 모두 상단 검색창 — 추정) | 2 |
| 아이콘 크기 | 토스 TDS Foundation에 아이콘 라이브러리 별도 [S5], 수치는 공개 문서에서 확인 못 함. 국내 앱 카테고리 격자는 아이콘 40~56 + 글자 12~13, 한 줄 4~5칸, 2줄(추정). 배민(비공식): 선 2px 둥근 끝 [S2] | `iconSize` 16/20/24/32(`styles/foundation.ts`). 둘러보기 종류 칸: 높이 64 칸 안 3D 그림 40, 글자 t6 14, 4열(`screens/search/SearchHubScreen.view.tsx`). 탭 바 62 + 글자 12 | 큰 차이 없음. 종류 칸만: 회색 칸(64) 없이 그림 48 + 글자 t7 13으로 "칸"을 빼면 배민·NOL식 아이콘 격자에 가까워짐(칸 높이 64+20 → 48+20). 5열은 글자가 잘려 4열 유지 | 3(끝 — master에 들어감, design-trim-notice 1a6cc2f) |

## 3. 진행 중인 브랜치와 그 뒤

2026-12-24 20:34 KST 기준 — 아래는 모두 결재 대기(master 안 합침). 다음 단계 6개를 전부 브랜치로 만들었다.

| 다음 단계 | 브랜치(결재) |
|---|---|
| 띠배너 | `autopilot/strip-banner`(#357), 관리자에서 넣고 빼기 `autopilot/strip-banner-remote`(#360) |
| 1 배지 · 2 숫자 표기 · 홈 카드 밀도 | `autopilot/dense-cards`(#358), 장소 상세 `autopilot/detail-dense`(#363) |
| 3 장소 시트 가로 줄형 | dense-cards에 일부. 합쳐진 뒤 남은 차이를 다시 본다 |
| 4 구역 간격 24 · 8 회색 띠 | `autopilot/section-band`(#371) — kit `SectionBand`, `Section space="chapter"`가 띠를 그림 |
| 5 정렬 칩 | `autopilot/sort-chip`(#374) — 추천순·거리순만. 별점순·리뷰순은 서버 `/places`에 sort 인자가 있어야 함(서버가 추천 점수로 먼저 자름) |
| 6 검색창 고정 · 홈 가로 줄 | `autopilot/hub-search-sticky`(#366), `autopilot/home-youtuber-row`(#372, 전체보기 화면은 없음) |
| 화면별 밀도 | 니루톡 #367, 일정 #368, 애니 성지 #369, 편의점 #370 |
| 3 장소 시트 남은 차이 | `autopilot/sheet-row-dense`(#405, #510 facility-dense와 충돌) |
| 화면별 밀도 2차(12-24~25) | 글 상세 #411, 내 정보 하위 #413·첫 화면 띠 #506, 목록 #416, 도구 #419·#430·날씨 #520, 글쓰기 #420, 여행 만들기 #424, 일정 #427, 로그인·프로필 #428, 인기글 #434, 편의시설 #510, 이벤트 게시판 #511, 리뷰 쓰기 #513, 여행후기 #515 — 이걸로 탭 화면·하위 화면 한 바퀴 끝(2026-12-25 12:34 KST 점검). 다음은 합친 뒤 실기기에서 국내 앱과 같은 폰으로 찍어 재기 |

같은 파일을 고친 브랜치: CategoryScreen.view(dense-cards·sort-chip), 홈 view(dense-cards·section-band·home-youtuber-row) — 합칠 때 충돌을 푼다.

## 4. 출처

- [S1] 당근 SEED Badge·Chip 컴포넌트 문서: https://seed-design.io/llms/react/components/badge.txt , https://seed-design.io/llms/react/components/chip.txt (변형·톤·크기 이름만 있고 px 값은 없음). 저장소 https://github.com/daangn/seed-design
- [S2] 배달의민족 디자인 토큰 정리(제3자 비공식, 오빠두): https://www.oppadu.com/tools/design-systems-site/brand/baemin.html — 간격 4단위(4/8/12/16/24/32/48), 반경 카드 16·버튼 12, 배지 알약 11/800. 공식 아님
- [S3] 토스 디자이너 인터뷰·디자인팀 문답: https://toss.im/tossfeed/article/toss-designer-interview , https://toss.im/tossfeed/article/toss-design-team-qna
- [S4] 마이리얼트립 2023 개편(디자인 나침반): https://designcompass.org/2023/01/11/myrealtrip-update-jan/ — 홈 큰 이미지 카드, 하위 메뉴 톤 낮춤, 정보 계층화
- [S5] 앱인토스 TDS 핵심 컴포넌트 11개(Badge·ListRow·ListHeader·Tab·Top 등): https://developers-apps-in-toss.toss.im/design/components — 수치 없음
- [S6] 캐러셀 배너 "1/N" 인디케이터·3~4초 주기(Adrop 가이드): https://help.adrop.io/publisher-guide/ad-unit/banner/carousel-banner
- [S7] 배민 2024 UI 개편, 서비스별 상단 탭: https://byline.network/2024/04/08_20981762/ , https://ditoday.com/?p=96762
- 참고(구성 수치 없음): NOL 메인 홈 개편 2026-05 https://byline.network/2026/05/13_nol-2/ , 여기어때 디자인 라이브러리(브랜드 항목만 공개) https://designlibrary.yeogi.com/brand/overview , 당근 SEED 리브랜딩 https://designcompass.org/2026/07/27/daangn-seed-design-system-rebranding/

**확인하지 못한 것**: 프록시 차단은 없었다(가져온 페이지는 모두 열림). 다만 토스 TDS·당근 SEED 공개 문서에 px 값이 없고, 여기어때·NOL·마이리얼트립은 UI 컴포넌트 문서를 공개하지 않아 **밀도·간격·카드 크기 수치는 대부분 추정**이다. 정확히 하려면 실기기에서 각 앱 스크린샷을 같은 폰으로 찍어 재는 것이 다음 할 일.
