# 코드 리뷰·최적화 제안

오토파일럿 관리자가 화면 하나씩 읽고 적는 곳. **결재 전에는 코드를 바꾸지 않는다** — 사용자가 승인한 항목만 작업으로 만든다.
항목: 위치 → 문제 → 제안 → 영향(크다/작다). 처리되면 줄을 지우고 HISTORY.md에 남긴다.

**브랜치로 고친 것(2026-12-02, 결재 대기·승인 후 master)**: 홈 1(home-prefetch)·4(exchange-failed), 검색 1(youtuber-cache)·2(detail-double-fetch)·4(city-coords)·7(cleanup-unused),
도메인 1(trip-days-fix)·2(cleanup-unused), 일정·타비톡 1·2·3·4(trip-context-fixes)·5(community-list-race)·6 중 후기 작성 화면(review-compose-loop — 무한 재요청도 같이).
남은 결정: 카테고리 이름 통일(화면마다 '관광'/'관광지' — 어느 글자로 맞출지), 안 쓰는 화면 조각 10개를 지울지.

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

## 검색 탭 (2026-12-02)

1. **유튜버 추천 표를 조건 없이 통째로 받음, 캐시 없음** — `screens/search/hooks/usePlaces.ts:30` `fetchYoutuberPlaces`, `usePlacesInBounds.ts:29`
   - 문제: `youtuber_places`를 where·limit 없이 전부 받은 뒤 앱에서 거름. 지도 영역 조회는 "이 지역 다시 찾기"·검색어 입력(350ms)마다 다시 전부 받음.
   - 제안: 모듈 캐시 한 칸(TTL)으로 한 번만 받거나, 쿼리에 위경도 범위·카테고리 조건. 영향: 크다(표가 커질수록 지도 조회가 느려짐).
2. **장소 상세 첫 진입에 같은 요청 2번, 늦은 응답이 새 응답을 덮을 수 있음** — `usePlaceDetail.ts:103` useEffect + `DetailScreen.container.tsx:37` useFocusEffect
   - 제안: useFocusEffect 하나만 남기고, `usePlaces`처럼 요청 번호로 최신 응답만 반영. 영향: 중간(첫 진입 요청 2 → 1, 리뷰 삭제 직후 화면 깜빡임 방지).
3. **카테고리 이름표가 여러 벌, 편의시설 종류가 앱에 박혀 있음** — `CategoryScreen.view.tsx:22`(CATS·CAT_LABEL 한 파일에 두 벌), `SearchHubScreen.tsx:18`, `components/ReviewCard.tsx:97`(locker·charging 포함), 홈 `HomeScreen.view.tsx:20`·`sections/shared.tsx:26`
   - 문제: "관광"/"관광지"처럼 화면마다 이름이 다름. 편의시설 종류는 서버 `facilityKinds.js`가 단일 출처인데 리뷰 카드에 하드코딩 → 새 종류는 영어 key가 그대로 보임.
   - 제안: `constants/placeCategories.ts` 하나(key·이름·아이콘), 편의시설은 서버 종류 목록 사용. 영향: 중간.
4. **도시 좌표 하드코딩(CITY_META 단일 출처 규칙 위반)** — `FavoritesScreen.tsx:36`(도쿄역), `AnimePilgrimageDetailScreen.tsx:24`(일본 전체), 일정 `ScheduleMap.tsx:74`
   - 제안: `CITY_META[...].center`, 일본 전체는 `constants/cities.ts`에 `JAPAN_REGION`으로. 영향: 중간(과거 같은 원인의 버그 있었음).
5. **지도를 끌 때마다 시트 목록 카드 전부 다시 그림** — `CategoryScreen.container.tsx:81-95`(onRegionChangeComplete=setRegion), `CategoryScreen.view.tsx` PlaceCard(memo 아님)·인라인 renderItem, `FacilityScreen.view.tsx:155-187` 같은 구조
   - 제안: PlaceCard를 memo로, renderItem·keyExtractor·핸들러를 useCallback으로, 목록 시트를 region과 분리. 영향: 중간(저사양 폰에서 지도 끌기 버벅임).
6. **애니 성지 스팟 요청·변환이 두 파일에 따로** — `AnimePilgrimageListScreen.tsx:45`, `AnimePilgrimageDetailScreen.tsx:64`(res.ok 안 봄 → 서버 오류도 "0곳"), `useAnimeTitles.ts`(들어올 때마다 다시 요청)
   - 제안: `useAnimeSpots` 훅 하나 + `useCachedQuery`. 영향: 작다~중간.
7. **빈 파일·안 쓰는 import·스타일** — `components/PlaceCard.tsx`(0바이트, 아무도 import 안 함), `ReviewCard.tsx` import 10개(FlatList·ScrollView·Linking·Button·ImageLightbox 등), SubTop 전환 뒤 남은 `header/backBtn/title` 스타일(Favorites·Conbini·AnimeDetail), `FacilityScreen.view.tsx` `round`. 영향: 작다.
8. **흰색·반투명 검정 하드코딩** — `#FFFFFF`(CategoryScreen·FacilityScreen·DetailScreen view), `rgba(0,0,0,.45/.6)`(DetailScreen) → `colors.textInverse`, scrim 토큰. 영향: 작다.
- 문제 없음: 인증 필요한 호출(리뷰 삭제·신고)엔 Bearer 있음(단 로그아웃 상태 가드 없음), 긴 목록은 전부 FlatList.

## 도메인 로직 (2026-12-02)

1. **여행 일수(totalDays)가 늘 하루 많음** — `domain/tripPhase.ts:20`
   - 원인: 끝 날을 23:59:59.999로 잡고 `Math.round(차이) + 1` → 3일 여행(12/2~12/4)이 4, 당일 여행이 2. 실행해서 확인(TZ=Asia/Seoul).
   - 지금 영향: 일정 화면이 지난 여행일 때 "마지막 날" 고르는 곳 하나뿐이고 `Math.min`으로 잘려서 눈에 안 띔. 앞으로 "N일 중 M일차" 같은 표시에 쓰면 바로 틀림.
   - 같은 함수가 인자로 받은 `today`를 자정으로 바꿔 버림(호출한 쪽 Date가 변함).
   - 제안: 시작·끝 모두 자정으로 두고 `round(차이)+1`, today는 복사해서 씀. 영향: 작다(지금) / 잠재 버그.
2. **안 쓰는 도메인 파일** — `domain/booking.ts`(빈 파일), `domain/trip.ts`(`isActiveTrip`, 아무도 안 씀, TripContext의 Trip과 다른 모양), `hooks/useScheduleDays.ts`·`hooks/useScheduleMap.ts`(아무도 import 안 함 — 일정 화면은 `groupSchedulesByDay`를 쓰지 않고 같은 코드를 컨테이너에 다시 씀, `SchedulingScreen.container.tsx:80`).
   - 제안: 일정 컨테이너가 `groupSchedulesByDay`를 쓰게 하고 나머지는 지움. 영향: 작다.

## 일정·타비톡 (2026-12-02)

버그 1~4는 브랜치 `autopilot/trip-context-fixes`로 고쳐 결재 대기(위 검색 1번은 `autopilot/youtuber-cache`).
1. **보던 여행을 지워도 다음 여행을 안 부름, 다른 여행을 지우면 보던 일정이 비워짐** — `contexts/TripContext.tsx` deleteTrip(setState updater 안에서 판단). 같은 원인: reorderSchedules 실패 시 []로 되돌릴 수 있음. → 고침
2. **일정 수정·삭제 실패를 삼킴** — updateSchedule/deleteSchedule catch에서 throw 안 함 → 편집 화면 실패 알림이 안 뜸. → 고침
3. **앱 시작 때 여행 상세 요청 두 개가 경주** — `loadTripFull`(캐시 여행 A·새로 고른 B 동시 요청)에 요청 번호 확인 없음 → 늦게 온 A가 끝난 여행을 다시 활성으로. 제안: 요청 번호 ref. 영향: 중간(남음)
4. **댓글 삭제해도 화면에 남음** — `TaviTalkPostDetailContainer.tsx` → 고침
5. **커뮤니티 "더 보기"와 새로고침이 겹치면 옛 목록으로 덮음** — `CommunityContext.tsx` loadMorePosts가 만들 때의 목록 기준, `res.ok` 확인 없음, 실패해도 hasMore 그대로라 계속 재요청. 제안: 카테고리별 요청 번호 + `setState(prev => …)`. 영향: 중간(남음)
6. **서버 오류·401이 "장소 없음"으로 보임** — `TripReviewComposeScreen.tsx:65`, `SchedulingScreen.container.tsx:70` `res.ok ? … : []`. 제안: 오류 상태 + 다시 시도. 영향: 중간(남음)
7. **아무도 import 안 하는 화면 조각 10개** — schedules `ScheduleList`·`ScheduleCard`·`ScheduleDetailModal`(387줄)·`CalendarFullModal`·`CitySelectModal`·`TripPickerModal`·`hooks/useTripEdit.ts`, community `CommunityTopTabs`·`redesign/TaviTalkPostCreateView`(317줄), `TripEditScreen.view.tsx`(427줄, 타입으로만 쓰임). 안 쓰는 화면을 남겨 둘지는 사용자 결정 → 질문.
8. **작은 것** — 하드코딩 색(`#FFFFFF`, 별점 `#F4B400`, 아바타 색 6개, 딤 `rgba(0,0,0,.4)` 여러 곳 → overlay 토큰), 글 매핑 중복(CommunityContext `mapPosts`·useMyPosts), 댓글을 ScrollView+map으로(댓글 많으면 느림 → FlatList), TripContext 쓰기 요청이 401 때 토큰 갱신·재시도 안 함.

## 공통 Context·훅·유틸 (2026-12-02)

1. **회원 탈퇴가 실제로는 안 되는데 된 것처럼 로그아웃함** — `contexts/AuthContext.tsx:148-176` `deleteAccount`
   - 원인: 서버에 `DELETE /users/:userId`가 없음(`TripJapan_Server/routes/users.js`엔 GET·PATCH뿐) → 항상 404. 앱은 `!response.ok`·catch에서 throw를 주석 처리해 두고("api 연결 후 주석해제") 무조건 `logout()`.
   - 결과: "탈퇴하기" → 로그인 화면으로 가서 탈퇴된 줄 알지만 계정·여행·글이 그대로 남음. 같은 카카오로 다시 들어오면 전부 살아 있음. 설정 화면엔 실패 알림("탈퇴하지 못했어요")이 이미 있는데 안 뜸.
   - 제안: 서버에 인증 확인하는 탈퇴 라우트 추가 + 앱은 실패 시 throw(주석 해제). 영향: 크다(개인정보·스토어 계정 삭제 정책).
2. **(서버) 프로필·유저 수정에 인증 확인이 없음** — `TripJapan_Server/routes/users.js:46` `PATCH /users/:userId`, `routes/profiles.js:31` `PATCH /profiles/:userId`
   - 문제: 앱은 Bearer를 보내지만 서버가 토큰을 안 봄 → 아무나 남의 userId로 이메일·전화·닉네임·프로필 사진을 바꿀 수 있음.
   - 제안: 토큰의 userId와 `:userId`가 같을 때만 허용. 영향: 크다(보안).
3. **늦게 온 경로가 지금 Day의 경로를 덮음** — `hooks/useRouteInfo.ts:63-172`
   - 문제: 요청 취소·최신 확인이 없음. 일정 화면에서 Day1(요청 중) → Day2(캐시 있음)로 넘기면 Day2가 먼저 보였다가 Day1 응답이 와서 Day2 화면에 Day1 선·구간 시간이 그려짐. 캐시 없는 Day로 넘길 땐 새 응답 전까지 이전 Day 구간이 남아 일정 카드 사이 시간이 어긋나 보임.
   - 제안: effect에 `let alive = true` + cleanup에서 false, 결과 반영 전 확인. key가 바뀌면 먼저 `setRouteInfo(null)`.
   - 같이: 대중교통 분기(`fetchSegment`·transit, 약 60줄)는 2026-10 토글 제거 후 아무도 안 씀(세 곳 모두 "walking") → 지움. 영향: 중간.
4. **여행 만들기 달력의 "오늘"이 새벽엔 어제** — `screens/schedules/components/AddTripModal.tsx:28` (공통 날짜 유틸 `utils/date.ts`가 빈 파일이라 여기서 찾음)
   - 원인: `new Date().toISOString()`은 UTC 날짜 → 한국 0~9시엔 어제가 `minDate`가 되어 어제 시작 여행을 만들 수 있음. 모듈 최상단 상수라 앱을 켠 채 자정을 넘기면 하루 늦은 날짜로 고정.
   - 제안: 컴포넌트 안에서 로컬 날짜로(`domain/scheduleStatus.ts`의 `ymd`를 꺼내 공용으로). 영향: 작다~중간.
5. **사용자 정보를 매 렌더 로그로 찍음** — `AuthContext.tsx:146` `console.log("user:", user)`(이메일·전화 포함), `:187`·`:199` `updateProfile`의 payload·응답 로그. 제안: 지움. 영향: 작다(로그·성능).
6. **로그아웃 직후 늦게 온 토큰 갱신이 토큰을 되살림** — `AuthContext.tsx:54-82` `refreshAccessToken`
   - 문제: 시작할 때 백그라운드 갱신은 콜드스타트면 30~60초 걸림. 그사이 로그아웃(또는 다른 계정으로 로그인)하면 응답이 와서 `accessToken`을 옛 계정 토큰으로 씀 → user는 없는데 토큰은 있거나, B 계정 화면에 A 토큰.
   - 제안: 시작 시 읽은 refreshToken이 반영 직전에도 저장값과 같을 때만 반영(또는 세대 번호 ref). 영향: 작다(드묾).
7. **토스트 하나 띄울 때마다 useToast 쓰는 화면 전부 다시 그림** — `contexts/ToastContext.tsx:58` `value={{ showToast }}`
   - 문제: 토스트가 message·type 상태를 같은 Provider에 둬서 띄울 때마다 새 value 객체 → 소비처 10곳 재렌더. AuthContext value·함수도 메모 안 됨(`:239`, 영향은 더 작음).
   - 제안: `useMemo(() => ({ showToast }), [showToast])`. 같이: `#2E7D32`·`#fff`·`#000` 하드코딩 → `colors.success`·`textInverse` 등 토큰. 영향: 작다.
8. **useCachedQuery도 늦은 응답이 새 key를 덮을 수 있음** — `hooks/useCachedQuery.ts:35-57`
   - 지금은 쓰는 곳이 `useFacilityKinds`(고정 key) 하나라 안 드러남. key가 바뀌는 곳에 쓰면 A 응답이 B 화면에 들어가고 B 로딩도 꺼짐. 제안: 요청 번호 ref로 최신만 반영. `invalidateCachedQuery`는 아무도 안 씀. 영향: 작다(잠재).
9. **아무도 안 쓰는 파일** — `contexts/UIContext.tsx`+`hooks/useModal.ts`(유일한 사용처 `ScheduleDetailModal`이 이미 안 쓰이는 조각 → App.tsx의 `UIProvider`도 빼면 됨, `openScheduleCreate`는 open·setPayload·setVisible을 세 번 중복 호출), `hooks/useAsyncState.ts`, `hooks/useDebounce.ts`, `hooks/useColorScheme(.web).ts`, `utils/date.ts`(0줄), `utils/pickImage.ts`(SDK 54에서 deprecated인 `MediaTypeOptions`), `utils/getPublicUrl.ts`, `utils/authEnv.ts`(`services/notifications.ts`가 다른 방식으로 자체 `isExpoGo`를 씀), App.tsx의 빈 `<>`. `hooks/useScheduleDays`·`useScheduleMap`은 이미 지워짐.
   - 제안: 지움(CLAUDE.md "전역 상태" 줄에서 UI도 뺌). 영향: 작다.
- 문제 없음: `koreanize`(시간 제한·서버 응답 순서대로 매칭, 한 번에 최대 18문장 < 서버 30), `weatherApi`(res.ok·시간 제한), `useMyLocation`(한 번만 받고 언마운트 확인, 위치 감시 없음), `ErrorBoundary`(대체 화면이 Provider 밖에서도 됨), `SaveButton`, 인증 필요한 호출(updateProfile·deleteAccount)엔 Bearer 있음.
