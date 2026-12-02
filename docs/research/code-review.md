# 코드 리뷰·최적화 제안

오토파일럿 관리자가 화면 하나씩 읽고 적는 곳. **결재 전에는 코드를 바꾸지 않는다** — 사용자가 승인한 항목만 작업으로 만든다.
항목: 위치 → 문제 → 제안 → 영향(크다/작다). 처리되면 줄을 지우고 HISTORY.md에 남긴다.

## 홈 (2026-12-02)

1. **안 쓰는 카테고리 4개를 홈에서 미리 받음** — `screens/home/components/sections/shared.tsx` `useTaviPick`
   - 문제: 카테고리 바가 홈에서 빠졌는데(지금은 "전체"만 보임) `prefetchPlaces`가 관광·맛집·카페·쇼핑 첫 페이지를 매번 같이 받음. 홈 첫 진입에 places 요청 5개(콜드스타트 서버엔 부담), 실제로 쓰는 건 1개.
   - 제안: `useTaviPick`에서 카테고리 상태·prefetch를 빼고 "전체" 한 번만. 검색 탭 카테고리 화면은 지역 필터가 달라 이 캐시를 그대로 못 씀(키에 region=여행 도시).
   - 영향: 크다(첫 화면 요청 수 5 → 1).
2. **안 쓰는 import 3개** — `screens/home/HomeScreen.view.tsx`의 `MoreRow`, `PlaceAsset`, `CategoryBar`. 그리고 빈 파일 `screens/home/HomeScreen.styles.ts`(0줄, 아무도 import 안 함).
   - 제안: 지움. 영향: 작다(번들·읽기).
3. **시안 시절 구조가 남음** — `screens/home/components/sections/shared.tsx` 머리 주석 "홈 시안 B·C·D…"(시안은 2026-11-07 전부 삭제), `PICK_CATEGORIES`·`PLACE_CATEGORY_LABEL`·`PLACE_CATEGORY_ICON`·`PlaceThumb`는 이제 아무 데도 안 씀. `timeAgo`만 타비톡이 홈 폴더에서 가져다 씀.
   - 제안: `useTaviPick`·`useLatestTalk`는 `screens/home/hooks/`로, `timeAgo`는 `utils/`로 옮기고 나머지는 지움. 홈 뷰의 `CATEGORY_LABEL`도 같은 표가 두 벌이라 하나로.
   - 영향: 작다(구조 정리, 동작 같음).
4. **환율 실패가 "—"로만 보임** — `screens/home/hooks/useExchangeRate.ts`
   - 문제: 날씨는 `failed`로 "불러오지 못했어요"를 보여 주는데 환율은 실패해도 계속 "—" + "오늘 환율". `res.ok`도 안 봄.
   - 제안: 날씨와 같게 `failed` 상태 추가. 홈과 환율 상세가 각각 같은 요청을 다시 함 → 모듈 캐시 한 칸(같은 날이면 재사용).
   - 영향: 중간(외부 API 실패 시 안내, 요청 1개 절약).
5. **같은 계산 두 번** — `HomeScreen.container.tsx`에서 `getTripPhase(activeTrip)`를 두 번 부름(오늘 일정 고를 때·props). 한 번 계산해 같이 씀. 영향: 작다.
