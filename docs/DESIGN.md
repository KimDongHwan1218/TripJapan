# 디자인 규칙

화면·디자인 작업 전에 읽는다. 값은 코드 `styles/foundation.ts`가 단일 출처. 2026-11-07부터 **시안 장치는 없다** — 화면마다 디자인은 하나다.

- 참고 분석: [toss-design-analysis.md](toss-design-analysis.md), [reference-apps-analysis.md](reference-apps-analysis.md)
- 디자인 시스템 원본 `docs/design-system.html`, 진단 원본 `docs/ux-audit.html`

## 기본 디자인(토스 강하게 + 믹스 배치)

- 흰 바탕, 큰 제목 t2, 구역은 구분선 대신 여백. 설정 탭만 회색 바탕 + 흰 카드.
- 탭 상단은 kit `Top`(tabi 로고, 타비톡은 `suffix="톡"`), 하위 화면은 `SubTop`(뒤로 버튼 바로 오른쪽에 제목, 왼쪽 정렬). 화면마다 헤더를 만들지 않는다.
- 대시보드 위젯은 테두리 없이 연한 면 + 큰 숫자. 테두리 칸은 AI 디자인처럼 보임(사용자). 목록 항목은 이름만, 게시판·카테고리 탭은 글자로. 더보기 문구는 항상 "더 보기".
- 글쓰기 버튼은 작은 흰 원 + 빨간 선 아이콘.
- 아이콘은 연한 회색 칸(kit `Asset`) + 글리프. 파스텔 칸 금지. 글리프 색은 종류를 구분할 때만(도구, 카테고리, 게시판), 메시지·하트·시계는 무채색. 대시보드 위젯은 테두리만.
- 색을 줄이라는 말은 회색으로 덮으라는 뜻이 아니다.
- 저장은 `components/SaveButton`(회색 선 하트 → 저장 시 빨강). 별은 별점과 헷갈려 쓰지 않음. 표지 위에서는 흰 원 안 하트.
- 사진 없는 큰 카드는 테두리 + 색 아이콘, 줄 목록은 `PlaceAsset`.
- 글쓰기 등 떠 있는 버튼은 글자 없이 아이콘.
- 홈 날씨·환율·도구는 회색 칸 + 색 아이콘 그대로(2026-11-26 색 빼기·테두리 판·그림자 판을 차례로 해 보고 사용자가 "색 빼기 전으로" 되돌림 — 시도와 대안은 캔버스 6차 「홈 위젯 대안 4가지」).
- 문구는 해요체("저장했어요", "불러오지 못했어요"). 합니다체가 섞이면 화면 사이 말투가 끊김(2026-11-26 리듬 점검에서 46곳 통일). 즐겨찾기 대신 "저장".
- 별점: 넓은 자리(장소 상세 제목 아래·리뷰)는 kit `Stars`(별 다섯 개), 좁은 목록 카드는 "★ 4.1" 글자.
- 일정 Day 화면(와이어프레임 ⑤, 2026-12-17): 로고 줄(오른쪽 여행기록 아이콘) → t2 "도시 날짜범위" → Day 칩 → 작은 지도 120 → 시간 열(48, tabular) + 장소명 t5, 줄 사이 이동 구간 t7(위아래 2) → 점선 "+ 장소 추가". 핀·구분선 없음. 다음 갈 곳은 시간 글자 빨강, 지난 곳 연회색(domain `scheduleItemStates`). 순서 안내 문구 상시 노출 금지.
- 장소에 대한 동작(저장·공유)은 지도 위에 띄우지 않고 아래 고정 줄: kit `BottomCTA` 안에 `SquareButton`(52 네모, 아이콘만) + 큰 `Button` 하나(2026-11-26 사용자 A안, 장소 상세). 지도 오른쪽 위는 지도 조작 자리라 장소 동작으로 안 읽힘.
- 눌러서 검색 화면으로 넘어가는 자리(검색 허브)는 `SearchPill` — 연한 회색 면, 높이 44, 그림자·테두리 없음(2026-11-26 마디아 영상: 모바일 검색창은 과하지 않게). 장소 이름은 2줄까지(1줄 말줄임 금지).
- 검색창은 `components/mix/SearchField` 하나(알약 모양, 누르면 테두리 진하게, 지우기 버튼, 입력하는 대로 찾기). 2026-11-14 일정 편집·검색 탭 통일.
- 뒤로 버튼은 kit `BackButton` 하나. 바탕(흰 화면) 위에서는 투명, 지도·사진 위에 뜰 때만 `floating`(흰 원 + 그림자, kit `FloatButton`과 같은 규격). 화면마다 손으로 만들지 않는다(2026-11-16).
- 장소 검색은 이름 목록이 아니라 지도 + 사진 시트(2026-11-16 사용자 "위치와 사진이 중요"). 위에 검색·카테고리 칩, 지도를 옮기면 "이 지역 다시 찾기", 핀을 누르면 시트가 내려가고 미리보기 카드. 사진 있는 곳 먼저.
- **테두리 카드(2026-12-24, 웹사이트 niru-tools에서 가져옴)**: 둘러보기의 목록(관광·맛집·카페·쇼핑, 코인락커·충전, 애니 성지)은 회색 바탕(`ui.tint`) 위 `components/InfoCard`. 이름 t5 → 거리·별점 t7 → 무색 선 아이콘 정보 줄 → 회색 딱지(`Tags`). 빨강은 고른 것(카드 테두리·핀)과 제목 옆 개수, 주 버튼에만. 그림 아이콘은 쓰지 않음. 고르면 지도가 `mapFlyMs`(0.6초)로 이동. 숫자 안내는 `StatBanner`(서버가 센 값만, 손으로 쓰지 않음). 데이터에 없는 값(코인락커 크기·요금·결제·빈자리)은 지어내지 않고 칸을 만들지 않음.
- 지도+시트 화면(장소 상세, 편의시설, 검색)은 `SnapSheet` 세 단계: 올림 85% / 중간 45%(처음) / 내림 16%(지도 크게). 장소 사진은 시트 맨 위 가로 줄 — 지도 자리를 사진이 차지하지 않는다(좌표 없는 장소만 사진을 위에).
- 일정의 "여행기록"은 로고 줄 오른쪽 아이콘(2026-12-17 와이어프레임 ⑤, 그전엔 지도 위 알약).

## 세로 리듬(2026-12-02)

- 구역 간격은 세 칸만: 제목↔내용 8 / 구역↔구역 24 / 큰 묶음(정보 층 → 표현 층처럼 성격이 바뀔 때) 40. 값은 `foundation.rhythm`(2026-12-24 사용자 #284 정보 밀도로 32·56에서 줄임).
- 화면은 kit `Section`(title·onPress·right·space)으로 구역을 쌓고 margin 숫자를 직접 쓰지 않는다. 제목이 이동 버튼이면 onPress(제목 + ›).
- 화면 적용은 하나씩(실기기 확인). 적용: 홈(2026-12-02, 표현 층 제목은 `large`).
- 정보 층 → 표현 층(사진 구역)으로 넘어갈 때만 chapter, 나머지는 block.

## 글자·색 기준(마디아 방식, 2026-11-14)

근거는 [research/madia.md](research/madia.md). 값은 `styles/foundation.ts`·`colors.ts`.

- 자간 -2.5%는 `components/ui/Text`가 모든 글자에 자동으로 넣는다. 스타일에 자간을 따로 쓰지 않는다(배지 대문자처럼 의도한 경우만).
- 글자 단계(2026-11-16 한 단계 줄임, 사용자 "전체적으로 너무 큼"): t1 26 / t2 22 / t3 20 / t4 18 / t5 16 / t6 14 / t7 13 / t8 12. 제목과 본문은 최소 2px 차이(t5 16 / t6 14). 화면에 숫자를 직접 쓰지 말고 단계를 쓴다.
- 읽어야 하는 글자는 12 이상. 11은 배지·딱지·번호 점만.
- 읽어야 하는 글자색은 흰 바탕과 회색 면(#F4F4F5) 둘 다 4.5:1 이상 — 가장 연한 글자는 `textTertiary`(#6B6F74). `neutral500`(3.2:1)은 아이콘·placeholder·비활성 전용.
- 공간이 모자라면 글자를 줄이기 전에 정보를 덜거나 화면을 나눈다.

## 두 겹 시스템(2026-11-14)

근거 [research/attraction.md](research/attraction.md), 시안 https://claude.ai/artifact/EpjtDekmEhhVNLuuVuYvmH .

- **정보 층**(kit): 일정·번역·날씨·환율·설정·장소 정보. 지금 규칙 그대로.
- **표현 층**(`components/express`, 값은 `foundation.express`): 홈 아래, 타비톡, 프로필. 사진·사람이 주인공. 새 색 없음(사진이 색), 움직임·진동 없음(장난스러워 보임, 사용자).
  - `LinkTitle`: 섹션 제목이 곧 이동 버튼(제목 + ›). "더 보기" 연회색 글자를 따로 두지 않는다.
  - `PhotoTile`/`PhotoTileRow`: 가로로 넘기는 4:5 사진 카드(장소). `CoverGrid`: 2열 메이슨리 표지(사람이 올린 사진).
  - `PostRow`: 게시판 글 한 줄(아바타 | 닉네임·뱃지·시간 / 제목 / 본문 / 사진 / 댓글·좋아요).
  - `StampBadge`: 뱃지 = 다녀온 도시 스탬프(도시 사진, 흰 테두리, 색 테두리 없음). 이름은 누를 때만(`interactive`). 못 간 도시는 흑백. 데이터는 서버 `utils/badges.js`(trips에서 계산).
- 타비톡 탭은 한 줄: 맨 앞 그림 아이콘(사진 피드) + 게시판 글자 탭. "전체" 탭·사진/글 줄 없음.
- 타비톡 사진 탭은 `ExploreGrid`(인스타 탐색식, 3열 정사각 + 6장마다 큰 칸, 화면 끝까지, 2px). **사진만** — 아이디·제목·뱃지 없음(2026-11-15, docs/research/community-designs.md).
- 장소 상세: 이름 오른쪽에 작게 도보 시간(5km 이내) 또는 거리(300km 이내) + 구글 지도 아이콘 하나. 지도엔 현위치에서 잇는 선 — 5km 이내 도보 경로, 그 밖은 직선 점선. 하단 고정 버튼 없음(2026-11-16 사용자).
- 타비톡 글 목록 `PostRow`: 제목 t6 굵게 / 미리보기 t7 한 줄 / 메타 t8(닉네임·시간·댓글·좋아요), 오른쪽 64 썸네일. 아바타·뱃지 없음(뱃지는 프로필에서만). 홈 사람들 사진은 `PhotoStrip`(정사각 사진만 가로 한 줄).

## 부품·움직임·브랜드(2026-11-14)

- 움직임은 `foundation.motion` 두 가지만: item(목록이 차례로, kit `FadeUp` 기본) / hero(화면 진입 때 큰 덩어리, `FadeUp preset="hero"`).
- 스플래시 로고·한 줄 소개는 `components/Brand`(`SplashMark`, `Tagline`) — 네이티브 스플래시·인트로·로그인이 같은 크기·자리(`foundation.brand`). 화면에서 로고 그림을 직접 넣지 않는다.
- 뒤로는 kit `BackButton` 하나: 기본 배경 없음(44 터치·24 아이콘), `floating`은 지도·사진 위에서만 흰 원 + 그림자(대비가 유일한 이유). 지도 위 둥근 버튼(공유·저장)은 `FloatButton`. 화면에서 뒤로 버튼을 직접 만들지 않는다(2026-11-16, 13곳 통일).
- 구글 지도로 넘기는 버튼은 `components/GoogleMapsIcon`(4색 핀). "G" 로고를 쓰지 않는다.
- 버튼은 kit `Button`: fill(화면당 하나) / weak / line / kakao(카카오 로그인만). 아이콘은 `icon`으로 글자 앞에.
- 소셜 로그인 색(`foundation.social`)은 각 회사 가이드 값이라 타비 색 규칙의 예외 — 로그인 버튼 밖에서 쓰지 않는다.
- 말풍선 kit `Tip`: 바로 아래 버튼에 붙는 짧은 한마디, 화면에 하나만.
- 로그인: 로고가 스플래시 자리에서 위로(`brand.loginLift`) + 아래 버튼 덩어리(Tip·카카오·Google line·약관 t7). 설명을 늘어놓지 않는다.

## 일본어 금지

화면에 일본어가 보이면 안 된다(2026-11-07 사용자). 보이면 원인을 찾아 고친다.
- 일정에 넣는 장소는 받은 뒤 일본어가 있으면 번역(`utils/koreanize.ts` → 서버 `/translate/batch`). 번역은 저장해 재사용(기기 하루, 서버 translations 테이블). 잘못된 번역은 관리자 사이트 "번역 관리"에서 고침. 원어 이름은 표시하지 않음.
- 구글 API는 `language=ko`로 호출. 지도 SDK는 언어 지정이 안 되는데 글자를 끄면 길을 알 수 없어 지도의 일본어는 감수하기로 함(2026-11-07 사용자).
- 표시 전 `utils/korean.ts`의 `koreanOnly`로 거름. 시설 데이터는 임포트 때 번역(서버 `localizeFacilities`). 일반 장소 1,215건의 `name_ko`는 번역이 깨져 일본어가 섞여 있음(DB 원인, 미처리).
- `CITY_META.label.ja`는 화면에 쓰지 않는다.

## 공통 동작

- 로딩: `components/ui/Spinner`(옅은 점 세 개가 통통 튐). 화면에 `ActivityIndicator`를 직접 쓰지 않음 — 버튼 안의 흰색 표시만 예외. 데이터를 다시 받을 수 있는 화면은 `onRetry`를 넘김(8초 뒤 다시 불러오기 버튼). 새로고침 모양은 눌러서 다시 시도할 때만 씀.
- 지도 핀이 많으면 `domain/mapCluster`의 `clusterPoints`로 묶고 `CountPin`으로 그림. 묶음을 누르면 확대, 같은 지점이면 목록.  
- 지도로 장소를 보여주는 화면에는 저장(하트)이 있어야 함(사용자). places에 없는 데이터는 places에 복사해서 연결.

## 결정 기록

- **디자인 시스템 v1.0 확정(2026-10-08)**: 아티팩트 「타비 디자인 시스템」 https://claude.ai/artifact/Eoq3W9fvq33AuSe1Hd37xp , 원본 `docs/design-system.html`(수정 후 같은 파일 경로로 Artifact publish — url 지정). 사용자 결정: **D1 뒤로가기 iOS형 chevron-back**, **D2 색 채우기 최소화 — 정말 강조할 버튼만 채우고 약한 강조는 테두리·글자만(레드 외 색에도 적용)**, **D7 큰 숫자 40/48 예외 허용**, 나머지 제안 전부 확정.
  적용(b7c0028, 브랜치 design/system-v1): Pretendard 4굵기 탑재 + `components/ui/Text`(fontWeight→굵기별 파일. 새 화면은 react-native Text 대신 이걸 import), 토큰(radius 5단계+continuousCurve, spacing.gutter, textTertiary #6E7277, info/fall/successText, typography.type), 코드모드 `scripts/codemods/design-v1.js`로 93파일 일괄. 남은 것: 헤더 2종 통합 등 → 진단 문서 로드맵.
- **화면별 시안 장치 + 진단 추천안 B 시안 1차(2026-10-08, 브랜치 design/mode-v2)** — 위 "화면별 디자인 시안 비교" 참고. 사용자 비교·채택 대기.
- **사용성·미감 진단(2026-10-08, 코드 변경 없음)**: 아티팩트 「타비 사용성·미감 진단」 https://claude.ai/artifact/CrS4bsr6Twqx7J3zud9oGb , 원본 `docs/ux-audit.html`. 근거 screenshots/v006 52장. 발견 34건·대안 71개, 로드맵 6묶음(뼈대 통일 → 빈 상태 → 홈 재구성 → 목록·카드 → 지도 → 다듬기). **사용자 대안 선택 대기.**

## 과거 시안 기록(2026-11-07에 전부 삭제)

- 여러 디자인안을 코드에 함께 두고 실기기에서 바로 바꿔 비교한다. **전역 모드가 아니라 화면 단위** — 화면마다 시안 개수가 다르고(홈 2개, 공지사항은 완성이라 0개), 시안이 2개 이상인 화면에서만 **우상단(헤더 아래) 플로팅 버튼**(`components/DesignVariantPicker`, 글자 A/B…)이 나타나 펼쳐서 고른다. 개발 빌드 전용(배포 빌드에선 항상 A).
- 사용: 화면/컨테이너에서 `const v = useScreenVariant("화면key", ["현재", "시안 이름", ...])` → 0=A(현재), 1=B… 고른 값은 화면 key별로 AsyncStorage 저장.
- 규칙: **A(0) = 현재 디자인, A 코드는 수정하지 않는다**(언제든 되돌아갈 수 있게). 큰 차이는 `*.view.v2.tsx` 별도 파일, 작은 차이는 분기. 공용 컴포넌트엔 기본값이 기존 동작인 선택 prop만 추가. 채택되면 그 시안을 A로 승격하고 나머지 분기 삭제.
- 탭바 숨김 같은 네비게이터 수준 시안은 `MainTabNavigator`의 `TABBAR_HIDE_VARIANT`(화면 route → 시안 key) 방식.
- 스크린샷은 같은 화면 A/B를 나란히 찍어 버전 폴더에 남긴다(예: v007).
- 등록된 시안(2026-10-08): home(현재/상황별 홈), search.category(현재/행 목록 + 아이콘), translate.select·text·voice·image(헤더 제목 + 언어 바), weather·exchange(헤더 제목), community.postCreate·review.write·schedule.edit(탭바 숨김).
  + (2026-10-08 2차) search.hub(B 컬러 아이콘 / C 컬러 카드 2열), search.category C(행 목록 + 컬러 아이콘), settings B(컬러 아이콘 행, 로그아웃 빨강 해제), schedule B(여행 없음: 인기 도시 카드 → 그 도시로 만들기 시트 바로 열림).
  + (3차) home C 도시 매거진(view.v3 — 여행 도시 사진 풀블리드+시트) / D 위젯 대시보드(view.v4 — 벤토 위젯), 공용 props `screens/home/homeVariantShared.ts`. search.detail B 지도 중심(view.v2) / C 요약 카드+탭+하단 고정 [저장][길찾기](view.v3), 길찾기·공유·주소복사 `screens/search/utils/placeActions.ts`, 날씨 코드→아이콘 `domain/weather.ts`.
  + (4차) 홈 B·C·D 섹션(타비 PICK·실시간 타비톡)을 시안별로 따로(`screens/home/components/sections/`), trip.create B 사진 카드+빠른 기간 / C 지역별 목록+안내형 달력(AddTripModal — 모달 안에도 시안 버튼), schedule.trip B Day 탭+타임라인 / C 지도 크게+아래 목록(여행 있음/없음 key 분리), schedule.edit C 장소(POI) 눌러 고르기 / D 추천 장소 바로 추가.
  + (5차, 2026-11-05) **토스형** — 사용자가 정한 추구 가치(단순화·디자인 일관성 최고, 중요한 정보에만 색, 불필요한 단어 제거, 상호작용 마감). 분석·규칙 `docs/toss-design-analysis.md`, 공용 부품 `components/kit`(Press·FadeUp·Page·Card·ListRow·Asset·PlaceAsset·Button·BottomCTA·Segment·Top·SubTop·Title). 시안: home E, schedule C, schedule.trip D, trip.create D, search.hub D, search.category D, search.detail D, settings C, community B. 토스형 화면은 kit 조합으로만 만든다. 토스 UI Kit·폰트·그래픽은 라이선스상 사용 불가(원칙·구조만 참고), 색은 타비 레드·자체 회색. 아직 안 입힌 곳: 일정 편집(E 검색 중심이 가장 가까움), 번역·날씨·환율 등 하위 화면.
  ⚠️ react-native-maps를 스크롤 안에 넣을 때 `initialRegion`은 첫 배치에서 무시될 수 있음 → `region` 사용. kit `Card`는 paddingVertical이 있어 안쪽 여백은 `padding` 대신 paddingVertical로 덮어쓸 것.
  + (6차, 2026-11-05) **믹스형** — 사용자: "토스형은 잘했지만 타비는 정보+커뮤니티 앱이고, 화면이 획일화돼 구분이 안 감". 탭 성격별로 참고 앱을 나눔(`docs/reference-apps-analysis.md`): 홈·검색·장소=에어비앤비(`components/mix`), 타비톡=당근(CommunityScreen.view.mix), 일정=지도 앱+Wanderlog(Schedule.mix, 지도 전체+끌어올리는 시트), 여행 만들기·설정 등 도구=토스 유지. 공유 기초: Pretendard, 타비 레드, 글자 색, Press 반응, 문구 규칙. 시안 번호: home F, search.hub E, search.category E, search.detail E, community C, schedule.trip E, schedule D. 약점: 사진 없는 장소 목록(Place Photos 연동 여부 사용자 결정 대기).
  ⚠️ 지도 커스텀 뷰 마커는 반드시 `components/NumberMarker`(`NumberMarker`/`SettledMarker`) 사용 — `tracksViewChanges` 기본값이면 핀이 깜빡이고 멈춘 화면도 계속 다시 그림(87초 2,322프레임 → 수정 후 95초 19프레임). 깜빡임은 screencap으로 안 보임, `dumpsys gfxinfo`의 Total frames rendered 증가량으로 측정. PanResponder·useMemo 안에서 화면 크기 값을 쓸 땐 ref로(처음 값 0에 묶임). `kit Press`의 flex·% 크기는 style이 아니라 outerStyle.
  + (7차, 2026-11-05) **공용 기초 통일** — 사용자: "방향은 좋은데 색감·아이콘·글자크기 통일감이 없어". `styles/foundation.ts`가 단일 출처: 색 `ui`(확정 토큰 colors 그대로), 글자 `text` t1~t8(t3 화면 제목, t4 섹션, t5 항목 제목 16, t6 본문 15, t7 보조 13, t8 라벨 12), 아이콘 `iconSize` s16/m20/l24/xl32(기본 outline, 선택만 채움), 모서리 `corner`(카드·시트 lg, 버튼·칸·썸네일 md, 칩·아바타 full), 그림자 `float`. `kit`·`mix`의 값은 전부 여기서 온 별칭 — **kit·mix·믹스형 화면에 숫자·색을 직접 쓰지 말 것**. 공용 부품 추가: kit `Chip`, `Button variant="line"`, mix `ToolButton`, `MoreLink`, `PhotoCardSkeleton`, `StatusCover`(상단 바 없는 스크롤 화면은 필수 — 없으면 내용이 시계와 겹침).
  + (8차, 2026-11-05) **토스 강하게** — 토스 느낌이 강한 디자인 + 믹스 레이아웃. 회색 카드 버전("믹스 + 토스")은 사용자가 "칙칙한 화면 만들기 대회"라고 해서 전부 지우고 새로 만듦. ⚠️ **색 규칙(최종, 2026-11-05)**: 색을 줄이라는 건 회색 면으로 덮으라는 뜻이 아님 — 페이지·카드는 흰색. 아이콘은 **설정 탭처럼 연한 회색 칸(kit `Asset`) + 글리프**, 파스텔 칸 금지. 글리프 색은 종류를 구분하는 것(도구, 장소 카테고리, 검색 타일)에만, 타비톡 메시지·하트·지난 여행 시계처럼 구분이 필요 없는 건 무채색. 사진 없는 큰 카드 자리는 얇은 테두리 + 색 아이콘. 레시피: 흰 바탕, 큰 제목 t2, 구역은 여백으로 나눔, 믹스 배치(검색 알약, 카테고리 바, 가로 사진 카드, 지도+시트). 부품: mix `ToolButton`, `CategoryBar colored`, kit `Top background`. 시안: home G(HomeScreen.view.tossmix), search.hub F, search.category F, search.detail F, community D, schedule(여행 없음) E. 여행 있는 일정은 믹스형 지도+시트 유지. `ui.ink`는 #191C20(#2F2F31이 회색으로 보였음). "시안은 일단 최대한 냅둬" — 다른 시안 삭제·승격 금지. 설정 토스형은 사용자가 좋다고 해 그대로(회색 바탕 유지). 끌어올리는 시트는 `components/mix/SnapSheet` 공용(일정·장소 상세) — 상세는 지도 전체 + 시트로 바꿔 지도 조작·시트 이동 가능.
  **APK에서 시안**: `useScreenVariant`는 `VARIANTS_ENABLED`(개발 빌드 또는 `EXPO_PUBLIC_DESIGN_PICKER=1`)일 때만 동작. eas.json preview 프로필에 켜 둠 — 없으면 APK는 항상 A(옛 디자인). preview는 고른 적 없으면 최신 시안(토스 강하게 > 믹스형 > 토스형)으로 시작. production은 꺼져 있으므로 출시 전 채택 시안을 A로 승격할 것. 시안 관련 조건에 __DEV__를 직접 쓰지 말고 VARIANTS_ENABLED 사용(MainTabNavigator 탭바 숨김에 남아 있던 적 있음). 플래그 확인: EXPO_PUBLIC_DESIGN_PICKER=1 npx expo export --no-bytecode --no-minify 후 번들에서 VARIANTS_ENABLED 값 확인.
- ⚠️ 시안 작업 함정: `require()` 이미지에 absoluteFill만 주면 원본 크기로 그려짐 → width/height 100% 명시. react-native-maps `liteMode`는 delta 무시(도시 전체) + 구글 툴바 → 일반 MapView에 조작 끄기. 원래 줄바꿈이 섞인 파일(SettingsSection 등)은 sed -i/autocrlf로 전체 diff가 생김 → 원본 바이트에 패치 적용.
- **카테고리 톤 `styles/tones.ts`**: 종류 구분용 색(아이콘·연한 배경 전용, 버튼 강조 아님). `CATEGORY_TONE`으로 장소 카테고리→색 단일 출처. 타비톡 보드 색과 같은 계열 — 탭마다 회색/컬러로 결이 갈리던 문제(사용자 "넘 회색빛") 대응.
- 사용자 지시(2026-10-08): **화면 훑다가 아이디어 있으면 바로바로 디자인 분기 만들기**(묻지 말고 시안으로 추가 → 보고).
