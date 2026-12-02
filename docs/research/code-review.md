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

## 설정·번역·홈 상세 화면 (2026-12-02, 오토파일럿 4회차)

코드 경로를 따라가 확인(실기기 재현은 안 함). 1번은 서버 브랜치 `autopilot/users-auth`로 고쳐 결재 대기.
1. **[보안] 회원 정보 API에 본인 확인 없음** — 서버 `routes/users.js` GET·PATCH `/:userId`, `routes/profiles.js` PATCH `/:userId`. 토큰 검사가 없고 users.id가 순번이라 누구나 전 회원 이메일·전화번호 조회·변경 가능. → 고침(requireAuth + 본인만). 남은 것: `POST /profiles/upload-url`(앱 `useProfileUpload`가 토큰을 안 보냄 → 앱 다음 빌드 때 같이), `POST /users/images`(인증 없음, 앱에서 쓰는지 확인 필요).
2. **회원 탈퇴가 실제로는 아무것도 안 지움** — 앱 `AuthContext.deleteAccount`가 `DELETE /users/:id`를 부르는데 서버에 그 경로가 없음(404를 삼키고 로그아웃만). 스토어 정책상 삭제 필요 → 무엇을 지울지 사용자 결정 대기.
3. **음성 번역: 녹음 중 뒤로 가면 마이크가 계속 켜짐** — `screens/home/translation/VoiceTranslationScreen.tsx:39-74` 정리 effect 없음 → 다시 들어오면 "녹음을 시작할 수 없어요". 제안: ref + 언마운트 때 stopAndUnloadAsync.
4. **날씨 상세: 실패하면 스피너가 끝없이, 칩을 빨리 바꾸면 이전 도시 날씨가 뜸** — `WeatherDetailScreen.tsx:74-110`. 제안: 오류 상태 + 다시 시도, alive 플래그.
5. **환율 상세: 실패하면 스피너가 끝없이** — `ExchangeRateDetailScreen.tsx:35`, `hooks/useExchangeRate.ts:31`(res.ok 안 봄). 홈 쪽은 #19 브랜치에서 고침, 상세는 남음.
6. **알림 설정이 실제로 아무것도 안 바꿈** — `services/notifications.ts:41`의 `POST /users/:id/push-token`이 서버에 없음(404 삼킴), 토글은 기기 저장소에만. 제안: 서버 경로 추가 전까진 "준비 중" 표시.
7. **공지사항: 서버 실패·0건이면 가짜 공지("이용약관 개정 안내")가 보임** — `screens/settings/NoticeScreen.tsx:52-54` MOCK_NOTICES. 눌러도 "내용을 불러올 수 없어요". 제안: 가짜 공지 삭제, 오류·빈 상태.
8. **프로필 저장 실패 시 반응 없음, Hooks 규칙 위반** — `ProfileEditScreen.container.tsx:12`(useState 전에 return null), `:47-50`(try/catch·저장 중 표시 없음).
9. **번역 결과에 `&#39;`·`&quot;`가 섞임** — 서버 `routes/translation.js` Google 번역 기본 format이 html. 제안: `format: "text"`(서버).
10. **이미지 번역: 언어 바꾸면 이전 원문이 남음, 원본 크기 그대로 업로드** — `ImageTranslationScreen.tsx:30,77`. 제안: 원문도 지우기, quality 0.7.
11. **갈 수 없는 화면** — `TravelInfoScreen.*`(어디서도 이동 안 함, Detail 라우트가 자기 자신), 지울지 결정 필요.
12. **작은 것** — 하드코딩 색(EmergencyContacts·TranslationSelect·domain/weather), 날씨 코드표가 `domain/weather.ts`와 상세 화면에 따로(80~82를 한쪽은 '뇌우' 한쪽은 '소나기'), 번역 화면 안 쓰는 스타일, `TextTranslationScreen` 폭 320/308 고정, RN `Clipboard`(deprecated → expo-clipboard).

## 인증·즐겨찾기 (2026-12-02, 오토파일럿 4회차)

코드로 확인. 1~5는 서버 `autopilot/auth-hardening` + 앱 `autopilot/auth-client`로 고쳐 결재 대기.
1. **[보안] 로그인 토큰 가로채기** — 서버 `routes/auth.js` `/session/init`이 아무 redirectUri나 받고, `/session/consume/:id`는 id만 알면 결과를 가져감 → 허용 목록·10분 만료·secret(지금은 보낼 때만 검사, **새 앱 빌드가 퍼지면 필수로 바꿀 것**).
2. **[보안] refresh 토큰을 API에 씀, 관리자 토큰이 requireAuth를 userId 없이 통과, /auth/refresh가 access·관리자 토큰으로 재발급** → typ(access/refresh), userId 필수.
3. **[보안] 리뷰 작성자 위조** — `POST /places/:id/reviews`가 본문 user_id를 믿음 → 토큰 우선(토큰 없는 요청은 **새 앱 빌드 뒤 거절로 바꿀 것**).
4. **[보안] /bookings 전체 무인증**(앱 안 씀) → 연결 해제.
5. **[보안] 미인증 이메일로 계정 합침** → 카카오 is_email_verified·구글 email_verified일 때만.
6. **[보안] 남은 것** — `/auth/kakao/token`이 토큰의 app_id를 확인 안 함(다른 카카오 앱 토큰으로 로그인), `POST /users/images` 무인증, `/translate/*` 무인증(번역 비용 남용 가능), 로그아웃해도 서버에서 토큰 무효화 없음, 토큰이 AsyncStorage 평문(SecureStore 권장).
7. **토큰 재발급 경쟁** — `AuthContext.tsx:54-82` 시작 때 백그라운드 refresh가 늦게 오면 그사이 다른 계정으로 로그인한 세션을 덮음, 진행 중 refresh 공유 없음, 401 재시도는 여행 생성 한 곳뿐. 제안: 공통 fetch 래퍼(401 → refresh 하나 공유 → 재시도).
8. **즐겨찾기** — 실패 시 요청 전 목록으로 통째 되돌려 연달아 누른 다른 변경까지 사라짐(`FavoritesContext.tsx:75,100,120`), 로그아웃 뒤 이전 사용자 즐겨찾기가 기기에 남아 보임(`:57`).
9. **로그인 버튼 다시 누르면 폴링 두 개** — `KakaoLogin.tsx:29-48` 이전 타이머를 안 지우고 cancelledRef를 되돌림.
- 문제 없음: test-login은 비밀값 없으면 404·timingSafeEqual, favorites·trips·schedules·community 쓰기는 requireAuth + 토큰 userId.
