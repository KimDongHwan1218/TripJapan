# 코드 리뷰·최적화 제안

오토파일럿 관리자가 화면 하나씩 읽고 적는 곳. **결재 전에는 코드를 바꾸지 않는다** — 사용자가 승인한 항목만 작업으로 만든다.
항목: 위치 → 문제 → 제안 → 영향(크다/작다). 처리되면 줄을 지우고 HISTORY.md에 남긴다.

**브랜치로 고친 것(2026-12-02, 결재 대기·승인 후 master)**: 홈 1(home-prefetch)·4(exchange-failed), 검색 1(youtuber-cache)·2(detail-double-fetch)·4(city-coords)·7(cleanup-unused),
도메인 1(trip-days-fix)·2(cleanup-unused), 일정·타비톡 1·2·3·4(trip-context-fixes)·5(community-list-race)·6 중 후기 작성 화면(review-compose-loop — 무한 재요청도 같이).
결정(2026-12-02 사용자): 카테고리 이름은 '관광'으로 통일, 항공·호텔과 안 쓰는 옛 화면 조각은 전부 삭제 → 브랜치 autopilot/remove-unused.

## 서버 테스트 75차에서 본 의심점 (2026-12-26 16:34 KST 오토파일럿, 결재 #829, routes/auth.js)
1. auth.js:36 → auth_providers 조회 오류를 안 봐서 DB가 잠깐 실패하면 새 users 행 — 같은 사람 계정 두 개. 영향 중간. → #830 auth-dup-account로 고침(같은 이메일 여럿 PGRST116은 예전대로 새 계정)
2. auth.js:59-76 → users insert 뒤 profiles insert 실패해도 users 안 지움 — 로그인 때마다 고아 행. 영향 중간. → #830으로 고침
3. auth.js:491 + utils/withdrawUser.js:67 → isWithdrawn 조회 오류면 false, DB 장애 중 탈퇴 계정도 refresh. 영향 작다. → #830으로 고침(refresh 500)
4. auth.js:262·401 → 콜백 실패 500 detail에 DB 오류·구글 응답 본문 노출. 영향 작다.
5. auth.js:430 → google/token이 id 토큰을 access_token 칸에 저장, 탈퇴 때 users.js:134 revoke 실패 가능(앱은 이 경로 안 씀). 영향 작다.
6. auth.js:418 → tokeninfo 400이면 401이 아니라 400 '요청 형식'. 영향 작다.
7. auth.js:446 → test-login secret을 String()으로 비교해 배열도 통과, 467-470 profile 없어도 200. 영향 작다.
8. auth.js:89 → provider access_token update 오류 무시. 영향 작다.
9. auth.js:365 vs 430 → email_verified 기준이 true만 vs 문자열 "true"도. 영향 작다.

## 테스트 92차에서 본 의심점 (2026-12-26 16:34 KST 오토파일럿, 결재 #822 — 1·2는 #824 autopilot/t92-fixes로 고침, 3~5는 문제 아님)
1. utils/koreanize.ts:46 → 번역 받는 중인 글자를 두 번째 호출이 안 기다림, 같은 장소 연달아 고르면 주소 ""·이름 일본어 → 진행 중 Promise 공유. 영향 작다.
2. screens/community/hooks/useEventBoards.ts:24 → 서버 500을 빈 목록으로 보고 캐시를 []로 덮음 → !ok면 캐시 유지. 영향 작다.
3. useEventBoards.ts:49,52 → ends_at이 날짜만이면 UTC 자정, 한국 폰에서 마감일 오전 9시부터 '오늘 마감' 사라짐 → 날짜만이면 현지 그날 끝. 영향 작다. → 문제 아님: ends_at은 timestamptz(관리자 toISOString)라 시각이 붙어 옴, 서버 isEventOpen과 같은 시각.
4. utils/authFetch.ts:28 → refresh() reject면 401 응답 대신 예외. → 문제 아님: refreshOnce·noRefresh는 reject 안 하고 null(→401 반환).
5. screens/community/hooks/useMyPosts.ts:15 → 로그아웃(userId undefined) 뒤 이전 사람 글 목록 남음. → 문제 아님: 로그아웃하면 RootStack이 MainTabs를 통째로 뺌.
- 합칠 때: #822 t92/koreanize92.test.ts '받는 중인 글자는…'이 #824 새 동작과 부딪힘 → 함께 합칠 때 그 테스트를 새 동작에 맞춤.

## 2026-12-26 16:34 회차 — 디자인 깎기 제안
- 시트 뒤 어두운 색 `rgba(0,0,0,0.4)`가 TimeSheet 등 3곳에 하드코딩 — 맞는 토큰이 없음 → `colors.backdrop` 토큰을 만들어 한꺼번에(#820 작업자 제안). 영향 작다.
- design-tokens-baseline.json은 깎기 브랜치들을 합친 뒤 `--write-baseline` 한 번(브랜치마다 고치면 충돌).
- screens/home/components/sections/shared.tsx `PlaceThumb` 안 씀(기본 아이콘 22도 정해진 크기 밖)·머리 주석의 '시안 B·C·D'는 없는 시안 → 지우기 제안(#823 작업자). 영향 작다.
- 일정 편집 장소 찾기(#827 뒤): hardcoded-colors 합친 뒤 menuText를 text.t5+medium으로(위반 →0). 지도 카드 '시간'·'추가'와 이름 바꾸기 '닫기'·'저장'을 kit Button(weak/fill)으로, 닫기 X(32×40, hitSlop으로 44)를 44 아이콘 버튼으로 — 모양이 조금 바뀌어 결정 필요.
- docs/DESIGN.md 위젯 규칙 충돌: '대시보드 위젯은 테두리 없이 연한 면' vs '홈 위젯은 회색 칸+색 아이콘', 실제 홈 작은 칸은 테두리 칸 → 사용자 결정 필요.

## 2026-12-26 15:34 회차 — 공통 컴포넌트·utils·services

범위: 앱 origin/master 244196c의 `components/`(Header·StripBanner·kit·ui·mix·express·SaveButton·ErrorBoundary 등), `utils/`, `services/`(community·notifications·stripBanners). 코드만 읽음, 실기기 미확인.
뺀 것(이미 적힘): 띠배너 바깥 주소 열기 실패(12-25 16:34 7), 띠 종류 두 벌(같은 회차 8), useCachedQuery 만료 없음(14:34 6), axios 두 벌, koreanize 빈 값·자르기(73·45차), PlaceAsset photoUrl(54차), 안 쓰는 파일 ExploreSwitch·ui/IconButton·ui/Skeleton·GoogleMapsIcon.
1~3번은 브랜치로 고침(결재 대기): 1 → autopilot/upload-put-timeout(05134b4), 2 → autopilot/push-token-timeout(1bd21e7), 3 → autopilot/strip-banner-https(0db9b42).

1. **[중간, 고침]** 사진 올리기 저장소 PUT에 시간 제한 없음 — `utils/uploadPhoto.ts:44`. Supabase 주소라 `fetchTimeout.ts:24`(우리 서버만 90초)가 안 걸리고 안드로이드 fetch는 제한 0 → 망이 멈추면 글쓰기·리뷰·프로필이 '올리는 중'에서 안 끝남. → AbortController 90초, 넘으면 `UPLOAD_FAILED_MESSAGE`.
2. **[중간, 고침]** 알림 폰 토큰 받기(`getExpoPushTokenAsync`)에 시간 제한 없음 — `services/notifications.ts:63-65`, 등록·해제를 한 줄로 세운 `serial`(`:45-50`) 안. 멈추면 로그아웃 해제(`AuthContext.tsx:179`)·알림 끄기(`NotificationSettingsScreen.tsx:110`) DELETE가 영영 안 나가고 `savePendingUnregister`도 안 남아 로그아웃한 폰으로 이전 계정 알림. → 20초 제한.
3. **[낮음, 고침]** 서버 띠배너 사진을 `/^https?:/`만 보고 씀 — `services/stripBanners.ts:39`. http(안드로이드 평문 차단)·공백·더미·위키미디어 403 → `photoUrl`로 거르고 `imgSrc`.
4. **[중간]** Supabase 클라이언트 직접 요청에 시간 제한 없음 — `utils/supabaseClient.ts:4`. `usePlaces.ts:38-52` `loadYoutuberRows`가 끝나지 않는 Promise를 10분 캐시(그동안 목록 받기 전부 멈춤), `usePlaceDetail.ts:82-88` 유튜버 장소 상세가 '불러오는 중'으로 남음. 제안: `createClient(url, key, { global: { fetch: 시간 제한 fetch } })`, 30초쯤.
5. **[낮음]** ErrorBoundary가 앱 맨 바깥 하나뿐 — `App.tsx:70-86`. 화면 하나 예외에 탭 막대까지 전체 교체, '다시 시도'면 Provider·내비게이션을 처음부터(입력 중 글 사라짐), 오류는 console.error만. 제안: 탭(스택) 단위 경계, 오류 기록은 출시 준비 때 결정.
6. **[낮음]** 아무도 안 부르는 export — kit `Page :115`·`Card :128`·`MoreRow :244`·`FloatButton :359`·`SquareButton :369`·`Title :435`, mix `CategoryBar :45`·`PhotoCardSkeleton :119`·`ToolButton :130`, express `CoverItem`·`CoverCard`·`CoverGrid :108-148`, `utils/format.ts:22 formatDistance`(테스트만). 앞 절 '들어갈 길 없는 화면' 6번의 "지금 스켈레톤은 mix PhotoCardSkeleton"은 틀림(import 0). 제안: 함수와 전용 스타일 함께 삭제(약 170줄), v2에서 살릴 것만.
7. **[낮음]** 탭 공통 헤더 손 숫자 — `components/Header/TabHeader.tsx:16`(높이 58)·`:30`(20)·`:35`(16)·`:37`(로고 22). → 확인해 보니 TabHeader 자체를 부르는 곳이 0(TabiLogo만 씀) → autopilot/design-trim-tab-header(5e303ce)에서 지움.

문제없던 것: authFetch 401 한 번 갱신, sessionFetch 읽기 전용, services/community res.ok 확인, 알림 401 갱신·못 지운 토큰 다시 지우기, koreanize 2.5초·inflight, uploadedPhoto, StripBanner 넘김 멈춤·clamp, kit Press, ImageGrid, express 깨짐 상태 key.

### 테스트 89차에서 본 의심점(결재 카드 '화면 테스트 89차', 고치지 않음)
- `components/express/index.tsx:169,249` 사진 격자·줄 칸에 accessibilityRole 없고 라벨이 모두 "사진 글 보기".
- `components/kit/index.tsx:479` Segment 칸에 역할·선택 상태 없음. `:389` Stars에 accessible 없어 안드로이드에서 별이 하나씩 읽힐 수 있음.
- `screens/auth/hooks/useOAuthPolling.ts:73` 5분 타임아웃이면 알림 없이 버튼만 풀림.
- ~~`components/SaveButton.tsx:16` 빠르게 두 번 누르면 toggleFavorite 두 번~~ → 문제 아님: `FavoritesContext.tsx:174`가 `inFlight`로 진행 중인 장소를 막음(테스트는 Context를 목으로 바꿔 못 봄. 관리자 확인).

### 테스트 90차·서버 73·74차에서 본 의심점
- 테스트 91차: `useRecentTranslations.ts:31` 읽기 실패면 최근 번역 덮어씀 → #817, `useScheduleCategories.ts:14,43` retry가 key 바뀌어도 그대로 → #818.
- 서버 74차: `users.js:115-120` 탈퇴 때 소셜 연결·사진 조회 오류 무시 → #815로 고침. 남김: `users.js:65,97` PATCH 빈 본문 200·입력 오류도 500, `trips.js:36` 2026-02-30 통과(DB 22008이 막음), `:58` 로컬/UTC 섞임(Render UTC), `:87,92` PATCH city 검사 없음.
- 고침: `ScheduleMap.tsx:31` 위치 try/catch 없음 → #813, `SortableScheduleList.tsx:222` 끄는 줄 둘째 줄·`:170,187` 손잡이·삭제 접근성 → #800(3c18c55), 서버 `schedules.js:133` trip_day_id null·`:109` reorder 중복 id → #809.
- 남김: `components/ui/Button.tsx:49` 역할 없음(쓰는 곳 0 — 안 쓰는 부품 후보), `RecentPlaces.tsx:13` 지우기 확인 없음(의도일 수 있음, '최근 본 곳' 고르기 #438과 같이), 서버 `schedules.js:71` 마지막 순서 조회 오류면 0번·`:16,26` 소유자 === 형 차이·`favorites.js:89,102` bulk count가 요청 수·`:32` data null이면 500.

## 2026-12-26 14:34 회차 — 공통 Context·훅

범위: 앱 origin/master ca3dded의 `contexts/`(Auth·Trip·Community·Favorites·Toast), `hooks/`(useCachedQuery·useRouteInfo·useHotpepperPhotos·useExploreCity·useRecentPlaces·useReturnToTab·useMyLocation), `services/`(community·notifications·stripBanners), 이들이 쓰는 `utils/authFetch.ts`·`sessionFetch.ts`. 코드만 읽음, 실기기 미확인.
뺀 것(이미 적혀 있음): 탈퇴 기다리는 동안 다시 누르기·프로필 저장 중 로그아웃(10:34 내 정보 1·4), 토스트가 모달에 가림·화면 읽기(12-25 16:34 1·2), `addFavorites` 같은 id 두 번(테스트 78차), 일정 추가 중 여행 바꾸기(12-25 16:34 12), Context value·함수 재생성(12-24 21:34 6~8, 지금은 고쳐져 있음), axios 두 벌(12-24 21:34 9), 커뮤니티 저장본 로그아웃 뒤 남음(24차).
1·2번은 같은 회차에 브랜치로 고침(결재 대기): 1 → autopilot/fav-rollback-account(e844f44), 2 → autopilot/talk-refetch-loading(1896242).

1. **[중간, 고침]** 하트 응답을 기다리는 사이 로그아웃(또는 다른 계정 로그인)하면, 늦게 온 실패의 되돌림이 비운 목록에 이전 사람 장소를 다시 넣고 기기 사본(`@tabi_favorites`)에도 씀 — `contexts/FavoritesContext.tsx:194-198`(하트)·`:218-221`(일괄 `undo`). 다음 사람이 서버 목록을 못 받으면(오프라인·잠든 서버) 그 장소가 보임. → 보낼 때의 user id가 지금과 같을 때만 되돌림.
2. **[중간, 고침]** 니루톡 첫 목록을 받는 중에 다시 들어오면 받던 요청을 버리고 처음부터 다시 받음 — `contexts/CommunityContext.tsx:201-213`. 목록이 비어 있으면 `loading`을 안 보고 `fetchPosts`를 또 불러 요청 번호가 오름 → 저장본 없는 첫 실행에서 잠든 서버를 기다리는 동안 홈↔니루톡(둘 다 `useFocusEffect`로 부름)을 오갈 때마다 기다림이 처음부터. → stale·실패 확인 다음에 `if (cur?.loading) return`.
3. **[낮음]** 만료 토큰 401 → 갱신도 401 → 로그아웃된 경우 `authFailed`가 true로 남아, 다음 사람이 로그인하면 시작 effect와 별도로 `loadTrips({silent:true})`가 한 번 더 나감(같은 목록·상세 두 번) — `contexts/TripContext.tsx:149·158`(세움)·`:486-494`(토큰 바뀌면 다시 받기)·`:530-543`(로그아웃 정리에 `authFailed` 없음). 제안: 로그아웃 정리에 `authFailed.current = false` 한 줄. 화면 영향은 없고 요청만 중복.
4. **[낮음]** 여행 목록 받기가 실패(`tripsState` error)한 뒤 여행을 만들거나 복사하면 `tripsState`가 그대로 error라 기기 저장 effect(`TripContext.tsx:517` `status !== "success"`면 건너뜀)가 다음 성공 전까지 아무것도 안 씀 — `createTrip :299-317`·`copyTrip :319-327`. 다음에 오프라인으로 켜면 방금 만든 여행이 안 보임. 제안: 만들기·복사 성공 때 `tripsState`가 error면 `{status:"success", data: 지금 목록}`으로(목록이 일부뿐일 수 있으니 `syncFailed`도 세워 복귀 때 다시 받기).
5. **[낮음, 잠재]** `invalidateCachedQuery`를 받는 도중에 부르면 늦게 온 응답이 지운 캐시를 다시 채움 — `hooks/useCachedQuery.ts:56`(`cache.set`은 요청 번호 확인 전). 지금 앱에서 invalidate를 부르는 곳은 없고 테스트만 씀. 쓰기 시작할 때(로그아웃·글쓰기 뒤 인기글 등) 모듈 세대 번호를 두고 보낼 때와 같을 때만 `cache.set`.
6. **[낮음]** useCachedQuery 캐시가 앱이 켜져 있는 동안 영영 안 바뀜 — `useCachedQuery.ts:6`(만료 없음), 쓰는 곳 `components/StripBanner/index.tsx:167`(띠배너)·`HotPostsScreen.tsx:78`(인기글)·`useAnimeTitles.ts:23`. 관리자 사이트에서 띠배너를 바꿔도 앱을 껐다 켜기 전엔 옛 띠, 인기글은 당겨서 새로고침 전까지 처음 본 순위. 같은 key를 두 화면이 동시에 열면 요청도 두 번(진행 중 공유 없음). 제안: `options.maxAgeMs`(띠배너·인기글 10분 정도) — 지난 값은 바로 보이고 뒤에서 새로 받기, 진행 중 Promise를 key별로 공유.
7. **[낮음]** 이동 구간(구글 Directions) 실패를 캐시하지 않아 같은 Day를 다시 볼 때마다 다시 요청 — `hooks/useRouteInfo.ts:126-129`(status가 OK 아니면 `show(null)`만)·`:173-176`. ZERO_RESULTS(섬·바다 건너)·좌표 26개 넘는 Day(waypoints 25개 한도 → MAX_WAYPOINTS_EXCEEDED, `:109-111`)는 영영 같은 결과인데 들어올 때마다 유료 호출. 제안: ZERO_RESULTS·MAX_WAYPOINTS_EXCEEDED는 빈 결과로 캐시, 좌표가 27개 이상이면 25개씩 나눠 묻기(또는 요청 안 함).
8. **[낮음]** 모듈 구독 훅 두 개가 첫 읽기(AsyncStorage)보다 먼저 바뀐 값을 읽기 결과로 덮음 — `hooks/useRecentPlaces.ts:23-35`(`clearRecentPlaces`가 load 전에 불리면 cache가 옛 목록으로 돌아감, 기기는 빈 값)·`hooks/useExploreCity.ts:20-25`(`setExploreCity`가 먼저면 `saved`가 옛 도시로; `picked`가 앞서서 지금은 안 보임). 최근 본 곳은 보여 주는 화면이 없어(12-24 들어갈 길 없는 화면 4) 지금 영향 없음. 제안: then 안에서 이미 값이 있으면(cache·saved가 그 사이 정해졌으면) 덮지 않기.

문제없던 것: AuthContext 갱신은 진행 중 Promise 공유·옛 세션 응답 버림·401이면 로그아웃·200인데 토큰 없으면 무시, 로그인·로그아웃이 진행 중 갱신을 비움. `utils/authFetch`는 401 → 갱신 → 갱신 실패면 저장 토큰으로(같으면 원래 401 돌려줌). TripContext 목록·상세는 세션·요청 번호·쓰기 번호로 늦은 응답을 버리고 쓰기는 모두 `withAuth`. 즐겨찾기 GET에 Bearer 있고 받는 중 누른 하트는 기록해 다시 적용. 알림 등록·해제는 한 줄(serial). 띠배너·핫페퍼 사진·Directions는 공개 요청이라 인증 헤더 불필요. Toast·Auth·Trip·Favorites value는 useMemo + ref로 고정(Community는 12-24 7번 그대로). useMyLocation·useHotpepperPhotos·useReturnToTab 정리 함수 있음.

## 2026-12-26 13:34 회차 — 내 정보 하위 화면(공지·알림 설정·약관·비상연락처·고객센터·권한 안내)

범위: 앱 origin/master 8a34a4b의 `screens/settings/NoticeScreen.tsx`·`NoticeDetailScreen.tsx`·`NotificationSettingsScreen.tsx`·`PolicyScreen.tsx`·`EmergencyContactsScreen.tsx`·`SupportScreen.tsx`, `screens/auth/PermissionNoticeScreen.*`. 코드만 읽음, 실기기 미확인.
뺀 것(이미 적혀 있거나 결재 대기 브랜치가 고침): 알림 종류 스위치가 서버에 안 감(12-02 결정 1), 공지 구분선 렌더마다 새 부품·`noticeDateParts`가 화면 파일에(9·10), 공지 상세 캐시 없음·`kitType` 두 이름·`checkOs` 의존성(12-25 9·10), 영사콜센터 번호 두 벌, 고객센터 FAQ 문구. 결재 대기 design-trim 브랜치(12-25)가 고치는 것: 알림 설정 스위치 라벨·손 숫자(`design-trim-notification-settings`), 권한 안내 손 숫자(`design-trim-permission`), 약관 제목 header·손 숫자(`design-trim-policy`), 고객센터 질문 펼침 상태 `expanded`(`design-trim-support`, kit `Press`에 `expanded` 추가).
1번은 같은 회차에 브랜치 autopilot/notice-unmount(46e49fe)로 고침(결재 대기).

1. **[확실]** 공지 목록: 당겨서 새로고침 뒤 바로 뒤로 가면 늦게 온 실패가 다른 화면 위에 "공지사항을 새로 불러오지 못했어요" 토스트 — `NoticeScreen.tsx:56-86`(reqId는 겹친 요청만 거름). 12-02 9번에 적혀 있던 것. → 첫 받기 효과 정리에서 `reqId.current++`.
2. **[중간]** 알림 설정: '앱 푸시 알림'을 켰는데 서버 등록(`registerPushToken`)이 실패(잠든 서버 시간 초과·500·Expo 토큰 오류)해도 스위치는 켜진 채 아무 말 없음 — `NotificationSettingsScreen.tsx:112-116`·`services/notifications.ts:54-88`(`Promise<void>`, 실패는 console.warn만). 앱을 다시 켜면 `syncPushTokenSilently`가 다시 올리긴 함. 제안: `registerPushToken`이 성공 여부를 돌려주고 실패면 토스트 "알림 등록에 실패했어요. 잠시 뒤 다시 켜 주세요". design-trim-notification-settings와 같은 파일이라 그게 먼저.
3. **[낮음]** 알림 설정 경고 줄 접근성 라벨이 늘 "휴대폰 알림 설정 열기" — 다시 물을 수 있을 때(`canAsk`)는 화면 글자가 '허용하기'이고 누르면 권한 창이 뜸 — `NotificationSettingsScreen.tsx:130-135`. 제안: `canAsk ? "알림 허용하기" : "휴대폰 알림 설정 열기"`. design-trim 브랜치도 이 줄은 그대로.
4. **[낮음]** 긴급 연락처 '일본어로 말하기' 줄이 펼쳐졌는지 스크린리더가 모름 — `EmergencyContactsScreen.tsx:79-91`(kit `ListRow`에 접근성 상태를 넘길 길이 없음). 고객센터 질문은 design-trim-support가 `Press expanded`로 고침 → 그게 합쳐진 뒤 `ListRow`에 `expanded`를 넘기는 칸 추가(kit 같은 파일이라 지금 고치면 충돌).
5. **[결정]** 개인정보 처리방침 본문이 옛 이름·옛 경로를 적음 — `PolicyScreen.tsx:73` 문의처 `support@tavi.app`(구 이름 타비 도메인, 고객센터 `SupportScreen.tsx:18`도 같은 주소), `:70` "설정 > 프로필 편집"(탭 이름은 '내 정보'), `:49` 선택 항목 "전화번호"(앱에 전화번호 받는 칸이 있는지 확인 필요). 법적 문구라 사용자 결정 전 그대로(파일 맨 위 주석). data-flow.md 확인 항목과 같이 보면 좋음.
6. **[낮음·디자인]** 공지 목록 'NEW' 배지가 영어 — `NoticeScreen.tsx:147`(라벨은 이미 "새 글"). 국내 앱도 NEW·N을 흔히 써서 디자인 결정으로 둠.
7. **[낮음]** 공지 `Notice.createdAt` 타입이 `string`인데 서버 #778(notices-null-guard)부터 `null`이 올 수 있음 — `NoticeScreen.tsx:21, 37`. 동작은 이미 안전(`noticeDateParts(null)` → null → 목록 날짜 칸 비움·상세 날짜 줄 숨김, 1970년 안 나옴, 테스트 있음). 타입만 `string | null`로 맞추면 됨.

문제없던 것: 공지 상세는 `alive`로 떠난 뒤 상태 안 바꿈·실패/다시 시도·빈 본문 구분. 공지·약관·고객센터·긴급 연락처·권한 안내는 인증 없는 길(공지 GET 공개)이라 헤더 불필요. 약관 연타는 `opening` ref, 로그인 전 "Policy" 이름 그대로 push. 긴급 연락처 전화 실패 시 번호 안내, 일본어 문장은 보여 주기용(의도). 고객센터 메일은 앱 버전·기기·회원 번호 첨부, 메일 앱 없으면 주소 안내. 권한 안내 목록은 실제 요청 권한과 맞음, 폰 뒤로는 루트 화면이라 앱 닫힘(정상). 누름 영역: 줄 목록은 모두 위아래 16 이상 + 글자 줄이라 44 넘음, 알림 스위치는 기본 Switch(48dp).
## 2026-12-26 13:34 회차 — 니루톡 하위 화면(게시판·글 검색·내 글·프로필·인기글)

범위: origin/master 8a34a4b의 `screens/community/` BoardScreen·PostSearchScreen·MyPostsScreen·ProfileScreen·HotPostsScreen과 훅 useMyPosts·useProfile·useEventBoards(+ 쓰는 CommunityContext 일부). 10:34 회차(니루톡 첫 화면·글 상세·글쓰기)와 겹치는 항목, 이미 결재 대기 브랜치가 있는 항목은 뺌. 코드만 읽음, 실기기 미확인.
1~3번은 같은 회차에 브랜치로 고침(결재 대기): 1 → #780 board-refresh-keep-list, 2 → #781 myposts-no-user-guard, 3 → #782 event-dday-nan.

1. **[중간, #780]** 게시판에서 당겨서 새로고침·글 상세에서 돌아온 다시 받기가 한 번 실패하면 보던 글이 통째로 '불러오지 못했어요' 화면으로 바뀜 — `BoardScreen.view.tsx`가 `error`만 봄(Context `fetchPosts`는 실패해도 목록은 둠). → 오류 화면은 글 0개일 때만, 있으면 목록 위 '새로 불러오지 못했어요. 눌러서 다시 시도' 한 줄.
2. **[낮음, #781]** 로그인 안 된 채 '내 글' 다시 받기(포커스·당겨서 새로고침)가 user_id 없는 전체 글 주소로 100개×10쪽을 받고 전부 버림 — `hooks/useMyPosts.ts` 처음 받기 효과만 userId를 검사. 로그아웃 뒤 니루톡 스택에 남은 '내 글'로 돌아올 때. → `fetchMyPosts` 맨 앞에서 검사.
3. **[낮음, #782]** 이벤트 마감일을 못 읽으면 'D-NaN'·'NaN월 NaN일까지' — `hooks/useEventBoards.ts` `eventDday`(NaN 비교가 모두 false)·`eventUntil`. → null.
4. **[낮음, 참고]** 결재 대기 `board-refresh-finally`(#566, onRefresh에 finally)는 사실상 무해한 고침 — `refreshPosts` → `fetchPosts`가 모든 오류를 잡아 던지지 않음. 합쳐도 손해는 없음.
5. **[낮음]** 글 검색(`PostSearchScreen.container.tsx`): 결과가 30개에서 말없이 끊김(더 보기 없음, `PAGE = 30`). 새 검색어를 받는 동안 앞 검색어 결과가 스피너 아래 그대로 보임(요청 번호로 덮어쓰기는 막혀 있음). 제안: 검색어가 바뀌면(같은 검색어 다시 받기 제외) 목록 비우기, 30개 꽉 차면 onEndReached로 다음 쪽.
6. **[낮음]** 프로필(`hooks/useProfile.ts`): 사진은 그 사람 글 60개에서만 고르고 `user_id`로 다시 거르지 않음(useMyPosts는 거름 — 옛 서버가 user_id를 무시했던 전례). 프로필이 보이는 상태에서 '사진 다시 시도'가 실패하면 `failed`만 서고 화면은 아무 변화 없음(뷰는 프로필이 있으면 failed를 안 봄). 제안: `String(p.user_id) === String(userId)` 거르기, 다시 시도 실패는 사진 줄 문구 유지.
7. **[낮음]** 내 글(`MyPostsScreen.view.tsx`): `RefreshControl refreshing={loading}`이라 글 상세에서 돌아올 때마다(포커스 다시 받기) 위에 당김 스피너가 뜸. 제안: 당겨서 새로고침 때만 켜는 refreshing 상태 따로(myposts-refetch와 같은 파일이라 그쪽 결재 뒤).
8. **[낮음]** 인기글(`HotPostsScreen.tsx`): 새로 본 것 없음 — 들어갈 길 없음(#435 결정 대기), 날짜 "1225."(#593 hot-posts-date 결재 대기), 손 숫자 fontSize·ActivityIndicator는 디자인 시스템 브랜치 몫.

문제없던 것: 글 검색 경쟁(요청 번호 + 타이머 정리, 같은 검색어 다시 받기 실패 땐 결과 유지), useProfile `alive`, useMyPosts 요청 번호, 읽기는 모두 `listPosts`(sessionFetch) — 인증 필요한 쓰기 없음, `/community/events`는 공개라 plain fetch 무해, FlatList 키는 글 id, 게시판 더 보기는 `moreBusy`·실패 시 hasMore 닫기로 중복 요청 없음, 화면 문구 일본어·영어 없음, 누름 영역(설정 톱니 44, 더 보기 줄 약 52) 충분.
충돌 가능성: #780은 같은 파일 결재 대기 design-trim-board·review-date-event-join·talk-feed-memo·event-board-dense와 merge-tree 충돌 없음. #781은 myposts-refetch와 충돌(같은 함수 머리 몇 줄), myposts-logout-clear와는 없음. #782는 event-boards-keep·tests-screens-58과 없음.

## 테스트 86차에서 본 의심점 (2026-12-26 13:34 KST 오토파일럿, 결재 #784, 고치지 않음)

- [낮음·접근성] `screens/home/translation/components/LanguageBar.tsx:22` 바꾸기 버튼 읽기 이름이 지금 방향이 아니라 누른 뒤 방향("한국어에서 일본어로 번역 방향 바꾸기")을 읽음 — 의도라면 그대로.

## 테스트 85차·서버 72차에서 본 의심점 (2026-12-26 12:34 KST 오토파일럿)

- [고침 #770 schedule-map-city] `screens/schedules/components/ScheduleMap.tsx:68` 카메라 효과 의존성에 city 없음 — 일정 없는 날 도시만 바뀌면 이전 도시에 남음.
- [낮음] `ScheduleMap.tsx:107-118` 안 쓰는 styles(numDot·numDotText).
- [의심] `components/NumberMarker.tsx` `changeKey={n}` — 번호는 그대로이고 좌표만 바뀌면 그림 갱신(tracksViewChanges)이 다시 안 켜져 안드로이드 핀 그림이 안 바뀔 수 있음(실기기 미확인, design-trim-number-marker와 같은 파일).
- [고침 #766 facility-query-guard] 서버 `routes/places.js:480-482` 빈 lat/lng=0·범위 검사 없음·kind=constructor 등 객체 기본 속성 통과.
- [낮음] 서버 `routes/places.js:485` radius=0이면 기본 3000m.
- [고침 #776 anime-id-check, 테스트 맞춤 #777] 서버 `routes/animePilgrimage.js:67` id 형식 검사 없음(DB 22P02면 400, code 없으면 500). `:88` spot_id·osm_id 형 불일치는 스키마상 둘 다 text라 문제없음.

## 서버 테스트 71차에서 본 의심점 (2026-12-26 11:34 KST 오토파일럿, 결재 #751)

- [서버] `/translate/stt`·`/image`: 필드 이름 틀림·파일 두 개면 multer 오류가 500 "서버 오류" → 고침 결재 #752(400, 10MB 초과는 원래 413).
- [서버] `/translate/speech-to-text`: 입력 검사가 없어 빈 본문도 유료 구글 STT까지 감(공개 경로라 비용 남용 여지). 앱(master)은 이 경로를 안 씀 — 결재 대기 #597이 이 경로를 통째로 지움(묶음 15~19 절 참고) → #597 승인으로 해결.
- [서버] `/translate`: 구글 응답에 translations가 없으면 200 + `{}`(앱은 빈 번역을 성공으로), source가 `""`·`null`·`0`이면 그대로 구글 요청에 실림. `/translate/batch`: 구글이 일부만 돌려주면 나머지는 일본어 원문인 채로 200.
- [서버] `/translate/image`: 비전 응답에 responses가 없으면 TypeError 500. `/translate/stt`: 빈 결과 조각 때문에 공백이 여러 개. `GET /notices`: data null이면 TypeError 500, created_at null이면 1970년. → [고침 #778 notices-null-guard] (앱은 noticeDateParts(null)이 날짜를 숨겨 1970년 안 나옴)
- [테스트] #751의 'stt 성공 뒤 업로드 파일은 지움'은 `uploads/` 파일 수를 세서, 다른 업로드 테스트 파일과 동시에 돌면 흔들림(#752와 합쳤을 때 확인).

## 2026-12-26 12:34 회차 — 로그인·일정 하위 화면(리뷰 작성·지난 여행·여행후기)

범위: 앱 origin/master 6d13d6e의 `screens/auth/**`(Login·Intro·PermissionNotice, KakaoLogin·GoogleLogin, useOAuthPolling), `screens/home/ReviewWriteScreen.tsx`·`hooks/useReviewWrite.ts`, `screens/schedules/PastTripScreen.tsx`·`TripHistoryScreen.*`, `screens/community/TripReviewComposeScreen.tsx`. 서버 origin/main 2a7c0d7 `routes/auth.js`·`places.js`(리뷰 POST·PATCH)·`trips.js`(visited-places)·`community.js`(여행후기 409). 코드만 읽음.
뺀 것(이미 적혀 있거나 결재 대기 브랜치가 고침): 로그인 6초 포기(#740)·5분 시간 초과 안내(68차)·onError(44차)·연타 폴링·콜백 err 노출(#475), 리뷰 쓰기 `/places/:id` 통째로(12-25 7)·created_at(62·70차)·색·간격, 지난 여행 맨 fetch·n박 두 벌·당일치기·손 숫자·#137, 여행 기록 정렬·삭제, 여행후기 토큰 의존(#738)·받는 중/실패(review-compose-states)·화면 쌓임(#734)·한 파일·md 날짜·UTC 0시.
2·3·7번(일부)은 같은 회차에 #769 trip-review-ko-names, 5번은 #775 login-one-at-a-time로 고침(결재 대기). 1번은 서버 #773·앱 #774 oauth-callback-error로 고침(결재 대기).

1. **[중간]** 카카오·구글 콜백이 실패해도 서버 세션이 `pending` 그대로 → 앱은 안내 없이 6초 뒤 버튼만 풀림 — 서버 `routes/auth.js:256-262`(카카오 catch)·구글 catch(`:~395-401`), 앱 `useOAuthPolling.ts:82-84, 128-136`. 제안: catch에서 `tempSessions[id].status = "error"` + 한국어 HTML, 앱 poll에 `error` 분기로 실패 알림. 서버·앱 같이.
2. **[확실]** 여행후기 쓰기 장소 이름에 일본어 — `TripReviewComposeScreen.tsx:225, 235`(`{place.name}`), 서버 visited-places는 `cleanNameKo(name_ko) || p.name`. 제안: `koreanOnly(place.name) ?? "이름 없는 장소"`, 리뷰 쓰기로 넘길 때 `placeThumb`·`placeCategory`도.
3. **[중간]** 여행후기 게시 중 화면을 떠나면 늦은 성공 응답이 니루톡 첫 화면으로 끌고 감 — `TripReviewComposeScreen.tsx:117-150`(`:143`). 리뷰 쓰기는 `mountedRef`로 막음. 제안: 같은 `mountedRef`.
4. **[낮음]** 지난 여행 보기가 토큰 갱신 때마다 전체 스피너·다시 받기(스크롤 잃음) — `PastTripScreen.tsx:40-66, 73-84`. 제안: 토큰 ref, 다시 시도는 onRetry에서만. `writeReview`(`:111-115`)도 `placeCategory`.
5. **[낮음]** 카카오가 도는 중에도 구글 버튼이 눌림(폴링 둘) — `LoginScreen.tsx:190-191`. 제안: LoginScreen이 busy를 들고 다른 버튼 disabled.
6. **[낮음]** 리뷰 쓰기 '취소'·뒤로가 확인 없이 쓴 글·사진을 버림 — `ReviewWriteScreen.tsx:51`. 제안: 내용이 있으면 `beforeRemove`에서 "작성을 그만둘까요?".
7. **[낮음]** 안 쓰는 코드 — `TripReviewComposeScreen.tsx:1` `useEffect` import, `:64` `isItineraryPublic = false` 상수, `KakaoLogin`·`GoogleLogin`의 `onError` prop(LoginScreen이 안 넘김).

문제없던 것: 인트로 애니메이션 정리·확인 전 이동 안 함. 권한 안내 실제 권한과 맞음. 로그인 폴링 회차 번호·연타·정리·consume 실패, 서버 세션 TTL 10분 > 앱 5분, secret timingSafeEqual. 리뷰 쓰기 연타·사진 재사용·401 재시도·떠난 뒤 무시, 서버 POST 토큰 userId·별점 1~5·23505→409, PATCH 7일. 여행 기록 로딩·실패·빈 화면. 지난 여행 요청 번호·다시 시도·'작성 완료'. 여행후기 요청 번호·연타 ref·authFetch·409 한국어.

## 2026-12-26 12:34 회차 — 둘러보기 하위 화면(애니 성지·편의점·편의시설·즐겨찾기)

범위: 앱 origin/master 6d13d6e의 `screens/search/AnimePilgrimageListScreen.tsx`·`AnimePilgrimageDetailScreen.tsx`·`hooks/useAnimeSpots|useAnimeTitles`, `ConbiniScreen.*`·`constants/konbini.ts`, `FacilityScreen.*`·`hooks/useFacilities.ts`, `FavoritesScreen.*`, 이들이 쓰는 `contexts/FavoritesContext.tsx`·`hooks/useCachedQuery.ts`·`hooks/useMyLocation.ts`. 서버 origin/main 2a7c0d7의 `routes/animePilgrimage.js`·`routes/places.js`(`/facilities`·`/facilities/kinds`)·`config/facilityKinds.js`. 코드만 읽음(tsc·실기기 확인 없음).
뺀 것(이미 적혀 있음): 애니 '다 저장' 판정·캐시(54회차 3, 12-25 9), nearestCity 두 번·안 쓰는 import(12-25 8·10), 묶음 핀 첫 성지, 스팟 null 짝짓기·상세 질의 차례로·인덱스(서버), 편의시설 '가장 가까운 곳'·`.limit(1000)`·위치 거부 안내(52회차 1~3), 확대·축소마다 다시 받기(12-25 4), isFavorite 전체 훑기 등(12-25 6·7), 첫 GET 401(favorites-token-refresh 결재 대기), `name_ko || name` 일본어 대체(데이터 품질), 편의점 행마다 `find`(12-23 9).
1번(#761 facility-refetch-error)·2번(#760 anime-detail-back)·4번(#758 facility-ready-me)·7번(#757 favorites-city-memo)·8번(#762 anime-save-toast-count)은 같은 회차에 브랜치로 고침(결재 대기). 둘러보기 탭 09:34 회차 2번(내 위치 캐시 #755)·7번(유튜버 핫페퍼 #754)도 이 회차에 고침.

1. **[확실]** 편의시설: 지도를 옮긴 뒤 새로 받기에 실패해도 지난 지역 목록·'가장 가까운 곳'이 그대로, 실패 표시·다시 시도 없음 — `hooks/useFacilities.ts:52-83`(새 중심에선 items를 안 비우고 error만)·`FacilityScreen.view.tsx:240-245`(오류 안내가 ListEmptyComponent에만). 서버가 깨는 중일 때 흔함. 제안: `error && items.length > 0`이면 시트 머리에 "새로 불러오지 못했어요 · 다시 시도" 한 줄.
2. **[확실]** 애니 성지 상세: 성지 하나를 고른 상태에서 폰 뒤로를 누르면 성지 목록이 아니라 화면을 나감 — `AnimePilgrimageDetailScreen.tsx:45, 253-257`. 저장한 곳 지도 보기는 12-20에 같은 문제를 고침(`FavoritesScreen.container.tsx:38-47`). 제안: 같은 `useFocusEffect` + `BackHandler`.
3. **[중간]** 서버가 편의시설 목록에 요금·운영 시간(`info`)을 주는데 앱은 버림 — 서버 `routes/places.js:505`·`config/facilityKinds.js:7, 24, 42, 67-72`(1d51fcd), 앱 `hooks/useFacilities.ts:13-22` 타입에 `info` 없음, `FacilityScreen.view.tsx:194-196` 주석은 아직 "API가 안 줌". 요청마다 최대 300곳 × 160자 라벨 4개를 받기만 함. 제안: 가장 가까운 카드에 요금·운영 시간, 줄 sub 뒤 요금 한 토막(`koreanOnly`) — 보여 주는 방식은 디자인 결정. 안 쓰면 서버에서 뺌.
4. **[중간·의심]** 편의시설: 내 위치가 지도 준비보다 먼저 오면 지도가 도시 중심으로 되돌아갈 수 있음 — `FacilityScreen.container.tsx:59-79, 109-111`. 준비 전 `animateToRegion`은 무시되고 `handleMapReady`가 `initialRegion`으로 옮김 → 칩 꺼짐·지도는 도시 중심·거리만 내 위치 기준. 제안: `handleMapReady`에서 `me && !touched.current`면 내 위치로(`me`는 ref).
5. **[낮음]** 편의시설이 내 위치 받기를 따로 만들어 씀 — `FacilityScreen.container.tsx:59-79` vs `hooks/useMyLocation.ts`. 매번 Balanced 측위를 기다려 '도보 N분'이 몇 초 늦음. 제안: `inJapan` 거르기만 남기고 `useMyLocation`(#755 캐시) 사용, 4번 먼저.
6. **[낮음]** '도시별로 묶기' 규칙 두 벌 — `AnimePilgrimageDetailScreen.tsx:69-78`·`FavoritesScreen.container.tsx:22-28, 54-61`. 제안: `domain/cityGroups.ts`에 `cityLabelOf`·`rankCityGroups`.
7. **[낮음]** 저장한 곳이 렌더마다 곳마다 nearestCity를 4~5번 — `FavoritesScreen.container.tsx:57, 76, 81-87`(cards가 useMemo 아님). 제안: favorites 기준 `Map<id, city>` useMemo + cards useMemo.
8. **[낮음]** 애니 목록 '저장했어요' 토스트 숫자가 새로 저장한 수가 아님 — `AnimePilgrimageListScreen.tsx:89-95`(5곳만 더해도 "30곳"). 제안: `toAdd.length`.

문제없던 것: 애니 작품·성지 목록은 useCachedQuery(늦은 응답 버림·res.ok), 로딩·실패·다시 시도·0곳 문구, 하트 연타 막음. 큰 목록은 모두 FlatList(편의점 약 90줄 map은 사진 없어 괜찮음). 편의점엔 일본어 원문 안 그림·요청 없음, 편의시설 설명·저장한 곳 주소는 koreanOnly. 즐겨찾기 쓰기는 authFetch·실패 때 되돌림, bulk 상한 500. 서버 `/facilities` kind 화이트리스트·반경 30km·300곳 상한, `/titles` 10분 캐시. (덤) 서버 `/titles/:id/spots`는 숫자 아닌 id면 500 — 앱은 숫자만 보내 지금은 해 없음.

## 2026-12-26 11:34 회차 — 홈 하위 화면(번역·날씨·환율·여행 경보)

범위: 앱 origin/master 17a3947의 `screens/home/translation/**`(글자 container·view, 사진·음성 화면, LanguageBar, useRecentTranslations), `WeatherDetailScreen.*`, `ExchangeRateDetailScreen.*`, `hooks/useExchangeRate|useWeather`, `TravelAlertDetailScreen.tsx`. 서버 origin/main 2a7c0d7의 `routes/translation.js`·`weather.js`·`travelAlerts.js`와 맞춰 봄. 코드만 읽음, 실기기 미확인.
뺀 것(이미 적혀 있음): 08:34 홈 탭 회차, 29차 C(환율·날씨), 66차 날씨 상세, 번역 51회차 1~3, 여행 경보 id 순번·josa·영사콜센터 번호 두 벌·container/view 분리 없음, 안 쓰는 import.
1·5번(#750 image-translate-error)·2번(#749 exchange-stale-cache)·3번(#748 text-translate-limit)은 같은 회차에 브랜치로 고침(결재 대기).

1. **[중간]** 사진 번역 오류 문구가 '번역 결과' 칸에 번역처럼 나옴 — `ImageTranslationScreen.tsx:88-96, 100, 102, 165-169`. 401·400·413·500·네트워크 오류와 '결과 없음'을 모두 `setResult`에. 글자 번역은 이미 `error`를 따로 둠. 제안: `error` 상태 분리, 글자 번역 view와 같은 회색 안내 줄.
2. **[중간]** 환율 상세에 들어가면 1시간 지난 환율은 버리고 스피너부터, 오프라인이면 '불러오지 못했어요' — `hooks/useExchangeRate.ts:20-21, 51-54, 69-71`·`ExchangeRateDetailScreen.view.tsx:39-55`. 홈 칸엔 숫자가 있는데 눌러 들어가면 계산기가 안 열림. 제안: 초기값·실패 때 오래된 `cached?.value`, 값이 없을 때만 실패 화면. 'M.D 기준' 문구는 29차 C 제안과 같이 결정.
3. **[중간]** 글자 번역에 길이 제한이 없어 긴 글을 붙여 넣으면 '잠시 뒤 다시'만 나오고 다시 해도 안 됨 — `TextTranslationScreen.view.tsx:68-77`(maxLength 없음)·`.container.tsx:65`·서버 `translation.js:20, 25`(2000자 넘으면 413). 제안: `maxLength={2000}`, 413이면 "2000자까지 번역할 수 있어요".
4. **[낮음]** 번역 세 화면이 401일 때 토큰을 갱신해 다시 보내지 않음 — `TextTranslationScreen.container.tsx:19-20, 55-65`·`ImageTranslationScreen.tsx:17-18, 79-90`·`VoiceTranslationScreen.tsx:42-43, 148-154, 169-175`. 지금 서버 `/translate`엔 로그인 검사가 없어 해는 없지만 autopilot/translate-login이 들어가면 7일 토큰 만료 뒤 번역이 막힘. 제안: 셋 다 `authFetch`, translate-login 병합과 같이.
5. **[낮음]** 사진 번역 결과가 나온 뒤에도 '번역하기'가 눌려 같은 사진을 다시 올리고 Vision(유료)을 다시 부름 — `ImageTranslationScreen.tsx:143-147, 63-68`. 제안: `!!result`면 버튼 끔.
6. **[낮음]** 번역 화면끼리 같은 코드 여러 벌 — 글자 번역 view `:55-66`이 `components/LanguageBar.tsx`를 다른 스타일로 다시 만들어 언어 바 모양이 다름, `authHeader` 3벌, 오류 문구 3벌. 제안: 글자 view도 `LanguageBar`, `translation/translateApi.ts`에 요청 함수·상태 코드별 문구.

문제없던 것: 번역 세 화면 모두 요청 번호로 늦은 응답을 버림, 음성 녹음 정리·연타 막음. 날씨 상세·여행 경보는 `alive`·`reqId`, 로딩·실패·다시 시도·0건 문구 있음. 환율·날씨·경보는 인증 없는 길. 화면 일본어는 번역 결과·사용자 입력뿐.

## 2026-12-26 10:34 회차 — 내 정보 탭

범위: origin/master f2a4bb5의 `screens/settings/**`, `screens/auth/hooks/useOAuthPolling.ts`, `contexts/AuthContext.tsx`, `services/notifications.ts`, 서버 `routes/profiles.js`·`users.js`(GET)·`notices.js`·`push.js`. 코드만 읽음, 실기기 미확인.
2·5번은 같은 회차에 브랜치로 고침(결재 대기): 2 → #739 profile-getid(#735 위), 5 → #740 oauth-grace-clear. 1 → #741, 4 → #742, 3 → #745 profileedit-fresh-avatar(11:34, 편집 화면만 — AuthContext는 #742와 겹쳐 그대로).

1. **[중간]** 탈퇴 기다리는 동안 표시도 다시 누르기 막기도 없음 — `SettingsScreen.container.tsx:66-80`·`AuthContext.tsx:193-205`. 잠든 서버 30~60초 동안 다시 확인하면 DELETE 두 번 → 첫 요청 성공으로 로그인 화면이 뜬 뒤 둘째 실패(401·404)로 "탈퇴하지 못했어요"가 그 위에 뜸. 제안: `deletingRef` + 전체 덮개 Spinner.
2. **[중간, #739]** 니루톡에서 X 프로필을 보던 중 '내 공개 프로필'을 누르면 같은 ProfileScreen의 params만 바뀌어 X 프로필이 사라지고 새 응답 전까지 X 정보가 보임. → ProfileScreen `getId`. MyPostsScreen은 params가 사람별이 아니라 해당 없음.
3. **[중간]** 프로필 편집 사진이 1시간 뒤 빈 원 — `AuthContext.tsx:244-249·258-259`가 서버 응답의 서명 주소(1시간)를 `user.profile_image`로 기기에 저장, `ProfileEditScreen.container.tsx:124·192`·`.view.tsx:44-45`가 그대로 그림(`realProfileImage`도 통과). 첫 화면은 `freshAvatar`로 피함. 제안: 기기엔 경로만, 편집 화면은 `freshAvatar`나 `GET /users/:id`의 `profileImage`로.
4. **[낮음]** 프로필 저장 중 뒤로 가 로그아웃하면 늦게 온 성공 응답이 `setUser`·`AsyncStorage.setItem("user")`로 로그인 상태를 되살림(토큰 null인데 user 있음) — `AuthContext.tsx:252-259`. 제안: 저장 직전 accessToken(또는 세션 번호 ref) 확인.
5. **[낮음, #740]** 카카오·구글 로그인 중 앱에 잠깐 돌아왔다 다시 브라우저로 가면 6초 포기 타이머(`graceRef`)가 안 꺼져 로그인이 버려짐 — `useOAuthPolling.ts:77-85`.

문제없던 것: 알림 등록·해제는 `serial`로 한 줄·401은 authFetch, 서버 `/push/token`은 본인 것만, 약관 중복 push는 `opening` ref, 서버 `PATCH /profiles`는 requireAuth·onlySelf·닉네임 검사·서명 주소를 경로로.

## 2026-12-26 10:34 회차 — 니루톡 탭

범위: origin/master b158b43의 `screens/community/**`, `contexts/CommunityContext.tsx`, `services/community.ts`, 서버 `routes/community.js`. 코드만 읽음(라우터 동작은 `@react-navigation/routers` 7 StackRouter 코드로 확인), 실기기 미확인.
1~5번은 같은 회차에 브랜치로 고침(결재 대기): 1 → #734 post-create-popto, 2 → #735 post-detail-getid, 3·4 → #737 community-fetch-dedupe, 5 → #738 trip-review-token-ref. 6·7 → #744 post-detail-reload(11:34).

1. **[높음, #734]** 글·여행후기를 올린 뒤 `navigate("CommunityScreen")`가 첫 화면을 하나 더 쌓아서(RN7 navigate는 맨 위가 아니면 쌓음), 뒤로 가면 내용이 찬 글쓰기 화면이 나와 같은 글을 또 올릴 수 있음 — `PostCreateScreen.container.tsx:45`·`TripReviewComposeScreen.tsx:143`. → `popTo`. 게시판에서 썼을 때 게시판으로 돌아갈지는 따로 정할 일.
2. **[중간, #735]** 글 A 상세가 맨 위일 때 오늘 탭 미리보기에서 글 B로 가면 같은 화면의 params만 바뀌고 `usePostDetail`이 seed·본문·좋아요·댓글·방금 쓴 댓글을 초기화하지 않음 → A 본문이 보이고 목록의 B 숫자를 A 값으로 덮음. → PostDetailScreen `getId`.
3. **[중간, #737]** `fetchPostsIfNeeded`가 loading을 안 봐서 받는 중에 첫 쪽을 다시 보내고 앞 응답을 버림 — 잠든 서버에서 탭·칩을 오가면 기다림이 처음부터. `'전체'`는 저장본 읽는 사이도 겹침.
4. **[낮음, #737]** 새로 받아도 stale 표시가 남아 글을 올린 직후 같은 목록을 한 번 더 받음.
5. **[낮음, #738]** 여행후기 쓰기 `TripReviewComposeScreen.tsx:52-54, 96-101`: 포커스 효과 의존성에 `accessToken`이 있어 401 → 토큰 갱신 때 방문 장소를 한 번 더 받고 첫 응답은 버림. 제안: `usePostCreate`처럼 `tokenRef`, 의존성 `[selectedTrip]`.
6. **[낮음]** 글 상세 `redesign/TaviTalkPostDetailContainer.tsx:48-54`·`hooks/usePostDetail.ts:100, 232`: `reload`가 렌더마다 새 함수라 댓글 한 글자마다 focus 구독을 풀었다 붙이고, 프로필·사진 보기에서 돌아와도 요청 3개. 제안: ref로 최신 함수, 의존성 `[navigation]`, 수정에서 돌아왔을 때·1분 지났을 때만 다시 받기.
7. **[낮음]** 글 상세 타입이 세 곳(`usePostDetail.ts:13-37`·`TaviTalkPostDetailView.tsx:19-57`·`CommunityContext.tsx:8-25`)에 따로 있고 훅 타입이 모자라 `as unknown as`·`as any`로 메움. 제안: `Post` 기준 `PostDetail`·`Comment` 하나씩, 안 쓰는 `Comment`·중복 `TripReviewPlaceReview` 삭제.

문제없던 것: 니루톡 쓰기는 모두 `authFetch`(401 갱신 후 재시도), 읽기는 `sessionFetch`, 연타·더 보기 경합은 ref·요청 번호로 막혀 있음, 여행후기 7일 창은 앱이 서버보다 먼저 닫혀 엇갈림 없음.

## 테스트 81차·서버 69차에서 본 의심점 (2026-12-26 08:34 KST 오토파일럿, 고치지 않음)

- [앱] 일정 편집 목록의 '바로 추가'(quickAdd)는 좌표 없는 DB 장소의 좌표 보충(`/places/:id`)이 401·500·연결 실패여도 좌표 없이 일정에 넣음 → 지도·경로에 안 나옴. 미리 보기(onSelectPlace)는 같은 경우 Alert로 막음. (결재 #713) → 고침 결재 #731
- [서버] `POST /trips`: end_date에 `+09:00` 시각을 붙이면 UTC로 읽혀 마지막 Day가 빠짐(앱은 날짜만 보내 지금은 영향 없음). 날짜 자리에 숫자(밀리초)도 통과해 그대로 저장. `GET /trips`: DB 결과가 null이면 200 + 본문 null. (결재 #716) → 고침 결재 #732

## 테스트 82차·서버 70차에서 본 의심점 (2026-12-26 09:34 KST 오토파일럿, 고치지 않음)

- [앱] 애니 성지 상세: 20m 안에 모인 묶음 핀을 누르면 첫 성지만 골라지고 나머지는 지도에서 못 고름(`domain/mapCluster.ts` 주석은 목록을 보여 줘야 한다고 함). 영향 작다. (결재 #723)
- [앱] 니루톡 글 검색(`PostSearchScreen.container`): 0.3초 기다림이 다듬기(trim) 전 입력값 기준이라 끝에 띄어쓰기만 붙여도 같은 검색어로 한 번 더 요청하고 로딩이 뜸. 영향 작다. (결재 #721) → 고침 결재 #730
- [서버] `DELETE /users/:id`: auth_providers 읽기 오류를 무시하고 진행 → 카카오·구글 연결 해제를 하나도 못 했는데 "completed", 그 뒤 토큰 행이 지워져 다시 해제 못 함. **먼저 볼 것**. (결재 #720) → 고침 결재 #728
- [서버] `POST /favorites/bulk`: 같은 id 중복·0·음수를 거르지 않아 count가 실제보다 큼. `GET /favorites`: 오류 없이 data null이면 TypeError 500. `PATCH /users/:id`: phone 형식 검사 없음, 22P02가 500. 영향 작다. → 고침 결재 #729(즐겨찾기)·#733(전화번호)

## 2026-12-26 09:34 회차 — 일정 탭

범위: origin/master ab06cb5의 `screens/schedules/**`(SchedulingScreen·TripEditScreen(container·view.search)·TripHistoryScreen·components/ScheduleViews|ScheduleMap|SortableScheduleList|AddTripModal·hooks/useScheduleCategories|usePlaceSearch)와 이들이 쓰는 `domain/schedule`·`domain/scheduleStatus`·`contexts/TripContext.tsx`의 일정 부분. 코드만 읽음(tsc·실기기 확인 없음).
뺀 것('일정 편집(TripEdit)·장소 검색 훅(12-02)'·'일정·타비톡 부품(12-02)'·'12-23 이후 합친 코드'·'서버 경로·컨텍스트'·'니루톡·일정 최적화 제안(12-25 06:34)'·'일정·여행·즐겨찾기·프로필 서버와 TripContext(12-25 16:34)'·테스트 의심점 표에 이미 있음): 방문 장소 받기 세 벌·Bearer 직접, `categoryLabels` 매 렌더 새 객체·`user` 안 씀·`as any`, 종류 하나 때문에 `/places/:id` 통째로 받기, 지도 뜰 때마다 위치 권한, Day 목록 `findIndex` 제곱·`ideas` 매 렌더, 지난 여행 맨 fetch, 'n박' 복붙(PastTrip·여행기록 — AddTripModal `calcNights`도 같은 것), M.D 날짜 7곳, `groupSchedulesByDay` 안 쓰는 화면, 끌기 목록 줄 재렌더·PanResponder 줄마다, 좌표 없는 일정 번호 어긋남(일반), 끌기 미리보기 rowY·고스트 둘째 줄, 지도 클릭 구글 4번, 지도 `region` 고정, 딤 rgba, `TripEditScreen.view.tsx` 타입만 씀, ScheduleMap 안 쓰는 import·`numDot`, TripContext value·axios·401 두 벌·쓰기 timeout, 재시도 횟수 훅 전체, TimeWheelPicker 범위, 여행 바꾸는 중 다시 시도. 위에서부터 우선순위.

1. **[확실] 하루 경로·이동 구간·핀 번호 계산이 Day 화면과 편집 화면에 따로 있고, 편집 지도 핀 번호만 목록과 다름** — `SchedulingScreen.container.tsx:140-151` + `components/ScheduleViews.tsx:71, 78-83` · `TripEditScreen.container.tsx:99-120` · `TripEditScreen.view.search.tsx:267-271`.
   두 container가 `mapSchedules`(좌표 있는 것만) → `routeCoordinates` → `useRouteInfo`를 똑같이 쓰고, '목록 i번 줄의 다음 구간'은 Day 화면은 id로 `findIndex`(ScheduleViews `seg`), 편집 화면은 객체 참조 `indexOf`(`listSegments`)로 각자 다시 맞춤. 핀 번호도 Day 지도는 목록 순번(`numberOf`, 12-21에 맞춤)인데 편집 지도는 `NumberMarker n={i + 1}`로 좌표 있는 것만 셈 → 메모 일정(좌표 없음)이 끼면 같은 장소가 편집 지도에선 3, 바로 아래 끌기 목록(`SortableScheduleList.tsx:174` `idx + 1`)과 Day 지도에선 4.
   제안: `screens/schedules/hooks/useDayRoute(daySchedules)` 하나 → `{ mapSchedules, routeInfo, segments /* 목록 index 기준 */, pinNumber /* id → 목록 순번 Map */ }`(전부 useMemo). 두 container가 이걸 쓰고 Day 화면 `seg(i)`는 `segments[i]`, 편집 지도 핀은 `pinNumber.get(s.id)`. 12-25 8번(findIndex 제곱)도 같이 사라짐. 효과 중간(규칙 한 곳, 번호 어긋남 해소) / 위험 작음.

2. **[확실] "00:00이면 시간 없음" 규칙이 일정 탭 안에만 네 벌, 저장 쪽 "00:00"은 또 따로** — `components/ScheduleViews.tsx:27`(`time`) · `components/SortableScheduleList.tsx:25`(`hhmm`) · `TripEditScreen.view.search.tsx:30`(`hhmm`) · `domain/scheduleStatus.ts:29`(`hasTime`) · 쓰는 곳 `TripEditScreen.container.tsx:332`(`time ?? "00:00"`).
   넷 다 같은 식을 복붙했고 저장 값 "00:00"은 container에 글자로 박혀 있음. 0시 일정 문제(위 909줄 2번)를 고치려면 다섯 곳을 같이 바꿔야 함. 홈 8번은 홈 안의 두 벌만 다룸.
   제안: `domain/schedule.ts`에 `export const NO_TIME = "00:00"`, `scheduleTime(t?: string | null): string | null` 하나(테스트 한 줄 추가). 일정 탭 셋·scheduleStatus·container 저장 값이 모두 이걸 쓰고, 홈 8번도 여기로 모음. 효과 작음~중간 / 위험 없음.

3. **[확실] 장소 종류 훅이 같은 장소를 겹쳐 받고, 돌려주는 함수가 매 렌더 새로 만들어짐** — `hooks/useScheduleCategories.ts:16-24, 51` · 쓰는 곳 `SchedulingScreen.container.tsx:153-158`.
   캐시는 응답이 와야 채워지므로, 잠든 서버(30~60초)에서 Day 칩을 A → B → A로 넘기면 A의 `missing`·`key`가 그대로라 effect가 다시 돌아 같은 `/places/:id`를 또 보냄(앞 요청은 취소도 안 됨). 그리고 `return (s) => …`가 렌더마다 새 함수라, 위 12-23 10번 제안(`categoryLabels`를 `useMemo([currentDay, categoryOf])`)은 그대로 하면 매번 깨짐.
   제안: 모듈에 진행 중 요청 표(`inflight: Map<id, Promise<void>>`)를 두고 있으면 그 Promise를 기다림. 훅은 `bump` 값을 의존성으로 `useCallback`(또는 `id → 이름` 표를 useMemo로) 돌려줌. 12-25 1번(서버가 종류를 붙여 줌)을 하면 이 훅이 통째로 없어지므로, 서버를 바로 못 바꿀 때의 싼 대안. 효과 작음~중간(느린 서버에서 요청 수) / 위험 없음.

4. **[확실] 일정 Day 화면(view)이 홈 폴더의 데이터 훅을 직접 부르고, 그 훅이 검색 지도 4종 미리 받기까지 함께 돌림** — `components/ScheduleViews.tsx:18, 73-76, 164-173` · `screens/home/components/sections/shared.tsx:37-54`.
   `TripMap`은 props만 받는 view여야 하는데 '가볼 곳' 줄 때문에 `useTaviPick`(→ `/places` + 핫페퍼 `/places/photos`)을 안에서 부르고, `screens/schedules`가 `screens/home/...`을 import(화면끼리 의존). `useTaviPick`은 홈용이라 목록이 오면 `prefetchCategoryMaps`로 관광·맛집·카페·쇼핑 지도 첫 화면을 차례로 받음 → 일정 탭에 들어올 때마다 쓰지 않는 미리 받기가 따라 돎(같은 지역이면 캐시로 일부 막힐 수 있음 — 확인 필요). 쓰는 건 사진 있는 8곳과 `openPlace`뿐.
   제안: 일정 container에서 `usePlaces("", "", city)` + `useHotpepperPhotos`(미리 받기 없음)로 받고 `ideas`는 useMemo, view엔 `ideas`·`onOpenIdea`만 넘김. 장소 열기(`navigate("검색", DetailScreen…)`)는 `hooks/`나 `navigation/`의 공용 함수로 옮겨 홈·일정이 같이 씀. 효과 작음~중간(요청 수·규칙 지키기, view 테스트 가능) / 위험 작음.

5. **[확실] 일정 편집 화면과 끌기 목록만 옛 글자·색 체계 그대로 — 같은 장소 번호가 Day 화면은 먹색, 편집은 빨강** — `TripEditScreen.view.search.tsx:398-483`(fontSize 숫자 22곳, `colors.*`·`radius.*` 옛 팔레트, `TouchableOpacity` 12곳·`ActivityIndicator`) · `components/SortableScheduleList.tsx:244, 264-289`(fontSize 6곳, `gap: 12`·`paddingHorizontal: 16`, 번호 칸 `colors.primary`) · 비교 `components/ScheduleViews.tsx:290`(번호 원 `ui.ink`, `type.*` 토큰).
   Day 화면·여행기록은 디자인 깎기 때 `type.t*`·`ui.*`·kit `Press`로 바뀌었는데 편집 화면은 빠짐(12-25 10번의 PastTrip과 같은 처지). Day 화면 안에도 숫자가 조금 남음: 번호 원 `20/10/lineHeight 14`(`ScheduleViews.tsx:290, 292`), 빈 화면 `paddingTop: 4`·`paddingVertical: 16`(`:220, 223`).
   제안: 글자는 `type.t5/t6/t7`, 색은 `ui.ink/sub/red`, 눌림은 kit `Press`, 로딩은 `Spinner`. 번호 칸은 Day 화면과 같은 먹색 원(작은 `NumberDot` 부품 하나를 둘이 씀). 효과 중간(디자인 일관성·토큰 규칙) / 위험 작음(모양이 바뀌므로 스크린샷 확인 필요, 다크 모드 준비와 겹침).

6. **[확실] 안 쓰는 스타일·죽은 분기·전달만 하는 ref·옛 시안 주석** — `TripEditScreen.view.search.tsx:412, 417-430, 481-482` · `components/SortableScheduleList.tsx:80-85, 185-193, 229-231, 274, 276-277, 286-289` · `SchedulingScreen.container.tsx:58, 191` → `SchedulingScreen.view.tsx:24, 77` → `ScheduleViews.tsx:57, 103` · `TripEditScreen.container.tsx:38-39, 176, 200, 204, 253, 300`, `TripEditScreen.view.search.tsx:22-27`.
   - 편집 view 스타일 `headerBtn`·`search`·`searchOn`·`searchInput`(SearchField로 바뀐 뒤 남음)·`numDot`·`numDotText`는 어디서도 안 씀.
   - 끌기 목록: 부르는 곳이 하나(`view.search.tsx:314`)이고 늘 `onMore`를 넘겨서 '삭제' 버튼 분기·`handleDelete`·`deleteBtn(Text)` 스타일과 `onDelete` prop이 죽은 코드. 빈 목록 문구(`:229-231`)도 부모가 빈 날엔 목록 대신 '첫 장소를 검색해서…'를 그려서(`view.search.tsx:308`) 나올 일이 없음. `timeOn` 스타일 안 씀.
   - Day 화면 `mapRef`: container가 만들어 view → TripMap → ScheduleMap까지 넘기지만 아무도 `.current`를 안 읽음(카메라는 ScheduleMap이 안에서 맞춤).
   - "시안 B·C·D·E" 주석이 6곳, `:176`은 코드 없이 주석만("시안 D: … 불러오지 않음"). CLAUDE.md "시안을 코드에 두지 않는다"(11-07 전부 삭제)와 어긋나 읽는 사람이 시안 분기가 있는 줄 앎.
   제안: 지움(`mapRef`는 prop 세 단계에서 빼기, 끌기 목록은 `onMore`를 필수로). 주석은 "목록에서 바로 추가"처럼 지금 동작 이름으로. 효과 작음 / 위험 없음.

7. **[의심] 끌기 목록이 부모가 새 배열을 줄 때마다 전역 LayoutAnimation을 켬 — 놓을 때 두 번, 끄는 중 새로 받은 일정이 오면 목록이 바뀜** — `components/SortableScheduleList.tsx:56-60, 126-129` · 배열 출처 `TripEditScreen.container.tsx:90-95`(`groupSchedulesByDay`가 TripContext `schedules`가 바뀔 때마다 새 배열).
   `LayoutAnimation.configureNext`는 다음 레이아웃 변화 **전체**에 걸림. 순서를 놓으면 release에서 한 번, `onReorder` → TripContext `setSchedules` → 새 `schedules` prop → effect에서 또 한 번. 시간·이름 저장 응답, 조용한 새로 받기(`TripContext.tsx:187-219`)처럼 내용이 같거나 다른 날만 바뀐 경우에도 켜져서, 같은 프레임의 선택 카드 등장·키보드 높이 변화 같은 다른 레이아웃까지 애니메이션될 수 있음(안드로이드에서 '살짝 미끄러지는' 느낌 — 실기기 확인 필요). 끄는 중에 새 배열이 오면 `items`가 바뀌어 미리보기 순서가 튈 수 있음.
   제안: effect에서 id 순서를 이전과 비교해 다를 때만 `configureNext` + `setItems`, 끄는 중(`draggingIdRef.current != null`)엔 새 배열을 ref에 미뤄 두었다가 놓을 때 적용. 효과 작음 / 위험 작음.

문제없던 것: 인증이 필요한 일정 쓰기(추가·수정·삭제·순서)와 여행 만들기·복사·지우기는 모두 TripContext `withAuth`(401 갱신 후 재시도), 장소 상세·검색은 공개 경로라 헤더 불필요. 일정 쓰기 경합은 `trackWrite`·요청 번호·같은 날 순서 저장 줄 세우기로 막혀 있고, 일정 편집의 장소 고르기·지도 누르기는 `selectSeq`·좌표 비교로 늦은 응답을 버림. 추가·삭제 두 번 누르기는 ref로 막음. `useFocusEffect(resyncIfFailed)`는 안정 함수라 포커스마다 요청 없음. TripContext value는 이제 useMemo(546줄). 하루 목록·여행기록·검색 결과는 개수가 작아 ScrollView로 충분. 이번 범위에 안 쓰는 import는 이미 적힌 것 말고 없음.

## 2026-12-26 09:34 회차 — 둘러보기 탭

범위: origin/master ab06cb5의 `screens/search/SearchHubScreen.*`·`CategoryScreen.*`·`DetailScreen.*`·`hooks/usePlaces|usePlacesInBounds|usePlaceDetail`·`components/ReviewCard`와 이들이 쓰는 `hooks/useMyLocation|useHotpepperPhotos`. 코드만 읽음(tsc·실기기 확인 없음).
뺀 것(위 '검색 탭(12-02)'·'디자인 깎기 합친 뒤(12-23)'·'12-23 이후 합친 코드(CityPager·useExploreCity)'·'둘러보기 최적화 제안(12-25 06:34)'·53회차·29차 D·테스트 의심점 표에 이미 있음): 상세 재포커스마다 통째로 다시 받기(12-25 5), usePlaceDetail에 useCachedQuery 없음·유튜버 변환 두 벌, 지도 캐시 상한·검색 요청 취소 없음·시트 FlatList 설정, 핀마다 새 화살표·`sel` find·인라인 gap 스타일, CATS 위치·이름표 여러 벌, `radius` 안 쓰는 import, CityPager 16장·카드 넘길 때 저장, FavoritesContext 전체 재렌더, usePlacesInBounds Authorization 없음, `cityIn` 낱말 경계, paramsKey에 autoFocusSearch 없음·params 바뀔 때 sort/triedWide/areaLabel, `addRecentPlace` 쓰기만 함, 상세 이름 같은 장소 담김 판정. 위에서부터 우선순위.

1. **[확실] 같은 상세 화면에서 장소만 바뀌면 `/places/:id`를 두 번 보냄** — `DetailScreen.container.tsx:48-57` · `hooks/usePlaceDetail.ts:124-128`.
   둘러보기 탭이 장소 상세 A에 있을 때 홈·일정에서 B를 누르면 같은 화면의 params만 바뀜(usePlaceDetail 주석 `:65-67`이 말하는 경우). 그러면 `fetchPlaceDetail`이 새 함수가 되어 ① 훅의 `useEffect`가 한 번, ② `useFocusEffect`가 콜백이 바뀐 걸 보고 다시 실행 — `focusedOnce`는 이미 true라 `refetch()`가 또 한 번. 앞 응답은 요청 번호로 버리지만 요청은 2개가 나감(잠든 서버면 둘 다 30~60초 붙잡음). 12-02에 고친 '첫 진입 2번'과 같은 증상이 이 길로 남아 있음.
   제안: 포커스 쪽은 최신 함수를 ref로 읽고 의존성을 비움 — `const refetchRef = useRef(refetch); refetchRef.current = refetch;` + `useFocusEffect(useCallback(() => { …; refetchRef.current(); }, []))`. 12-25 5번(리뷰 쓰고 돌아올 때만 다시 받기)을 하면 이 콜백 자체가 바뀌므로 같이. 효과 작음~중간 / 위험 작음.

2. **[확실] 내 위치를 화면을 열 때마다 처음부터 물음** — `hooks/useMyLocation.ts:6-27` · 쓰는 곳 `CategoryScreen.container.tsx:48`, `DetailScreen.container.tsx:76`.
   목록 → 상세 → 다른 상세로 갈 때마다 권한 확인(`requestForegroundPermissionsAsync`) + 위치 읽기를 새로 하고, 첫 렌더는 늘 `me = null`. 그래서 상세는 거리·도보 경로·지도 맞춤(`DetailScreen.view.tsx:75-81` `fit`)이 한 박자 늦게 두 번 그려지고, 목록은 정렬 칩에서 '거리순'이 없다가 생김(`CategoryScreen.container.tsx:122-125`, 핀·시트 카드 거리 글자도 다시 그림).
   제안: 모듈 캐시 한 칸(좌표 + 받은 시각, 5분) + 진행 중 Promise 공유. `useState(() => fresh(cache))`로 시작하면 두 번째 화면부터는 첫 렌더에 위치가 있음. 권한 거부도 기억해 다시 묻지 않음(앱이 포그라운드로 오면 지움). 효과 중간(상세 열 때 깜빡임·네이티브 호출) / 위험 작음(5분 안 이동 거리는 오차 범위).

3. **[확실] `/places` 목록 요청 만들기가 세 군데, '일본 전체 다시 찾기'는 받은 결과를 버림** — `CategoryScreen.container.tsx:127-145` · `hooks/usePlacesInBounds.ts:44-48` · `hooks/usePlaces.ts:85-93`.
   세 곳이 각자 `URLSearchParams`·`fetch`·`res.ok` 처리를 함(usePlaces는 `res.ok`를 안 봄, 일본 전체는 `r.ok ? json : []`, 영역은 reject — 실패 처리가 셋 다 다름). 0곳일 때의 전체 검색은 30곳을 받아 첫 좌표 하나만 쓰고 버린 뒤 `moveTo`로 새 영역을 다시 받음(같은 장소를 두 번 받음, 유튜버 추천도 안 섞임). 나중에 인증 헤더(테스트 의심점 표 '/places Authorization')나 정렬 인자를 붙일 때 세 곳을 다 고쳐야 함.
   제안: `services/places.ts`에 `fetchPlaces(params)` 하나(sessionFetch, `res.ok` 검사, `withPlaceImage`까지)를 두고 셋이 씀. 전체 검색 결과는 옮겨 간 영역 키로 `done`에 넣어(사진 정렬·유튜버 합치기 같은 함수로) 다시 받지 않게. 효과 중간(요청 하나 줄고 규칙 한 곳) / 위험 작음.

4. **[확실] 리뷰가 전부 한꺼번에 그려지고, 상세가 다시 그려질 때마다 리뷰 카드도 전부 다시 그림** — `DetailScreen.view.tsx:328-330` · `components/ReviewCard.tsx:15`(memo 아님) · `DetailScreen.container.tsx:87, 104, 125, 156`(핸들러 매 렌더 새 함수).
   서버가 리뷰를 개수 제한 없이 주는데(위 '서버 경로' 절) 앱은 ScrollView 안 `map`으로 모두 그림(사진·아바타 포함). 상세 container는 Trip·Favorites·Auth를 다 구독해서 하트 하나, 일정 하나 바뀌어도 다시 그려지고, 그때 리뷰 카드 전부와 `planDays` 목록(`:216`), `inDay` 계산(`:190`, 날 수 × 일정 수)이 다시 돔. 그리고 ReviewWrite로 가는 인자 만들기가 두 벌(`:87-102` 수정, `:248-254` 새로 쓰기).
   제안: `ReviewCard`를 `memo`, 넘기는 핸들러는 `useCallback`(placeId·토큰은 ref), 처음 5개 + '리뷰 N개 더 보기'(서버에 limit 붙이는 건 그다음). `planDays`·`inDay`는 `useMemo`, ReviewWrite 이동은 `goReviewWrite(existing?)` 하나로. 효과 작음~중간(리뷰 많은 장소) / 위험 작음.

5. **[의심] 지도를 끌 때마다 `mapPadding` 새 객체를 지도에 다시 넘김 + 제목줄 높이 56을 두 곳에 박아 둠** — `CategoryScreen.view.tsx:195` · `:228`.
   `onRegionChangeComplete` → 부모 `setRegion` → view 다시 그림 → `mapPadding={{ top: insets.top + 56, …, bottom: Math.round(h * 0.45) }}`이 매번 새 객체. react-native-maps는 prop이 바뀌면 네이티브 `setPadding`을 다시 부를 수 있어(안드로이드에서 끌기 끝날 때 살짝 튀는 원인일 수 있음 — 실기기 확인 필요). 56은 SubTop 높이와 같은 숫자를 검색줄(`:228`)에도 따로 씀. 루트 `style={{ flex: 1, backgroundColor: mix.bg }}`도 인라인.
   제안: `const padding = useMemo(() => ({ top: insets.top + SUBTOP_H, right: 0, left: 0, bottom: Math.round(h * 0.45) }), [insets.top, h])`, 56은 kit의 SubTop 높이 상수로(없으면 만들기). 효과 작음 / 위험 없음.

6. **[의심] 검색 버튼(제출)과 0.35초 자동 검색이 같은 검색어를 두 번 적용** — `CategoryScreen.container.tsx:109-114` · `:187`.
   치자마자 키보드 검색을 누르면 `onSubmit`이 `applyQuery(input)`을 부르고, 아직 안 지운 타이머가 0.35초 뒤 또 부름. 검색어만 있으면 setState 값이 같아 조용하지만, '오사카 라멘'처럼 도시 이름이 있으면 `moveTo`가 두 번 — 지도 애니메이션 두 번, 그 사이 누른 핀 선택이 지워짐, `areaLabel`·`searchedAt` 다시 씀.
   제안: 마지막으로 적용한 검색어를 ref로 기억해 같으면 건너뜀(또는 제출 때 타이머 id를 ref로 받아 `clearTimeout`). 효과 작음 / 위험 없음.

7. **[의심] 유튜버 추천 장소 id로 핫페퍼 사진을 물을 수 있음** — `hooks/useHotpepperPhotos.ts:60` · `DetailScreen.container.tsx:40-42` · `CategoryScreen.container.tsx:118`(유튜버 목록이 `usePlacesInBounds.ts:53`에서 섞임) · `usePlaces.ts:59`(`id: row.id as string`), `usePlaceDetail.ts:97`(`thumbnail_url ?? ""`).
   핫페퍼 요청은 `source`를 보지 않고 "맛집·카페이고 사진 없는 곳"의 id를 `/places/photos?ids=`로 보냄. 유튜버 장소는 다른 표(`youtuber_places`) id라, 사진이 비어 있으면 places 표의 같은 번호 장소 사진이 붙을 수 있고, 캐시(`known`)도 id 문자열 하나로 같이 씀. 유튜버 장소는 대부분 사진이 있어 지금은 거의 안 탈 것(id가 숫자인지 UUID인지 확인 필요 — UUID면 요청 낭비만).
   제안: `want` 거르기에 `p.source !== "youtuber"` 한 줄(타입 `P`에 `source?` 추가). 효과 작음(엉뚱한 사진·헛요청 예방) / 위험 없음.

문제없던 것: 이번 범위에 안 쓰는 import는 이미 적힌 `radius` 하나뿐(나머지 import는 다 씀). 인증이 필요한 상세 요청(리뷰 삭제·신고)은 authFetch, 상세 조회는 sessionFetch. 상세·지도 목록·전체 검색 모두 `alive`·요청 번호로 늦은 응답을 버림. 도보 경로(`useRouteInfo`)는 위치를 소수 넷째 자리로 묶은 키 캐시라 다시 그려도 재요청 없음. 허브 저장한 곳 정렬은 `useMemo` + `domain/geo`로 이미 고쳐짐(12-23 5번 중 일부), 허브 도시 목록도 `useMemo`. 시트 목록은 FlatList + memo 카드 + 안정 `renderItem`·`keyExtractor`, 허브 가로 줄은 최대 10칸이라 ScrollView로 충분.

## 2026-12-26 08:34 회차 — 홈 탭

범위: master 27f73d4의 `screens/home/HomeScreen.*`·`homeShared.ts`·`hooks/useWeather|useExchangeRate|useYoutuberPicks`·`components/sections/*`. 코드만 읽음(tsc·실기기 확인 없음).
뺀 것(위 '오늘·내 정보 최적화 제안(12-25 06:34)'·'홈(12-02)'에 이미 있음): view가 `useTaviPick`·`useLatestTalk`를 직접 부름·장소 열기 두 벌(1), 일본어 빼기·사진 먼저 정렬 두 벌·렌더마다 다시 계산(2), container `filledDays`·인라인 핸들러(3), 날씨 캐시 없음·상세 재요청(4), `hhmm`/`scheduleTime` 두 벌(8), `outerStyle={{ flex: 1 }}`·`width: 48/200`(11), `getTripPhase` 두 번, `PlaceThumb`·`PLACE_CATEGORY_ICON`·`timeAgo` 위치, `useTaviPick` 카테고리 상태(12-02 1·3), 홈 스택 `ReviewWrite` 등록. 위에서부터 우선순위.

1. **[확실] 앱을 켜면 여행을 읽기 전에 기본값으로 날씨·가볼 곳을 먼저 요청하고 버림** — `HomeScreen.container.tsx:26-27, 37` · `HomeScreen.view.tsx:82` · `contexts/TripContext.tsx:119`(activeTrip 처음엔 null, `:456-463`에서 기기 저장본을 비동기로 채움).
   첫 렌더에 `city = "Tokyo"`로 `useWeather`가 `/weather`(40초 제한)를, `useTaviPick("")`이 지역 없는 `/places` 첫 페이지(+핫페퍼 사진 `/places/photos`)를 보냄. 몇 ms 뒤 저장본으로 오사카 여행이 들어오면 둘 다 다시 요청하고 앞의 응답은 `alive`/`requestId`로 버림(요청 자체는 취소 안 됨). 잠든 서버엔 첫 진입 요청이 2배.
   제안: container의 `tripLoading`을 넘겨 기다림 — `usePlaces`엔 이미 `skip` 인자가 있음(`usePlaces.ts:146`) → `useTaviPick(region, skip)`로 전달, `useWeather(city, { skip })`도 같은 방식. 여행이 없다고 확정되면(`tripLoading=false`) 그때 도쿄/전체로 받음. 효과 중간(콜드스타트 첫 화면 요청 수) / 위험 작음(여행 없는 사용자는 저장본 읽기 몇 ms 늦게 시작).

2. **[의심] 백그라운드에서 돌아오면 오늘 화면이 그대로** — `HomeScreen.container.tsx:30-35, 39, 49` · `homeShared.ts:58-61`(`daysUntil`).
   날씨·환율 새로고침은 `useFocusEffect`뿐인데, 앱을 백그라운드에 뒀다가 다음 날 오늘 탭으로 돌아오면 탭 포커스 이벤트가 안 남. `todayStr`·`getTripPhase`·`daysUntil`도 렌더 때만 계산하고, TripContext의 AppState 처리(`TripContext.tsx:511`)는 실패했을 때만 다시 받아 재렌더가 보장되지 않음 → D-day·'N일차'·오늘 일정·기온·환율이 전날 값으로 남을 수 있음(여행 중 밤새 켜 둔 경우가 전형).
   제안: container에 `AppState` 'active' 구독 하나 — `refreshWeather()`·`refreshRate()` 호출 + 날짜가 바뀌었으면 `setToday(ymd(new Date()))`로 재렌더(그 값을 `todayStr`로 씀). 실기기에서 하루 넘겨 확인 필요. 효과 중간 / 위험 작음.

3. **[확실] view가 안 쓰는 props 2개 + 그 때문에 Auth 구독** — `HomeScreen.container.tsx:24, 46, 63` · `homeShared.ts:8, 27`.
   `nickname`·`exchangeRateDiff`는 `HomeProps`에 있고 container가 넘기지만 `HomeScreen.view.tsx`에서 한 번도 안 읽음(주인공 카드에서 인사 문구를 뺀 뒤 남은 것). `useAuth()`는 nickname 하나 때문에 불려서 토큰 갱신 등 AuthContext 값이 바뀔 때마다 오늘 화면 전체가 다시 그려짐.
   제안: 두 props와 `useAuth` 줄 삭제(테스트 `__tests__/screens/HomeScreen.view.test.tsx` props도 정리). 효과 작음~중간(위 12-25 1번 memo와 같이 하면 효과) / 위험 없음.

4. **[확실·충돌은 의심] 도시 사진 고르기에 가드 없음 + 소문자 fallback 키** — `HomeScreen.view.tsx:138`.
   `CITY_META[trip.city].image`는 옵셔널 체이닝이 없어 서버가 CITY_META에 없는 키를 주면(code-review 위쪽 '니루톡 프로필 도시 키 tokyo' 메모처럼 소문자·옛 키) 홈이 TypeError로 죽음. 같은 화면의 `getCityLabel`·`onPressWeather`(`container:78`)는 `?.`로 막고 있음. 그리고 fallback `"tokyo"`는 실제 키(`"Tokyo"`, `constants/cities.ts:44`)와 달라 쓰이면 역시 undefined(지금은 `season[0]`이 늘 있어 안 탐).
   제안: `(CITY_META[trip?.city as TripCity] ?? CITY_META[season[0]?.city ?? "Tokyo"]).image` 한 줄로. 효과 작음(드문 충돌 예방) / 위험 없음.

5. **[확실] 도시 바뀜 때 앞 요청을 취소하지 않음** — `hooks/useWeather.ts:28-56` · `utils/weatherApi.ts:9-19`.
   `getJson`은 AbortController를 갖고 있지만 바깥에서 signal을 못 넘겨, 1번처럼 도시가 바뀌거나 탭을 오가며 `attempt`가 올라가도 앞 요청(서버 40초 + Open-Meteo 10초 재시도)이 끝까지 돌고 결과만 버림. 서버 실패 시 Open-Meteo 재시도까지 이어져 외부 호출이 하나 더 생김.
   제안: `fetchWeather(q, signal?)`로 signal을 받아 `getJson`의 컨트롤러와 묶고, effect cleanup에서 `abort()`. 12-25 4번(날씨 모듈 캐시·inflight)과 같이 하면 한 번에. 효과 작음 / 위험 작음.

6. **[확실] 인라인 객체 스타일 몇 개가 렌더마다 새로 생김(11번에 빠진 것)** — `HomeScreen.view.tsx:191` 루트 `{ flex: 1, backgroundColor: mix.bg }`, `:193` `contentContainerStyle={{ paddingBottom: rhythm.block }}`, `:264` `StripBannerSlot style={{ marginTop: rhythm.block }}`. 값은 토큰이라 하드코딩은 아니지만 `s`에 넣는 게 규칙에 맞음(`StripBannerSlot`가 memo면 매 렌더 새로 그려짐).
   제안: `s.root`·`s.scroll`·`s.banner`로 옮김. 11번 `outerStyle={{ flex: 1 }}`(`s.cellOuter`)와 한 커밋. 효과 작음 / 위험 없음.

7. **[확실] 같은 PhotoTile 줄 그리기가 두 벌** — `HomeScreen.view.tsx:96-111`(`tileRow`) · `components/sections/YoutuberPickRow.tsx:14-23`.
   둘 다 `PhotoTileRow` 안에 `uri/category/title(name_ko||name)/sub(PLACE_CATEGORY_LABEL)`를 똑같이 채움(가볼 곳만 rating·badge 추가). 유튜버 줄은 `PLACE_CATEGORY_LABEL[pl.category ?? ""] ?? undefined`까지 같은 식.
   제안: `components/sections/PlaceTileRow.tsx`(places, onPressPlace, showRating) 하나로 두 곳이 씀 — 12-25 1·2번으로 container에서 장소 열기를 하나로 합칠 때 같이. 효과 작음(모양 규칙 한 곳) / 위험 없음.

문제없던 것: `useYoutuberPicks`는 `alive`로 늦은 응답 버림 + 표 읽기는 모듈 캐시(`loadYoutuberRows`)라 지역이 ""→도시로 바뀌어도 네트워크 재요청 없음. 환율은 모듈 캐시·inflight·실패 시 포커스 재요청. `usePlaces`·핫페퍼 사진은 첫 페이지 캐시·`asking` Map으로 홈과 일정 탭이 같은 지역을 동시에 불러도 요청 하나. 홈 목록은 최대 8~16칸 가로 줄이라 FlatList 불필요. 홈 쪽에 인증 필요한 요청 없음(Authorization 누락 해당 없음).

## 테스트 76·77차·서버 62~65차에서 본 의심점 (2026-12-26 03:34 KST 오토파일럿, 고치지 않음)

- 서버 `data/placeNameKoGarbage.json`(65차, **먼저 볼 것**): 문구 목록에 '스시'·'콜롬비아'가 있어 사전의 寿司·寿し·コロンビア 정상 번역도 `cleanNameKo`에서 null → 앱엔 일본어 원래 이름. 26회차에 '서로 다른 가게 8곳 넘게 붙은 한국어 이름'으로 넣은 것이라 빼면 엉뚱한 가게가 '스시'로 보일 수 있음 → 제안: 목록에서 빼되 사전 값이 정확히 일치하는 키(寿司 등)만 살리는 예외. 영향 작다.
- 서버 사전 중복 키(65차): 'らんぷ亭\r'(램프테이)·'らんぷ亭'(람프테이) 값이 다름, 'サンスイ 渋谷店 Part 2' NBSP 중복. びっくりドンキー Common 1차↔6차 기록 어긋남. 영향 작다.
- 서버 `utils/signPhotos.js` `isPhotoPath`(62차): 'hello' 같은 아무 글자도 경로로 봐서 서명 실패 시 칸이 null로 지워짐. 캐시 크기·TTL 환경값 0은 `||` 때문에 무시. 영향 작다.
- 서버 `utils/hotPosts.js`(63차): days·limit에 0·0.5면 하한 1 대신 기본값, 음수 조회수 검사 없음. `nicknameError` 앞뒤 공백 안 자르고 그대로 저장 가능. 영향 작다.
- 서버 `middlewares/errorHandler.js`(64차): 413 외 모든 4xx(404 포함)가 '요청 형식이 올바르지 않아요' — 없는 항목과 구별 안 됨. 띠배너 `pickStripBanner` sort에 true→1, image_url 공백 저장. 영향 작다.
- 앱 `domain/scheduleStatus`(76차): 지난 일정 바로 뒤 시간 없는(00:00) 일정이 '다음 갈 곳'으로 강조. `getTripPhase` 끝 날<시작 날이면 totalDays -1. 환율 `parseAmountInput('.5')`→5. 영향 작다.
- 서버 `routes/community.js`(66차): offset 1e21이면 첫 페이지, 프로필 번호 '1e3'·'0x10'·'-3' 통과, 프로필 글 수 조회 오류 무시해 0, 임시저장 지우기 실패 무시로 여러 개 쌓일 수 있음, 임시저장 조회 '07'≠7로 403. 영향 작다.
- 앱 `contexts/FavoritesContext` `addFavorites`(78차): 같은 호출 안 겹친 id([4,4])를 두 번 넣음 — 성지 목록에 같은 장소가 두 번이면 저장 중복·key 겹침. 영향 작다.
- 앱 니루톡 프로필(디자인 깎기 #686에서 봄): 도시 키 'tokyo'가 `getCityLabel`에서 '도쿄'로 안 바뀌고 뱃지가 '도쿄 — 아직' — 서버가 주는 키 확인 필요.
- 앱 `constants/cities.ts`·`styles`(77차): JAPAN_REGION 밖에 삿포로·후쿠오카·오키나와 등 중심, Okinawa ja 라벨 那覇, tones yellow 명암 2.1:1(그래픽 3:1 미달), foundation text.t2=t3. 영향 작다.

## 테스트 66~73차·서버 52~59차에서 본 의심점 (2026-12-26 00:34 KST 오토파일럿, 고치지 않음)

- 서버 `utils/rankPlaces.js` `smoothedRating`(52차, **가장 중요**): 별점이 null이면 `Number(null)=0`이라 평균 0점으로 계산 → 리뷰는 있는데 평점이 없는 장소(리뷰 전부 숨김·`getAvgRatingMap` 조회 실패 — 오류를 안 봄)가 리뷰 0개 가게보다 뒤로 밀림. 제안: null·undefined는 사전 별점(3.8)으로. 영향 중간(추천순).
- 서버 `utils/rankPlaces.js`(52차): `interestScore` 좌표 null → (0,0)(일본 상자엔 무관), `sortPlaces` 음수 limit이면 끝에서 n개 뺀 나머지, `brandKey`가 'Apple Store'의 store를 지점 꼬리로 뗌. 영향 작음.
- 서버 `routes/places.js`(52차): `/nearest` radius=0이 하한 1m가 아니라 기본 50m(`0 || 50`), `/photos` 중복 id를 안 걸러 60개 상한 칸을 차지. 영향 작음.
- 서버 `routes/weather.js`(53차): `lat=&lon=` 빈 값이 Number('')=0으로 400 대신 (0,0) 날씨 200. 영향 작음.
- 서버 `utils/hotpepper.js`(53차): shopInfo 카드 글자 앞뒤 공백을 안 잘라 ' 利用可 '가 null, budgetKo가 뒤집힌 범위(5000~1000)를 그대로. 영향 작음.
- 서버 `utils/osmImport.js`(53차, 51차 줄 보탬): planOsmWrites가 들어온 행 안 같은 osm_id 두 번이면 둘 다 insert. jsonb 열쇠 순서(길이·바이트순)와 pickOsmTags 순서가 달라 재임포트 때 매번 update일 수 있음(실DB 미확인).
- `screens/schedules/TripHistoryScreen.container.tsx`(66차): 정렬만 `Date.parse`(표시·분류는 localDay) → 날짜 빈 여행이 섞이면 NaN 비교로 순서 불안정. '앞으로' 묶음의 D-DAY 분기는 실행될 일 없음. 영향 작음.
- `screens/home/WeatherDetailScreen.container.tsx`(66차): `failed={failed || days.length===0}`라 첫 로딩 중에도 failed=true(view가 loading을 먼저 봐야 함), 진행 중 여행 end_date가 null이면 `.slice`에서 죽음(타입은 string). 영향 작음~중간.
- `screens/settings/SettingsScreen.container.tsx`(67차): 닉네임·이름 둘 다 비면 name이 null이 아니라 '' → 프로필 줄 빈칸. 프로필 요청 네트워크 실패 때 freshAvatar가 이전 사용자 값으로 남을 수 있음. 영향 작음.
- `screens/schedules/SchedulingScreen.container.tsx`(67차): 방문 장소를 다시 받는 동안 옛 여행 장소가 남음, 여행 바꾸기 실패 알림은 직전 상태가 loading일 때만. 영향 작음.
- `screens/schedules/components/TimeWheelPicker.tsx`(68차): 휠이 마지막 칸을 넘어 멈추면 `Math.round(y/44)`에 범위 제한이 없어 `onChange("undefined:30")`, value가 ''면 시 없이 ':00'. 제안: 인덱스 clamp·빈 값 기본 시각. 영향 중간(일정 시간 칸에 깨진 값 저장 가능).
- `components/ui/ImageGrid.tsx`(68차): 3장 이상일 때 작은 두 칸에 accessibilityRole·Label 없음(큰 칸만 '사진 1장째 크게 보기'). 영향 작음(접근성).
- `screens/auth/hooks/useOAuthPolling.ts`(68차): 5분 시간 초과로 포기할 때 안내 없이 버튼만 풀림. 의도인지 확인. 영향 작음.
- 서버 `utils/interestSignals.js` `interestFor`(54차): 캐시 1000명이 꽉 찬 상태에서 이미 있는 회원을 갱신해도 가장 오래된 다른 회원을 밀어냄(가득 참 검사가 `cache.delete(userId)`보다 먼저). userId 0은 없는 값 취급. 영향 작음.
- 서버 `utils/openingHours.js`(54차): '10:00-10:00'(여닫는 시각 같음)을 24시간 영업으로 읽어 영업 중 가산(+0.3). '24/7; Mo off'는 통째로 모름(안전한 쪽). 영향 작음.
- 서버 `utils/photoMigration.js`(54차): URL 파서가 '..'·%2e·%2F를 먼저 풀어 매핑의 원주소와 실제 복사 경로가 다를 수 있음(버킷 밖은 null이라 안전). `buildMappingSql`은 역슬래시를 그대로(standard_conforming_strings 기본값에선 정상).
- `screens/search/CategoryScreen.container.tsx` `cityIn`(69차): 검색어에서 도시 이름을 낱말 경계 없이 찾아 '우리나라 라멘' → 지도가 나라(Nara)로, 검색어는 '우리 라멘'. 영어 이름(nara·kobe)도 같은 위험. 제안: 앞뒤 공백·문자열 끝 경계. 영향 중간.
- `screens/search/DetailScreen.container.tsx`(69차, 63차 줄과 같은 점): 장소 이름이 비면 이름 빈 일정이 있는 날을 담긴 날로 볼 수 있음(추정).
- `screens/community/hooks/usePostDetail.ts`(70차, 63차 줄 보탬): 비로그인이면 `likeKnown = … || !userId`로 하트가 열리고 like-toggle이 토큰 없이 `{}`로 나가 401 뒤 되돌리기만 → 비로그인은 하트를 막거나 로그인 안내. 영향 작음~중간.
- `screens/home/hooks/useReviewWrite.ts`(70차): 한 번에 고른 사진 묶음 안 중복 uri는 안 거름, 딱 7일 된 리뷰는 수정 불가(`>=`) — 서버 7일 판정과 등호 방향 확인 필요. 영향 작음.
- `screens/home/hooks/useExchangeRate.ts`(71차): 최신 날짜에 KRW 칸이 없으면 예외 없이 exchangeRate=NaN·failed=false → 화면에 'NaN' 가능. 1시간 뒤 재요청 실패면 옛 환율+실패 안내가 함께. 시작일을 기기 시간으로 잡고 toISOString(UTC)으로 날짜를 만들어 한국 새벽엔 하루 어긋남. 영향 작음~중간.
- `screens/community/hooks/usePostCreate.ts`(71차): editPostId 0이면 새 글(POST)로, 뺀 사진도 올린 기록엔 남음. 영향 작음.
- `screens/home/HomeScreen.container.tsx`(72차): 여행 목록 받는 중 활성 여행 받기 실패면 tripLoading·tripLoadFailed 둘 다 true. 활성 여행이 없어도 tripDays에 오늘 일차가 남으면 옛 여행 일정을 오늘 일정으로. 영향 작음.
- `screens/settings/ProfileEditScreen.container.tsx`(72차): 겹쳐 누르기 막기가 uploading 뒤에만 걸려 권한 확인·고르기 창 중 다시 누르면 창이 두 번, 그동안 저장도 안 막힘. 영향 작음.
- `screens/home/translation/hooks/useRecentTranslations.ts`(73차): 저장소를 한 번 못 읽으면 `cache = []`로 굳어, 새 번역 하나 기록할 때 저장돼 있던 최근 기록을 덮어 지움. 제안: 읽기 실패면 쓰기도 건너뜀. 영향 작음~중간.
- `utils/koreanize.ts`(73차): 주소 번역 실패면 주소가 ''(이름은 원문으로) — 잠든 서버에선 일정 주소가 비어 들어갈 수 있음. 3000개 잘라내기가 처음 넣은 순서 기준(다시 쓴 번역도 앞으로 안 옴). 영향 작음.
- 서버 `utils/expoPush.js`(55차, 위 61~65차 줄 보탬): `chunk(arr, n)` n이 0·음수면 무한 루프(호출은 기본 100뿐), 200인데 JSON 깨짐·data 없음이면 sent 0·errors []로 조용히 끝남, 넘친 칸 TypeError 때 앞 묶음은 이미 보내 다시 보내면 중복 발송. `buildMessages` data 0·''이 객체 대신 그대로.
- 서버 `utils/eventBoards.js`(55차): `isEventOpen` 못 읽는 날짜면 비교가 늘 false라 계속 열림, is_open 'yes'·1도 열림. `eventPostError` 사진 필수가 `[null]`도 통과. 영향 작음.
- 서버 `routes/notices.js`(55차): DB가 data null이면 `data.map`에서 500(빈 목록이 맞음). 영향 작음.
- 서버 `routes/profiles.js` PATCH(57차, **개인정보**): profile_image로 남의 폴더(user-photos/u8/…) 서명 주소를 보내도 `unsignPhotoBody`가 경로로 되돌려 저장하고 응답·프로필 조회 때 새 서명 주소를 내줌 — 소유자 확인이 없어, 서명 주소를 한 번 본 다른 회원 사진을 내 프로필에 걸어 계속 공개할 수 있음. 제안: 경로가 `u<내 id>/`로 시작할 때만 받기. 형식 검사도 없음(숫자 저장). 영향 중간.
- 서버 `routes/images.js`(57차): POST는 인증·입력 검사가 없지만 2026-12-02부터 index.js에 연결 안 됨 → 파일 삭제 후보. `utils/translationCache.js` 메모리 2만 개 꽉 찼을 때 덮어쓰기도 다른 값 하나를 뺌(작음).
- 서버 `utils/tripReviews.js`(58차): place_id만 `Set.has` 엄격 비교 — 한쪽이 글자('3')면 리뷰 빠짐(user_id·trip_id는 String 비교). `utils/tieredPage.js` offset NaN이 그대로 범위로, `utils/badges.js` cityBadges 글자 id가 NaN으로 in 조건에·정렬 비교가 0을 안 돌림. `routes/bookings.js`는 인증이 전혀 없지만 연결 끊김 → images.js와 같이 삭제 후보. 영향 작음.
- 서버 `utils/reviewCount.js`(59차): places update의 error를 안 봐 리뷰 수 쓰기 실패가 조용히 지나감, placeId undefined도 그대로 eq로. (badgeCalculator HOT NaN·pushTarget 'toString'은 위 61~65차 줄과 같음 — 59차가 테스트로 고정.) 영향 작음.
- 서버 `routes/animePilgrimage.js`(56차): `/titles/:id/spots`에서 spot_id null 성지가 osm_id null 장소 행과 짝지어짐(Map 키 null·undefined끼리 같음) → 즐겨찾기가 엉뚱한 장소에 붙을 수 있음(영향 중간). `/titles` 만료 뒤 재조회 실패 때 캐시 시각을 안 바꿔 DB 장애 중 요청마다 다시 읽음(travelAlerts는 20회차에 1분 쉼으로 고침), data null이면 500, 빈 목록도 10분 캐시.
- 서버 `routes/travelAlerts.js`(56차): item에 null 섞이면 500, remark ''이면 기본 문구 대신 빈칸(`??`), resultCode null이면 502, 만료 뒤 키 없으면 지난 값이 있어도 500(키 확인이 대체보다 먼저). 영향 작음.
- 서버 `utils/facilityImport.js`(56차): CSV 좌표 빈 칸이 Number('')=0으로 '좌표 이상 ,' 건너뜀(문구만 어색), mergeFacility 기존 값 {}면 기본값 안 붙음. 영향 작음.

## 테스트 61~65차·서버 47~51차에서 본 의심점 (2026-12-25 23:34 KST 오토파일럿, 고치지 않음)

- 서버 `utils/imageSources.js` `validateImageSource`: 포트가 깨진 주소(`https://instagram.com:abc/x.jpg`)는 URL 파싱 실패 → 호스트 빈 값 → 막힌 곳(인스타그램 등) 검사를 건너뜀. `original_url`이 `https://`만이어도 통과해 display_url이 됨. 제안: 파싱 실패면 거절. 영향 중간(이미지 출처 원칙).
- 서버 `utils/expoPush.js` `sendExpoPush`: Expo 응답 data가 보낸 수보다 길고 넘친 칸이 DeviceNotRegistered면 `part[i].to`에서 TypeError로 묶음 전체 실패. 제안: `part[i]` 없으면 건너뜀. 영향 작음.
- 서버 `utils/pushTarget.js` `parseTripTarget`(49차): city에 'toString' 같은 이름을 주면 `PUSH_CITIES[city]`가 프로토타입 메서드를 찾아 통과 → 관리자 푸시 대상 검증 구멍(관리자만 부르므로 피해 작음). 제안: `Object.hasOwn`. 영향 작음.
- 서버 `utils/hotPosts.js` `hotParams`(49차): days·limit 0이면 하한 1이 아니라 기본값(`|| d`). `utils/tieredPage.js`: count()가 실패값이면 skip이 안 줄어 다음 묶음 앞부분이 빠짐. `utils/placeNameKo.js` `cleanNameKo`: 문자열 아닌 값이 그대로 나감. 모두 영향 작음.
- 서버 `utils/badgeCalculator.js` `calculateBadges`(50차): view_count가 없으면 HOT 점수가 NaN → 예약·리뷰가 많아도 HOT 뱃지 안 붙음. 제안: `(view_count ?? 0)`. latitude 0을 값 없음으로 봄(일본엔 무관). 영향 중간(뱃지).
- 서버 `utils/translationCache.js` `translateJa`(50차): 구글 번역 두 번째 100개 묶음이 실패하면 첫 묶음 결과가 메모리에만 남고 translations 표에 안 저장 → 재시작 뒤 다시 과금. 제안: 묶음마다 저장. 영향 작음~중간(비용). `utils/reviewCount.js`: places 업데이트 오류는 조용히 넘어감.
- 서버 `utils/nickname.js`: 길이를 앞뒤 공백 자르기 전에 셈(공백까지 20자). 영향 작음.

- 서버 `utils/hotpepper.js` `nameMatches`: 지점명 정규식 `/([^\s]{1,8}店)$/`이 공백 없이 붙은 이름(すずや新宿店·松屋新宿店)에선 이름 맨 앞부터 잡아 이름 전체를 지움 → 같은 가게와도 짝이 안 됨. OSM 이름은 공백 없는 게 많아 핫페퍼 사진을 놓치고 있을 수 있음. 제안: 지점명은 마지막 공백 뒤 또는 '店' 앞 2~6자만 떼고, 뗀 뒤 비면 원래 이름으로 비교. 영향 중간(사진 수).
- `screens/schedules/hooks/useScheduleCategories.ts`: 재시도 횟수(3번)가 장소별이 아니라 훅 전체에 쌓여, 앞 장소가 다 쓰면 나중에 생긴 장소는 일시 실패 뒤 다시 안 받음. 제안: 횟수를 장소 id별 Map으로. 영향 작음.
- `screens/search/components/ReviewCard.tsx`: `created_at`을 `new Date()`로 그대로 읽음 — 리뷰 칸이 시간대 없는 시각이면 7일 수정 기한·날짜가 9시간 어긋남(domain/serverTime.ts 참고), 못 읽으면 'Invalid Date'. 리뷰 칸 실제 형식 확인 필요. 영향 작음.
- `screens/home/hooks/useReviewWrite.ts`(62차): 같은 created_at 시간대 문제. 7일 지난 리뷰 안내 때 `onAlreadyWritten`을 안 넘긴 화면은 그대로 남아, 새로 쓰면 409. 제안: 안내 뒤 기본으로 뒤로 가기. 영향 작음.
- `screens/community/hooks/usePostDetail.ts`(63차): 내 좋아요 여부를 못 받은 상태로 하트를 누르면 글만 다시 받고 안내 없음(눌러도 반응 없어 보임). likes-count 재요청은 토큰 없이 나감(숫자만 써서 영향 작음). 제안: 상태 모르면 토스트 '잠시 후 다시'. 영향 작음.
- `screens/search/DetailScreen.container.tsx`(63차): 일정 담기에서 같은 날 '이름이 같은' 장소면 이미 담긴 걸로 봐서 체인점 다른 지점을 못 담음. 제안: place_id로만 비교. 영향 중간(체인 많음).
- `screens/community/hooks/useProfile.ts`(64차): userId가 값에서 null로 바뀌어도 이전 프로필이 남을 수 있음(로그아웃 직후). 영향 작음. `useEventBoards` `eventDday`는 폰 날짜 기준(주석상 의도, 해외에선 D-n 하루 차이). `AddTripSteps` 도시 단계: 지역·도시 이름이 둘 다 '오키나와'라 같은 글자 두 줄.
- `screens/schedules/TripEditScreen.view.tsx`(65차): formatDate가 잘못된 날짜면 'Invalid Date'를 그대로 보여 줌(toLocaleDateString은 예외를 안 던져 try/catch 무용). 검색 핀 색 #FF6B6B 하드코딩, backBtn·numDot 스타일 안 씀. `components/ui/IconButton.tsx`: label 없으면 화면 읽기가 이름 없는 '버튼'. 모두 영향 작음.
- 서버 `utils/osmImport.js`(51차): buildOsmRow가 좌표 NaN·공백뿐인 이름도 행으로 만들고 id 없으면 osm_id 'node/undefined'. mergeOsmExtra는 태그를 JSON.stringify로 비교해 키 순서만 달라도 갱신. 다음 OSM 반영 전에 막을 것. 영향 중간(데이터 품질). `utils/interestSignals.js`: 캐시 꽉 찼을 때 있는 사용자 갱신에도 하나 더 지움(사소).
- `components/mix/SnapSheet.tsx`(62차): 사용자가 끌어 단계를 바꾼 뒤 부모가 같은 level을 다시 주면 안 돌아감(effect가 값 변화에만 반응). 의도인지 확인. 영향 작음.
- `screens/search/utils/placeActions.ts` `copyAddress`: 코어에서 빠질 react-native `Clipboard` 사용 → expo-clipboard로. 영향 작음(SDK 올릴 때).
- 서버 `utils/photoMigration.js` `legacyObjectOf`: `%2E` 칸 검사는 URL 파서가 먼저 접어 도달하지 않음(피해 없음, 죽은 갈래).

## 테스트 52~55차·서버 37~41차에서 본 의심점 (2026-12-25 20:34 KST 오토파일럿)

- [고침 #596] 서버 `routes/travelAlerts.js` 봉투 없는 응답을 '경보 0건'으로 30분 캐시·숫자 0 실패·'undefined단계' → autopilot/travel-alerts-guard(#594 위).
- [고침 #597] 서버 `routes/translation.js:59` `/speech-to-text` 공개 경로가 입력 검사 없이 유료 구글 STT 호출(앱·관리자 사이트 안 씀) → autopilot/remove-speech-to-text(#594 위)에서 삭제.
- [낮음] 서버 `translation.js:12` 구글 키 없으면 key=undefined, `:26` source ""면 언어 검사 건너뜀, `:133` 이미지 번역이 자기 서버 /translate를 HTTP로 다시 부름. `weather.js:119` forecast_days=0이 7일. `imageSources.js:188` attach "false"(글자)가 참, `:194` 사진 저장 실패 뒤 출처 행 지우기 오류 확인 없음. travelAlerts serviceKey URL 인코딩 없음.
- [고침 #590] 서버 `routes/push.js` 관리자 푸시 여행 조건 조회가 limit(5000) 한 번 → 1000행에서 잘림, user_ids null·""가 0번 회원 → autopilot/push-trip-paging(#589 위).
- [고침 #593] 앱 `HotPostsScreen` 날짜 "1225." → autopilot/hot-posts-date(#592 위).
- [중간] 서버 `routes/profiles.js:29` 토큰 없는 프로필 사진 업로드 주소 갈래(공개 profile-images) — 11월 preview APK 호환용으로 일부러 남김(주석). 새 빌드 배포 뒤 지우기.
- [낮음] 서버 `push.js:110` 1000명 in() 목록이 주소 길이 한계에 걸릴 수 있음. (`:144` 죽은 토큰 삭제 실패 로그는 #590에 추가.) `profiles.js:66` 닉네임 trim 없음·bio 검사 없음. `notices.js:17` data null이면 500. `animePilgrimage.js:21` 캐시 있으면 DB 오류를 로그 없이 지난 값.
- [고침 #612] 앱 음성 번역 빈 결과를 '⚠️ 번역 결과가 없어요.'로 결과 칸에 → 안내 창(autopilot/voice-empty-result, #592 위).
- [낮음] 앱 `usePlaceSearch.resolvePlace`가 지도 키 없을 때 key= 빈 값 요청(드묾).
- [고침 #601] 서버 `eventBoards.js` 시작 전 이벤트 '마감' 안내·`badges.js` 대표 뱃지 비교 비대칭 → autopilot/event-badge-fixes(#599 위).
- [낮음] 서버 39차(#599): `facilityImport.js` 이름 빈 ID가 '본 것'에 안 남음·status 등에 문구 바꾸기 안 걸림·data null TypeError·번역 키 없으면 전체 멈춤. `badges.js:9` 글자 user_id NaN. `badgeCalculator.js:56` 칸 없으면 HOT 점수 NaN. `reviewCount.js:8` 쓰기 오류 확인 없음. `requireAuth.js:19` 토큰 userId 글자 그대로.
- [고침 #610] 앱 일정 편집 장소 찾기 범위 밖 날 제목 '에 장소 추가' → autopilot/trip-search-title(#609 위).
- [낮음] 앱 55차(#609): 홈에서 여행은 있는데 tripPhase null이면 카드 '아직 만든 여행이 없어요'·아래 '○○에서 가볼 곳'으로 어긋남. 여행 중 지난 dayDate면 카드는 '오늘 남은 일정 없음'인데 '오늘 일정' 줄은 보임. 막힌 [추가] 누름이 줄 전체로 번짐(테스트 환경 — 실기기 확인 필요). scheduleTime '9:30' 그대로.
- [고침 #611] 서버 `translationCache.js` 중간 실패 때 과금된 번역 저장 안 됨·있는 원문 다시 넣을 때 eviction → autopilot/translation-save-partial(#608 위).
- [낮음] 서버 41차(#608): 반각 가나 번역 안 함·'・'만 있어도 구글, data null TypeError. `routes/bookings.js`·`images.js`는 server.js에 연결 안 된 죽은 파일인데 인증·소유 확인 없음 → 지우기 제안.
- [고침 #607] 서버 띠배너 부분 수정 ad_category:null로 광고 분류 지워짐·kind:'ad'만 400 → autopilot/strip-ad-category(#606 위).
- [중간] 서버 `utils/facilityImport.js:12` 일본 범위가 직사각형(위도 24~46·경도 122~146)이라 서울 좌표도 통과 — 다각형/한국 영역 빼기 제안(40차 #606).
- [낮음] 서버 40차: 띠배너 순서 바꾸기 ""·null을 0으로·트랜잭션 없음, 추가 때 순서 조회 실패 무시, 없는 번호 삭제 200, 시설 CSV를 JSON으로 보내면 400, 만료 없는 admin 토큰 통과, 사진 줄이기 실패 경고에 경로 없음.
- [고침 #604] 앱 둘러보기 허브 FAV_ICON에 locker·charging 없음 → autopilot/hub-fav-icons(#603 위).
- [낮음] 앱 54차(#603): TimeWheelPicker ':' 없는 값이면 '03:undefined'·한 자리 시(9:30)면 시 휠이 안 움직임. kit Button loading 때 안 흐려짐. 사진 주소 거르기가 부품마다 다름(kit PlaceAsset은 안 거름). FlowHeader '3 / 2'.
- [고침 #602] 앱 이미지 번역 대문자 .PNG → image/jpeg(autopilot/image-png-case, #598 위). 여행후기 쓰기는 여행 목록 오류여도 남은 목록을 안내 없이 보여 줌(의도일 수 있음)(53차 #598).

## 테스트 49~51차·서버 33~36차에서 본 의심점 (2026-12-25 19:34 KST 오토파일럿)

테스트는 현재 동작을 기대값으로 둠(코드 안 고침). 고치면 해당 테스트 기대값도 같이. 화면 테스트는 51차로 import 0번 소스가 1줄 re-export·types만 남음 — 다음 화면 테스트는 갈래 많은 1~2번 소스나 안 탄 갈래 위주로.
- [중간] 서버 `routes/users.js:115` 회원 탈퇴 — auth_providers 조회 오류를 무시하고 카카오·구글 연결 해제 없이 연결 행을 지운 뒤 'completed'(34차 #582). apple 등 다른 연결도 해제 없이 completed. 제안: 조회 오류면 500, 모르는 연결은 결과에 표시.
- [중간] 서버 `routes/community.js:550` likes-count `?user_id=`로 인증 없이 남의 좋아요 여부 노출(35차 #586). 앱 #504가 토큰을 붙이는 1단계, **서버를 토큰(optionalAuth의 req.userId) 기준으로 바꾸는 2단계는 아직 어느 브랜치에도 없음** — #504가 들어간 앱이 깔린 뒤에 할 것(옛 앱은 liked를 못 받게 됨).
- [낮~중] 서버 `community.js:205·269` 글쓰기·수정 제목·본문·category 검사 없음. `:222` 여행후기 7일 창이 종료 후만 봐서 종료일이 미래인 여행도 후기 가능(정책 확인). `:402` 댓글 목록만 is_draft 확인 안 함. `:581` 신고 reason 타입·길이 검사 없음.
- [낮음] 서버 `routes/users.js:65·96` 전화번호 형식 검사 없음·잘못된 입력도 500. `favorites.js:78` 일괄 저장 500 넘으면 앞 500만(표시 없음)·중복/0/음수 count 포함.
- [고침 #579] 서버 `schedules.js` PATCH trip_day_id:null이 소유 확인을 건너뜀·reorder 같은 id 반복 → autopilot/schedule-patch-guard(#578 위). 남은 것: reorder 건마다 update(중간 실패 시 일부만), POST 맨 뒤 순서 조회 오류 무시(33차).
- [낮음] 앱 `TripEditScreen.view` formatDate가 이상한 날짜에 'Day 1 | Invalid Date'(49차 #580, #503과 같은 유형). 검색 결과·PhotoCard가 photoUrl로 안 걸러 dummy 주소도 그림.
- [낮음] 앱 고객센터·개인정보 처리방침 문의 주소가 옛 이름 support@tavi.app(50차 #584) — 새 주소는 사용자 확인 필요.
- [중간] 서버 `routes/admin.js:28` 관리자 로그인 제한이 cf-connecting-ip 헤더 칸 — 헤더만 바꾸면 무력화, 5000칸 넘으면 clear()(36차 #588). 이미 결재 대기 #494(admin-login-ip)가 막음 — **#494와 #588을 둘 다 합치면 36차의 '5000칸 clear'·'PATCH 공지 빈 제목' 고정 테스트 기대값을 고칠 것**. 그 밖에 GET /reviews 신고 전체 limit 없이 읽기(1000행 상한), hide 'false'도 숨김, 글 삭제 트랜잭션 없음, translated·name_ko 글자 아니면 500, 사진 10장 상한 경쟁(36차).
- [낮음] 앱 둘러보기 카테고리 검색어 속 도시 이름을 부분 일치로 찾아 '우리나라 음식'→나라(奈良)로 이동(51차 #587). 장소 상세 '일정에 담기'가 이름 같은 다른 장소를 담긴 것으로 봄. 여행 기록 묶음이 다 비면 문구 없음.

## 테스트 44·45차·서버 28·29차에서 본 의심점 (2026-12-25 17:34 KST 오토파일럿)

테스트는 현재 동작을 기대값으로 둠(코드 안 고침). 고치면 해당 테스트 기대값도 같이.
- [중간] 서버 `routes/admin.js:402` 리뷰 목록 — 신고 수 읽기 오류를 무시하고 reportCount 0으로 줌 → 신고된 리뷰가 신고 없는 것처럼 보임(28차 #564). 제안: 오류면 500 또는 reportCount null.
- [중간] 서버 `server.js:86` — 포트가 이미 쓰이면 실제로 안 떴는데 '🚀 API 서버 실행'을 찍고 exit 0(Express 5 listen 콜백이 오류를 안 봄, 29차 #567에서 재현). 제안: 콜백에서 err면 exit 1.
- [낮음] 서버 `routes/auth.js:226` 카카오 응답을 기다리는 사이 세션이 지워지면 500(사용자 행은 이미 생성). `travelAlerts.js:56` 망가진 item이면 지난 캐시가 있어도 500, `:38` MOFA_SERVICE_KEY를 encodeURIComponent 없이 붙임. `server.js:38` 필수 환경변수 문구는 사실상 JWT_SECRET에만 나옴(29차).
- [중간] 서버 `routes/auth.js:453` 테스트 로그인 — 계정 조회 오류를 '계정 없음'으로 보고 새로 만들려 함(unique면 500, 아니면 중복 계정). 제안: 조회 오류는 바로 500.
- [낮음] 서버 `routes/admin.js:446` 리뷰 삭제 — place_id 조회 오류 무시 → 리뷰 수를 다시 세지 않아 어긋날 수 있음. `admin.js:128` 이벤트 글 수 세기 오류도 post_count 0으로 무시.
- [낮음] 앱 `screens/auth/hooks/useOAuthPolling.ts:94` — onError가 시작 실패에서만 불리고 consume 실패(117)·만료(131)에선 알림만 → 부르는 쪽이 실패를 모름(44차 #563).
- [중간] 앱 `utils/koreanize.ts:85` — 번역이 실패·지연되면 장소 이름이 일본어 원문 그대로(`korean(p.name) ?? p.name`), 주소는 빈 값 → 일본어 금지 규칙(DESIGN.md)과 어긋남(45차 #566).
- [낮음] 앱 `screens/community/BoardScreen.container.tsx:40` onRefresh에 finally 없음 → refreshPosts가 던지면 스피너가 안 꺼짐. `useMyPosts.ts:52` 다시 받기 실패 시 보던 목록이 오류 화면으로 바뀜, 비로그인엔 로그인 안내 대신 '아직 쓴 글이 없어요'(45차).
- [낮음] 앱 `domain/scheduleStatus.ts:41` — 시간 미정(00:00) 일정이 앞에 있으면 '지금'이 되고 14시 일정은 later(45차).
- [낮음] 앱 `utils/weatherApi.ts:29` — 400 같은 4xx도 Open-Meteo로 대신 받음. `screens/search/utils/placeActions.ts` hasCoords가 0,0도 좌표로 봄(데이터에 0,0이면 엉뚱한 길찾기).

## 테스트 43차·서버 27차에서 본 의심점 (2026-12-25 16:34 KST 오토파일럿)

테스트는 현재 동작을 기대값으로 둠(코드 안 고침). 고치면 해당 테스트 기대값도 같이.
- [중간] 서버 `/delete-account`가 main에서 404 — server.js는 `public/delete-account`를 연결하지만 폴더는 결재 대기 `autopilot/release-rest`(49ae113)에만 있음. Play 외부 계정 삭제 URL이라 출시 전 필요(서버 27차 #562).
- [중간, 지금은 영향 없음] 서버 routes/bookings.js — 인증·소유 확인 없음(수정·삭제가 아무 번호나), 없는 번호(PGRST116) 500. 연결이 끊겨 있으니 다시 연결 전에만 막으면 됨.
- [낮음] 모르는 경로 404가 Express 기본 HTML, `X-Powered-By` 노출.
- [낮음] 앱 ImageLightbox — initialIndex가 장 수 이상이면 잘라내지 않아 '6 / 3'·FlatList initialScrollIndex 경고(43차 #560).
- [낮음] 앱 useProfile — userId가 null로 바뀌어도 이전 사람 profile·photos가 남음(43차 #560).

## 일정·여행·즐겨찾기·프로필 서버와 TripContext 쓰기 제안 (2026-12-25 16:34 KST 오토파일럿 하위 작업 b)

범위: 서버 `routes/schedules.js`·`routes/trips.js`·`routes/favorites.js`·`routes/profiles.js`(+ 이것들이 부르는 `utils/signPhotos.js`), 앱 `contexts/TripContext.tsx`의 여행·일정 쓰기와 그것을 부르는 화면. 기준: 앱 origin/master 25cd744, 서버 origin/main 2a7c0d7. 코드만 읽었고 실기기·실제 DB로는 확인하지 않았다(JS 날짜 넘김만 node로 확인).
뺀 것(이미 있음): 일정·여행 PATCH 받는 칸 고르기·Day 소유 확인·여행 기간 상한(12-02 서버 절 2~4, 지금 main에 들어가 있음), reorder 중복 id·일부 목록과 추가 때 마지막 순서 조회 오류 무시, 즐겨찾기 count·단건 정수 검사(06:34 표), 즐겨찾기 1000개 자름(26회차), 닉네임 검사·upload-url 인증(55회차·12-18), trips city 검사(10:34 표 — city 칸이 enum `public.city`라 틀린 값은 22P02→400으로 이미 막힘), TripContext value 메모·axios 두 벌(12-24 21:34 절 6·9), deleteTrip 판단 순서(12-02 일정 절 1).
결재 대기 브랜치 확인: 서버 `origin/autopilot/*`를 `git diff origin/main...브랜치`로 이 네 파일을 고친 것을 찾았다 — owner-field-guard(받는 칸 고르기, 이미 main에 같은 내용), server-tests-3(여행 만들기 날짜 YYYY-MM-DD만), ranking-trip-main·ranking-trip-route(쓰기 뒤 관심사 캐시 비우기만), trip-copy(아래 1). 앱은 card-near-trip·map-cache-clear가 TripContext에 캐시 비우기 줄만 더함. 아래 10건은 어느 브랜치도 고치지 않았다(1은 브랜치가 있으나 결재 대기).

1. **[높음] 지난 여행 '이 일정으로 새 여행'이 지금 항상 실패함** — 앱 `screens/schedules/PastTripScreen.tsx:26,193-200`, `screens/schedules/components/AddTripModal.tsx:139`, `contexts/TripContext.tsx:319-320`, 서버 `routes/trips.js`(main에 `/:id/copy` 없음).
   문제: 앱 master는 장소가 있는 지난 여행 맨 아래에 버튼을 보이고 `POST /trips/:id/copy`를 부르는데, 서버 main에는 그 경로가 없어 404 → 창 안에서 '생성 실패'(그 토스트도 창에 가려 안 보임, 위 1634 절 1). 12-17 HISTORY에 "서버 trip-copy #137 결재 대기라 404"로 적힌 뒤 그대로다. 서버 `autopilot/trip-copy`(009b169)는 main과 `git merge-tree`로 충돌 없이 합쳐진다(확인).
   고치는 법: #137 결재·합치기(Render 자동 배포). 미룰 거면 앱에서 버튼을 잠시 숨김(`PastTripScreen.tsx:193`).

2. **[낮음] trip-copy의 시작일 검사가 없는 날짜를 받아 줌** — 서버 `autopilot/trip-copy` `routes/trips.js` `/:id/copy` 첫 줄들.
   문제: `/^\d{4}-\d{2}-\d{2}$/` + `new Date()`만 봐서 `2026-02-30`이 통과하고 JS가 `2026-03-02`로 넘긴다(node로 확인) → 고른 날과 다른 날로 여행이 생김. 앱 달력은 이런 값을 안 보내므로 실제 영향은 작다. 같은 문제를 server-tests-3(fd445bd)가 `POST /trips`에서 `parseDay`(되돌린 글자 비교)로 고쳤다.
   고치는 법: 두 브랜치를 합칠 때 copy도 `parseDay`를 쓰게(한 줄). 합치는 순서는 server-tests-3 → trip-copy가 편함.

3. **[중간] 프로필 사진 칸에 남의(또는 아무) 비공개 버킷 경로를 넣으면 서버가 계속 서명해 줌** — 서버 `routes/profiles.js:55-72`, `utils/signPhotos.js:16-23,41-46,128-176`. 같은 구멍이 `routes/community.js:205,269,330`(글 image_urls)·`routes/places.js:649,724`(리뷰 image_urls)에도 있다.
   문제: PATCH가 `profile_image`를 문자열 검사 없이 저장하고, 읽을 때 `signPhotoRows`는 `isPhotoPath`(아무 상대 경로) 모양이면 누구 폴더인지 보지 않고 `user-photos`에서 서명한다. 서명 주소 안에 경로가 그대로 있으므로 글 사진을 한 번 본 사람은 그 경로(`u5/post/<무작위>.jpg`)를 자기 프로필·글에 넣어 두고, **원래 글이 숨김·차단·삭제돼도(파일이 남아 있는 한) 계속 새 서명 주소를 받을 수 있다** — 비공개 버킷으로 옮긴 이유(사진 접근 계획)를 우회한다. 경로를 만드는 `issuedUserPhotoPath(value, ownerId)`(:50)는 이미 있는데 쓰기 쪽에서 안 쓴다.
   고치는 법: 쓰기 라우트(`unsignPhotoBody` 뒤)에서 값이 경로면 `issuedUserPhotoPath(v, req.userId)`가 아니면 400, 옛 공개 주소(`https://…/public/…`)는 지금처럼 통과. 한 곳(`utils/signPhotos.js`의 `checkOwnPhotos(req)` 같은 미들웨어)에 두고 네 라우트에 붙인다. 테스트: 남의 `u<번호>/…` 경로로 PATCH → 400.

4. **[낮음] 프로필 소개·사진 칸 형식 검사 없음** — 서버 `routes/profiles.js:57-70`.
   문제: 닉네임만 `nicknameError`로 보고 `bio`는 길이·형식 검사 없이 저장한다(JSON 본문 기본 한도 100kb까지 → 소개 한 칸에 수만 자). `profile_image`가 숫자·객체여도 그대로 update로 간다. 앱 편집 화면은 짧게 보내지만 서버가 마지막 문이다.
   고치는 법: `bio`는 `undefined|null|string` 그리고 앱 화면 한도(예: 150자)까지, `profile_image`는 `undefined|null|string(≤512)`만. `utils/nickname.js`처럼 `utils/profileFields.js`에 모아 테스트.

5. **[중간] 일정 순서 저장이 일정마다 따로 update(최대 200번)라 중간 실패 시 순서가 반쯤 섞여 남음** — 서버 `routes/schedules.js:112-116`.
   문제: `Promise.all(ids.map(update))` — 한 요청에 Supabase 왕복이 일정 수만큼 동시에 나가고(무료 서버에서 연결이 몰림), 하나라도 실패하면 이미 성공한 줄은 새 순서, 나머지는 옛 순서로 남는데 앱은 실패로 보고 화면을 옛 순서로 되돌린다(`TripContext.tsx:378-385`) → 다시 들어오면 서버의 섞인 순서가 보인다. 앱은 같은 날 저장을 줄 세웠지만(28차) 서버 안의 비원자성은 그대로다.
   고치는 법: RPC 하나로 한 번에: `update schedules s set sort_order = t.ord - 1 from unnest($ids::bigint[]) with ordinality t(id, ord) where s.id = t.id and s.trip_day_id = $day` (함수 하나 = 트랜잭션 하나). 중복 id·일부 목록 검사(06:34 표)도 함수 안에서 같이.

6. **[낮음] 일정 두 개를 거의 동시에 추가하면 같은 순서 번호가 붙음** — 서버 `routes/schedules.js:69-81`.
   문제: '마지막 sort_order 읽기 → +1 → insert'가 따로라 두 요청이 같은 마지막 값을 읽으면 둘 다 같은 번호가 된다(경쟁 상태). 앱은 일정 쓰기를 줄 세우지 않는다(`TripContext.tsx:330-341` trackWrite는 개수만 셈). 순서가 같으면 `GET /trips/:id/full`이 `time`으로 정렬하고 time도 같으면 순서가 정해지지 않아 새로 고칠 때마다 두 줄이 자리를 바꿀 수 있다.
   고치는 법: 5의 RPC와 같은 방식으로 insert 안에서 `coalesce(max(sort_order), -1) + 1`을 계산하거나, 최소한 정렬 끝에 `.order('id')`를 붙여(`routes/trips.js:153-154`, `routes/schedules.js:49-50`) 순서를 고정.

7. **[낮음] 일정을 다른 날로 옮기면 옛 순서 번호를 그대로 들고 감 + 앱이 안 쓰는 길** — 서버 `routes/schedules.js:130-137`, `:35-56`.
   문제: PATCH에서 `trip_day_id`는 받고(새 Day 소유 확인 있음) `sort_order`는 지우므로, 옮긴 일정이 새 날의 같은 번호 일정과 겹친다. 그런데 앱 `updateSchedule` 호출은 `time`·`activity/place_name`뿐이고(`TripEditScreen.container.tsx:333,339`) 날 옮기기는 없다. `GET /schedules?trip_day_id=`도 앱에서 부르는 곳이 없다(`/full`만 씀).
   고치는 법: 쓰지 않는 기능이니 PATCH 받는 칸에서 `trip_day_id`를 빼고(필요해지면 '새 날 맨 뒤'로 넣는 RPC와 함께 다시), 안 쓰는 GET은 지우거나 주석으로 표시. 공격면만 줄고 앱 동작은 그대로.

8. **[낮음] 여행 만들기 되돌리기가 실패해도 모름 → 빈 여행이 남을 수 있음** — 서버 `routes/trips.js:71-75`.
   문제: trip_days 넣기가 실패하면 `trips.delete()`로 되돌리는데 그 결과(error)를 보지 않는다. 같은 순간 DB가 불안정하면 삭제도 실패해 날짜 없는 여행이 목록에 남고(일정 화면은 Day 0개), 로그에도 안 남는다. 두 insert가 트랜잭션이 아니어서 생기는 일이다.
   고치는 법: 삭제 결과를 확인해 실패면 `console.error('[POST /trips] 되돌리기 실패', trip.id)`(나중에 지울 수 있게 id 남김). 근본적으로는 `create_trip(city, start, end, user)` RPC로 두 insert를 한 트랜잭션에(trip-copy도 같은 RPC를 쓰면 되돌리기 코드 3줄이 사라짐).

9. **[낮음] '방문한 장소' API가 질의 5개를 차례로 기다림** — 서버 `routes/trips.js:171-210`.
   문제: 여행(소유) → trip_days → schedules → places → 내 리뷰를 한 줄로 `await`. 여행·trip_days는 서로 상관없고(같은 파일 `/full`은 2026-10-29에 이미 `Promise.all`로 묶음), places와 내 리뷰도 `placeIds`만 있으면 동시에 된다. 지난 여행·리뷰 쓰기·여행후기 쓰기 화면이 이걸 기다린다(잠든 서버면 왕복마다 더 느림).
   고치는 법: `[trip, days] = Promise.all(...)`(소유 아니면 days 버리고 404 — `/full`과 같음), `[places, myReviews] = Promise.all(...)` → 왕복 5번이 3번. 응답 모양 그대로.

10. **[낮음] 즐겨찾기 목록이 장소마다 `extra` JSON 통째를 읽음(작품 id 하나 때문에)** — 서버 `routes/favorites.js:19-25,46`.
    문제: `places(..., extra)`로 받아 `extra.title_id`만 쓴다. `extra`에는 순서 점수용 OSM 태그(`extra.osm`, `routes/places.js:18`)·시설 정보가 들어 있어 즐겨찾기 수백 개면 쓰지 않는 바이트를 DB→Render로 옮긴다. `places.js`는 이미 `osm:extra->osm`처럼 필요한 키만 뽑는다.
    고치는 법: 선택 열을 `title_id:extra->>title_id`로 바꾸고 `:46`은 `row.places.title_id ?? null`. 응답 모양 그대로(`->>`는 문자열인데 앱 `FavoritesContext.tsx:26`도 `title_id?: string`이라 맞음).

11. **[낮음] 이미 지워진 여행을 지우면 실패로 알리고 목록에 남음** — 앱 `contexts/TripContext.tsx:393-394`, `screens/schedules/TripHistoryScreen.container.tsx:57`.
    문제: 서버는 남의·없는 여행이면 404(`routes/trips.js:118`). 응답이 끊겨 다시 누르거나 다른 기기에서 지운 경우 `withAuth`가 404를 던져 "지우지 못했어요"가 뜨고 여행이 목록에 그대로 있어 다시 지울 수도 없다(앱을 새로 켜야 사라짐). 같은 파일 `deleteSchedule`(:432-439)은 404를 '이미 지워짐'으로 보고 화면에서도 지우게 이미 고쳤다.
    고치는 법: `deleteTrip`의 요청을 try로 감싸 `e?.response?.status === 404`면 계속 진행(목록·보던 여행 정리), 그 밖은 던짐.

12. **[낮음, 의심] 일정 추가 응답이 늦게 오는 사이 보던 여행을 바꾸면 그 일정이 새 여행 목록에 섞임** — 앱 `contexts/TripContext.tsx:330-337`.
    문제: 성공 뒤 `setSchedules(prev => [...prev, res.data])`가 지금 보던 여행인지 보지 않는다. 화면은 Day별로 거르니 보이진 않지만(추정) 기기 저장본(`TRIP_CACHE_PREFIX`)에 다른 여행 일정이 같이 저장되고, `schedules.length`를 쓰는 곳이 있으면 개수가 틀린다. 잠든 서버(30~60초)에서 장소 상세 '일정에 담기' 뒤 여행 기록에서 다른 여행을 누르면 재현될 것으로 본다(실기기 미확인).
    고치는 법: 요청 전 `activeTripRef.current?.id`를 기억하고, 응답 때 달라졌으면 넣지 않음(서버엔 이미 저장됐으니 그 여행을 다시 열면 `/full`로 보임).

## 토스트·띠배너·공지·여행 경보·애니 성지 서버 최적화 제안 (2026-12-25 16:34 KST 오토파일럿 하위 작업)

범위: 앱 `contexts/ToastContext.tsx`(리뷰 문서에 두 번뿐)와 그것을 부르는 `AddTripModal`, `components/StripBanner`·`services/stripBanners.ts`, 공지(`screens/settings/Notice*`), 여행 경보 화면, 서버 `routes/travelAlerts.js`·`routes/animePilgrimage.js`(각 한 번뿐). 기준: 앱 origin/master 25cd744, 서버 origin/main 2a7c0d7. 코드만 읽었고 실기기·tsc는 돌리지 않았다.
뺀 것(이미 있음): ToastContext 안 쓰는 import `Platform`(12-03 tsc 목록에 있고 아직 그대로), 띠배너 서버 `target.tab` 이름 검사(12-24 들어갈 길 없는 화면 절), 애니 상세 places 인덱스·숫자 아닌 id 500(12-02 서버 절, 지금은 errorHandler가 22P02를 400으로), 여행 경보 serviceKey 인코딩(12-02), 공지 목록 언마운트 뒤 토스트(06:34 오늘·내 정보 9 → autopilot/settings-unmount).
결재 대기 브랜치 확인: 앱 `origin/autopilot/*` 325개와 서버 브랜치에서 아래 파일을 고친 것을 `git diff origin/master...브랜치`로 봤다 — alert-shape·tool-dense-2(여행 경보 화면, 응답 모양 검사·간격), hardcoded-colors(토스트 그림자 색), settings-dense·settings-unmount(공지 목록 간격·언마운트), 서버 push-input-check(imageSources attach 글자 처리). **아래 10건은 그 어느 브랜치도 고치지 않았다.**

1. **[중간] 여행 만들기 창 안에서 띄운 토스트가 창에 가려 안 보임** — `screens/schedules/components/AddTripModal.tsx:110,152`, `contexts/ToastContext.tsx:62-75`.
   문제: 토스트는 앱 맨 아래 `ToastProvider` 안의 `Animated.View`로 그려지는데, AddTripModal은 react-native `Modal`(`transparent={false}`, 197줄, 화면 전체)이다. Android의 RN Modal은 별도 창(Dialog)이라 루트 뷰 위에 덮인다 → 만드는 중 '취소'를 누를 때의 "여행을 만드는 중이에요"(110줄)와 **여행 생성 실패 메시지**(152줄)가 창 뒤에 떠서 보이지 않는다. 사용자는 버튼 로딩이 끝나고 아무 말 없는 화면만 본다. (코드 구조로 확인, 실기기 재현은 안 함)
   고치는 법: 창 안에서는 토스트 대신 창 안 오류 줄(DateStep 아래 빨강 한 줄)로 보여 주거나, ToastProvider가 그리는 토스트 뷰를 Modal 안에도 하나 두는 `ToastHost` 부품을 만들어 Modal 자식으로 넣는다. 같은 문제가 다른 Modal에도 있는지 `<Modal` + `showToast` 조합을 함께 본다(지금은 이 파일 하나).

2. **[중간] 토스트를 화면 읽기(TalkBack·VoiceOver)가 읽지 않음** — `contexts/ToastContext.tsx:35-52, 65-74`.
   문제: 토스트 뷰에 `accessibilityLiveRegion`도 없고 `showToast`가 `AccessibilityInfo.announceForAccessibility`도 부르지 않는다(`contexts/`·`components/` 전체에 둘 다 0건). useToast를 쓰는 화면 16곳의 저장·실패 알림이 시각 장애 사용자에게는 전혀 전달되지 않는다.
   고치는 법: Animated.View에 `accessibilityLiveRegion="polite"`(Android), `showToast` 안에서 `AccessibilityInfo.announceForAccessibility(msg)`(iOS·Android 공통) 한 줄. 화면 모양은 그대로.

3. **[중간, 의심] 여행 경보를 첫 300줄만 받아서 일본 줄이 뒤에 있으면 '경보 없음'으로 보일 수 있음** — `../TripJapan_Server/routes/travelAlerts.js:38,58`.
   문제: 나라 필터가 안 되는 API라 전체를 받아 JP만 거르는데 `numOfRows=300&pageNo=1` 한 쪽만 읽고 응답의 `totalCount`를 보지 않는다. 나라마다 '일부 지역' 줄이 따로 있어 전체가 300을 넘으면 일본 줄이 2쪽에 있을 수 있고, 그때는 오류 없이 `[]` → 화면은 "지금 일본엔 여행 경보가 없어요"(안전 정보를 잘못 안심시킴). 실제 totalCount는 키가 없어 확인 못 함 → 의심.
   고치는 법: `json.response.body.totalCount`가 받은 줄 수보다 크면 다음 쪽을 이어 받거나, 최소한 `console.warn`으로 남긴다. 운영 키로 한 번 totalCount를 찍어 보면 바로 판정된다.

4. **[낮음] 여행 경보 캐시가 비었을 때 동시에 온 요청이 각각 외교부 API를 부름** — `../TripJapan_Server/routes/travelAlerts.js:25-56`.
   문제: 30분 캐시는 있지만 진행 중인 요청을 나눠 쓰지 않는다. 콜드스타트 직후나 캐시 만료 순간에 홈 퀵액션·상세가 몇 개 겹치면 같은 8초짜리 호출이 여러 번 나가 트래픽 제한을 빨리 쓴다. 같은 서버의 `animePilgrimage.js:11,16`은 이미 `inflight ??=` 패턴을 쓴다.
   고치는 법: `let inflight = null; inflight ??= loadAlerts().finally(() => (inflight = null));` 로 같은 패턴 적용(응답·캐시 규칙은 그대로).

5. **[낮음] 경보 id가 순번이라 다시 불러온 뒤 엉뚱한 경보가 펼쳐질 수 있음** — `../TripJapan_Server/routes/travelAlerts.js:64`, `screens/home/TravelAlertDetailScreen.tsx:31,55`.
   문제: 서버 id가 `JP-${idx}`(필터 후 순번)이고, 화면은 펼친 항목 `open`을 id로 기억하며 다시 불러올 때(`load`) 경보가 1건일 때만 `setOpen`을 바꾼다. 다시 시도 후 순서가 바뀌거나 건수가 2건 이상이면 이전 `open`이 다른 경보를 가리킨다. 또 2건→0건이 돼도 `open`이 남는다(보이진 않음).
   고치는 법: 서버 id를 `alarm_lvl`·`region_ty`·`written_dt`로 만들기(순번 대신), 화면 `load` 시작 때 `setOpen(null)` 후 1건이면 펼치기.

6. **[낮음] 애니 성지 상세 API가 질의 3개를 차례로 기다리고 캐시가 없음** — `../TripJapan_Server/routes/animePilgrimage.js:62-90`.
   문제: 작품(`anime_titles`)·성지(`anime_pilgrimage_spots`)·즐겨찾기용 장소(`places`) 세 질의가 서로 결과를 쓰지 않는데 `await`로 줄 세워져 Render↔Supabase 왕복이 세 번 그대로 쌓인다. 목록(`/titles`)은 10분 캐시가 있는데 상세는 매번 읽는다(성지 데이터는 CSV로 가끔만 바뀜). 앱은 메모리 캐시(`useAnimeSpots`)가 있지만 앱을 다시 켜면 다시 부른다.
   고치는 법: 세 질의를 `Promise.all`로 동시에(작품이 없으면 그때 404), 결과를 작품 id별 `Map` 10분 캐시(작품 29개라 크기 문제 없음). 응답 모양 그대로.

7. **[낮음] 띠배너 바깥 주소 열기가 실패해도 아무 반응 없음** — `components/StripBanner/index.tsx:176`.
   문제: `Linking.openURL(t.url).catch(() => {})` — 열 앱이 없거나 주소가 거절되면 누른 사람에겐 아무 일도 안 일어난다. 앱에는 이 경우 알림을 띄우는 공통 `utils/openLink.ts`가 이미 있다(25회차 리뷰에서 만든 것).
   고치는 법: `openLink(t.url)`로 바꾸기(한 줄).

8. **[낮음] 띠배너 종류·광고 분류 목록이 앱 안에서 두 벌** — `services/stripBanners.ts:10-11`, `constants/stripBanners.ts:28,38`.
   문제: `KINDS`·`AD_CATEGORIES` Set을 서비스에 손으로 적고, 같은 값이 `constants/stripBanners.ts`의 타입 유니언(`adCategory?: "restaurant" | ...`)과 `FOOD_AD`에 따로 있다. 하나를 늘리면 다른 쪽이 조용히 걸러 버린다(서버 `utils/stripBanners.js:6-7`와 앱은 저장소가 달라 어쩔 수 없지만 앱 안 중복은 줄일 수 있음).
   고치는 법: `constants/stripBanners.ts`에 `export const STRIP_KINDS = [...] as const`·`STRIP_AD_CATEGORIES`를 두고 타입은 `(typeof X)[number]`로 만들고 서비스는 그것을 import.

9. **[낮음] 공지 목록 구분선이 렌더마다 새 부품** — `screens/settings/NoticeScreen.tsx:123`.
   문제: `ItemSeparatorComponent={() => <View .../>}` 화살표 함수를 매 렌더 새로 만들어 React가 다른 부품으로 보고 구분선을 전부 다시 붙인다(당겨서 새로고침으로 `refreshing`이 바뀔 때마다). 공지가 적어 체감은 거의 없음.
   고치는 법: 파일 맨 아래 `function Divider() { return <View style={styles.divider} />; }`로 빼서 `ItemSeparatorComponent={Divider}`. (autopilot/settings-dense가 같은 파일 style 줄을 고치므로 합칠 때 줄만 다름)

10. **[낮음] 공지 상세가 날짜 함수를 다른 화면 파일에서 가져옴** — `screens/settings/NoticeDetailScreen.tsx:12`, `screens/settings/NoticeScreen.tsx:29-35`.
    문제: 순수 함수 `noticeDateParts`를 `NoticeScreen.tsx`(화면)에 두고 상세 화면·테스트(`__tests__/screens/NoticeScreen.test.tsx:6`)가 화면 파일을 import한다. 도메인 로직은 `domain/`·공통 유틸에 둔다는 규칙(CLAUDE.md)과 어긋나고, 화면 파일끼리 묶여 한쪽을 옮기면 다른 쪽이 깨진다.
    고치는 법: 새 `domain/noticeDate.ts`(또는 공통 utils)로 옮기고 두 화면·테스트의 import만 바꾸기. 동작 그대로.

## 테스트 37차·서버 19차에서 본 의심점 (2026-12-25 12:34 KST 오토파일럿)

| 위치 | 문제 | 제안 | 영향 |
|---|---|---|---|
| 앱 FacilityScreen.container.tsx 종류 받는 중 | 종류가 정해지기 전엔 시설 훅이 '받는 중 아님'이라 로딩 대신 '이 근처에는 없어요' — 서버가 깨는 30~60초 동안 보일 수 있음 | 종류 로딩 중이면 시설도 로딩으로 | 중간 |
| 서버 utils/interestSignals.js fetchInterest | 서로 다른 장소 500개 넘으면 501번째부터 신호가 말없이 빠짐(서버 19차) | 상한을 넘으면 최근 것 우선으로 자르고 로그 | 작다 |
| 서버 utils/tripReviews.js attachTripReviewData | trips·trip_days·schedules·place_reviews 조회 오류를 로그 없이 삼킴 — 장애 때 리뷰만 비어 안 드러남 | console.warn 한 줄 | 작다 |
| 서버 지금 여행 판정 | end_date 없는 여행은 여행 중으로 안 봄(당일치기·날짜 미정) | end_date 없으면 start_date 당일로 | 작다 |
| 앱 TaviTalkPostDetailContainer.tsx 신고 | 보내는 중 다시 누르기 막는 장치 없음(삭제엔 있음) — 두 번 보내고 두 번째에 '이미 신고한 글' 토스트 | 삭제처럼 진행 중 플래그 | 작다 |

## 여행 맥락 사슬 합치는 순서 (2026-12-25 12:34 KST 오토파일럿)

쌓인 순서대로만 합친다(앞 것이 반려면 뒤도 못 합침):
- 서버: #521 ranking-trip-context → #526 ranking-trip-days → #528 ranking-trip-route. #527 rank-compare-context는 #521 위 + #441 rank-compare cherry-pick(489890f) — #441도 승인돼야 함. #523 rating-null은 main 기준 독립.
- 앱: #522 map-auth-header → #525 map-cache-clear. 서버 #528이 배포돼야 순서가 실제로 바뀜(#522만으론 관심사 개인 항이 켜짐).
- 사슬 브랜치는 main보다 뒤라 `main..브랜치` 2점 diff엔 남의 삭제가 섞여 보임 — 리뷰는 3점 diff(`main...브랜치`)로, 합칠 땐 main을 합친 뒤 테스트.
- 독립 리뷰(서브에이전트) 5건은 같은 브랜치에 고침: 캐시 비운 뒤 옛 값 재저장 경쟁·한 요청 두 번 읽기·연결 끊김 때 안 비움(서버 9fe8d33), 여행 만들기·복사·일정 수정 뒤 앱 캐시 안 비움·목록 기기 저장본 키에 사용자 없음(앱 91df630).
- 결정 대기: 고르기 #529(일정에 넣은 곳 감점/하트 포함/표시만), #530(숙소 칸 A/B).

## 결재 대기 브랜치 합치기 점검 (2026-12-25 11:34 KST 오토파일럿, git merge-tree)

결재 대기 113건(브랜치 있는 것) 중 앱 41·서버 43은 지금 master/main에 그대로 합쳐짐. 나머지 29건:
- **HISTORY.md 한 줄만 충돌 20건**(둘 다 남기면 끝): #410 review-cleanup-38, #411 post-detail-dense, #413 settings-dense, #414·#417·#421·#436·#442 tests-screens-16·17·18·21·22, #416 list-dense, #419 tool-dense, #420 talk-write-dense, #427 schedule-dense-2, #434 hot-board-dense, #440 dead-code-clean, #495 explore-cache.
- **코드 충돌 3건**: #415 a11y-labels-2(code-review.md), 서버 #395 ranking-popularity(utils/rankPlaces.js — ranking-v1과 겹침), 서버 #344 release-rest(routes/users.js).
- **공통 조상 없는 옛 브랜치 6건**(고르기 #448과 같은 묶음): #127~#135 ia-base, #159 tokens-4screens, #160 font-scale-off, #173 ds-text-one, #179 icon-outline, #181 empty-state-one.
- **다시 점검(2026-12-25 13:34 KST, 결재 대기 136건)**: 앱 49·서버 46은 그대로 합쳐짐. 앱 충돌 22(위 20건 + #520 weather-search-dense HISTORY 한 줄 + 옛 브랜치), 서버 충돌 6 = #395 + **여행 맥락 사슬 #521·#526·#527·#528·#539 전부 routes/places.js**(사슬 기반이 옛 main — 그 뒤 정렬 인자 #380이 들어옴) → 충돌 푼 묶음 `autopilot/ranking-trip-main`(#540, 5ecfddc, 서버 테스트 241). #344 release-rest는 이제 브랜치 이름이 '(서버)+(앱)' 형식이라 자동 점검에서 빠짐. #349는 이미 master에 있음.
- 앞으로 하위 작업 브랜치엔 HISTORY.md를 넣지 않고 관리자가 master에만 적는다(충돌 줄이기).

## 테스트 36차·서버 18차에서 본 의심점 (2026-12-25 11:34 KST 오토파일럿)

| 위치 | 문제 | 제안 | 영향 |
|---|---|---|---|
| 앱 CommunityScreen.container.tsx:56-59 onRefresh | try/finally 없음 — refreshPosts가 실패하면 refreshing이 계속 true(지금은 Context가 오류를 삼켜 드묾) | finally에서 setRefreshing(false) | 작다 |
| 앱 FavoritesScreen.container.tsx:64 종류 칩 | 저장한 곳 전체로 칩을 만들고 고른 도시로 안 거름 — 도시를 고른 뒤 없는 종류를 누르면 카드 0개, 빈 화면 안내도 없음 | 칩을 도시로 거르거나 0개일 때 안내 | 작다(UX) |
| 서버 admin.js:607·679 `translated?.trim()`·`name_ko?.trim()` | 숫자 값이면 TypeError → 500. 고친 커밋(server-tests-4, 8ab3fe6)은 main에 없음 | 해당 결재 승인 시 해결 | 작다 |
| 서버 autopilot.js:73 ok() | DB 오류 원문(error.message)을 그대로 응답 — 다른 경로는 errorHandler가 가림 | 원문은 로그만, 응답은 일반 문구(대시보드는 관리자만 보지만) | 작다 |
| 서버 autopilot.js:398-403 브랜치 수정하기·최종 시안 | 작업을 만든 뒤 메시지·시안 갱신이 실패하면 500인데 작업은 대기열에 남음 | 실패 시 만든 작업 삭제 | 작다 |
| 서버 autopilot.js:420-422 최종 시안 | 다른 시안 is_final을 끈 뒤 이 시안 켜기가 실패하면 최종 시안 0개 | 켜기 먼저 또는 실패 시 되돌리기(#476 띠배너와 같은 방식) | 작다 |
| 서버 autopilot.js:466 runs/:id | 숫자 아닌 번호(abc)도 받아 runs/ 바로 아래를 읽음 | /^\d+$/ 아니면 400 | 작다 |

## 테스트 34·35차·서버 16·17차·추천 2단계 설계에서 본 의심점 (2026-12-25 10:34 KST 오토파일럿)

| 위치 | 문제 | 제안 | 영향 |
|---|---|---|---|
| 앱 CategoryScreen.container 새 params | 같은 화면에 새 카테고리로 들어와도 정렬(sort)·일본 전체 다시 찾기(triedWide)·검색으로 옮긴 도시 이름(areaLabel)은 그대로 — 거리순이 다음 카테고리에도 남음 | params 바뀔 때 셋도 초기화(의도면 그대로) | 작다 |
| 앱 usePlacesInBounds.ts `/places` | Authorization 없이 불러 서버 관심사 개인 가산이 둘러보기 지도에서 한 번도 안 켜짐 | 토큰 붙이고 캐시 키를 사용자별로(ranking.md 사절 0번) — 단 photoFirst가 사진 없는 곳을 늘 뒤로 보내 효과가 작음 | 중간 |
| 서버 trips.js POST·PATCH city | 아는 도시(CITY_META)인지·글자인지 검사 없음 | 문자열·도시 목록 검사로 400 | 작다 |
| 서버 users.js PATCH | 자체 catch로 22P02도 500, phone 형식 검사 없음, phone 빼면 updated_at만 바뀌고 200 | 입력 검사 + 400 | 작다 |
| 서버 trips.js 날짜·translation.js `/speech-to-text` | 3차(#418)·5차(#429) 고친 것이 아직 main에 없음 | 해당 결재 승인 시 해결 | 작다 |
| 서버 routes/bookings.js | 인증 없음(지금은 server.js에 연결 안 됨) | 다시 연결 전 requireAuth·본인 확인, 아니면 파일 삭제 | 연결 시 크다 |
| 서버 핫페퍼 budgetKo | '1000円～2000円'(앞 숫자에도 円)을 null로 | 정규식에 円? 허용 | 작다 |
| 서버 핫페퍼 하루 상한 | 날짜를 UTC로 세어 한국 9시에 초기화 | 의도 확인 | 작다 |
| 서버 eventBoards eventPostError | 사진 필수 검사가 길이만 — [null]·[""] 통과 | 빈 값 거르기 | 작다 |
| 앱 facility-dense(#510) ↔ sheet-row-dense(#405) | 같은 FacilityScreen.view.tsx에서 merge 충돌 | 둘 다 승인되면 두 번째를 맞춰 합침 | — |

## 테스트 33차·서버 15차·장소 이름 23차에서 본 의심점과 고친 것 (2026-12-25 09:34 KST 오토파일럿)

| 위치 | 문제 | 제안 | 영향 |
|---|---|---|---|
| 서버 places.js `/places/facilities` | kind가 hasOwn 검사가 아니라 `__proto__`·`constructor` 통과, 음수 radius는 빈 결과 | **autopilot/server-15-fixes(#502)로 고침** — Object.hasOwn, 0·음수·글자 radius는 기본 3km | 작다 |
| 서버 places.js `/places/nearest` | 빈 lat·lng가 0으로 바뀌어 400이 안 남 | **#502 isCoord로 400**(facilities 좌표에도) | 작다 |
| 서버 community.js 조회수 | 클라이언트 X-Forwarded-For 첫 값을 믿어 10분 중복 막기 우회 | **#502 viewerKey**(cf-connecting-ip → XFF 맨 오른쪽, admin.js와 같은 전제). Render에서 실제 머리글은 확인 못 함 | 작다 |
| 서버 community.js `likes-count?user_id=` | 로그인 없이 남의 좋아요 여부 노출 | 앱이 토큰 없이 부름(usePostDetail.ts) → 앱 먼저 토큰 붙이기(autopilot/likes-count-token), 깔린 앱이 바뀐 뒤 서버를 토큰 기준으로 | 작다 |
| 서버 community.js 신고 | 중복 확인 조회가 실패해도 넣음, reason 형식 검사 없음 | DB unique 제약 확인(SQL 할 일 후보), reason 글자·길이 검사 | 작다 |
| 서버 community.js 임시저장·작성자 프로필 | 옛 임시저장 지우기 실패해도 새로 넣음, 글 수 조회 실패 시 0 | 실패면 500으로 | 작다 |
| 서버 places.js `GET /places/:id` | DB 장애도 404 'Place not found' → 앱이 재시도 대신 '없는 장소'. 리뷰·사진 오류는 빈 목록 200 | DB 오류는 500 | 작다 |
| 앱 ReviewCard | created_at을 못 읽으면 영어 'Invalid Date' | **autopilot/review-date-event-join(#503)로 고침** — 날짜 글자 안 그림 | 작다 |
| 앱 ReviewCard 7일 수정 기간 | 폰 시계(Date.now)로 판단 | 서버가 최종 판단하므로 그대로, 버튼만 어긋날 수 있음 | 작다 |
| 앱 BoardScreen.view 이벤트 머리 | 마감·오류 상태에도 [참여하기] | **#503** — 마감이면 흐린 '마감됐어요', 오류면 숨김 | 작다 |
| 앱 BoardScreen.view 이벤트 안내 | 마감 지난 이벤트에 참가작 0개면 '첫 참가작이 되어 보세요' | 문구 정하기(안 고침) | 작다 |

## 테스트 30차·서버 12차·장소 이름 22차에서 본 의심점과 고친 것 (2026-12-25 08:34 KST 오토파일럿)

| 위치 | 문제 | 제안 | 영향 |
|---|---|---|---|
| 서버 places.js PATCH 리뷰 수정 | content·title이 글자인지 안 봐서 숫자·객체면 .trim()에서 500 | **브랜치 autopilot/review-patch-input(#480)로 고침** | 작다 |
| 서버 places.js 리뷰 수정·삭제·신고 소유 확인 | 엄격 비교(`!==`) — 번호가 글자로 오면 본인 리뷰도 404(니루톡은 String) | **#480에서 String 비교로** | 작다 |
| 서버 places.js 리뷰 신고 사유 | 종류·길이 검사 없음(DB 칸 제한에만 기댐) | **#480에서 글자·500자까지** | 작다 |
| 서버 places.js POST 리뷰(토큰 없는 옛 앱 갈래) | body user_id를 그대로 믿음 — 남의 이름으로 쓰기, user_id를 빼면 1인 1리뷰 건너뜀 | 다음 앱 빌드에서 작성 때 토큰을 보낸 뒤 이 갈래 삭제(주석에 이미 '다음 빌드 전까지') | 중간 |
| 서버 community GET /posts/:id | 목록과 달리 author_badge 없음 | 앱 상세가 뱃지를 쓰면 붙이기(지금 쓰는지 미확인) | 작다 |
| 서버 admin.js PATCH /strip-banners/order | (29차 의심점) 중간 실패 시 순서 일부만 바뀜 | **브랜치 autopilot/strip-order-rollback(#476)로 고침** — 실패하면 원래 sort로 되돌림 | 작다 |
| 서버 autopilot.js POST /workers | (29차 의심점) 키 검사가 DB 호출 뒤 | 확인해 보니 `supabase.from()`은 요청을 안 보내고 인자 계산 중 예외 → 400이라 실제 문제 없음. 고치지 않음 | 없음 |
| 앱 DetailScreen.view 정보 줄·며칠차 고르기 | key가 row.text·label — 같은 줄이 두 번이면 겹침 | **브랜치 autopilot/detail-keys(#482)로 고침** | 작다 |
| 앱 DetailScreen.view 위키미디어 출처 | 머리 사진이 thumbnail_url일 때만 출처 표시 — images[]가 머리면 크레딧이 안 보일 수 있음 | 실제 데이터에서 images[]에 위키미디어 사진이 있는지 확인 후 출처를 사진별로 | 작다(라이선스 표시) |
| 앱 오늘 탭 날씨 칸·날씨 상세 | (오늘·내 정보 4) 같은 도시를 두 번 받음 | **브랜치 autopilot/weather-cache(#477)로 고침** — 한 질의·10분 캐시 | 작다 |
| 앱 공지 목록·알림 설정 | (오늘·내 정보 9·10) 떠난 뒤 토스트·setState, type 두 이름 | **브랜치 autopilot/settings-unmount(#478)로 고침** | 작다 |
| 서버 push.js 관리자 푸시 | user_ids에 null·""가 0으로 통과해 대상·"사용자 N명" 부풀림, 같은 번호 두 번, 숫자 제목 통과(서버 테스트 13차) | **브랜치 autopilot/push-input-check(#490)로 고침**. #487과 함께 합칠 때 13차 '현재 동작' 기대값 3건 고침 | 작다 |
| 서버 imageSources.js 등록 | attach가 글자 "false"면 붙임, sort_order 빈 값은 0 | **#490에서 attach만 고침**(빈 sort_order=기본 0은 그대로 둠) | 작다 |
| 서버 places.js 지도 별점·리뷰 정렬 모드 | 기본 쿼리 체인을 만들고 안 씀(낭비만) | 정리 | 없음 |
| 앱 constants/cities getCityLabel | 대소문자까지 같아야 한국어 — "osaka"면 영어 그대로(화면 테스트 31차) | **브랜치 autopilot/city-label-case(#491)로 고침** | 작다 |
| 앱 글 상세 Avatar | 실패 상태가 주소가 바뀌어도 안 풀림 | **브랜치 autopilot/avatar-reset(#498)로 고침** | 작다 |
| 앱 FavoritesMap | mappable·centerRegion 매 렌더 새로, useMemo 의존성 생략 | 정리 | 없음 |
| 서버 admin.js 관리자 로그인 | 시도 제한이 cf-connecting-ip 헤더를 그대로 믿음, 5000칸 차면 clear로 전부 풀림(서버 테스트 14차) | **브랜치 autopilot/admin-login-ip(#494)로 전체 실패 상한 200/10분**. Render 앞단이 이 헤더를 덮어쓰는지 확인되면 IP 판정도 정리 | 중간 |
| 서버 admin.js 공지 수정 | 검사 없어 빈 제목으로 덮어씀 | **#494에서 고침**. #492와 합칠 때 '현재 동작' 1건 고침 | 작다 |
| 서버 admin.js 이벤트 수정·삭제들 | 바꿀 칸 없어도 빈 update, 없는 번호 삭제도 200(공지·이벤트·띠배너) | **브랜치 autopilot/admin-delete-404(#497)로 고침**. #492와 합칠 때 기대값 4건 고침 | 작다 |
| 서버 places.js /places/search | 모르는 region이면 전 도시에서 찾음 | 400 또는 무시 명시 | 작다 |
| 앱 번역 방향 바꾸기 라벨 | 누른 뒤 방향을 읽어 거꾸로 들림(화면 테스트 32차) | **브랜치 autopilot/translate-swap-label(#496)로 고침**. #493이 옛 라벨을 쓰면 합칠 때 고침 | 작다 |
| 앱 글쓰기 모르는 게시판 key | 칩 선택 없이 올리기 가능 | 지금 들어오는 길은 아는 탭 key뿐이라 보류 | 없음 |
| 앱 글쓰기 올리기 버튼 | 올리는 중 흐림 없음(loading만) | Button이 loading도 흐리게 할지 디자인 판단 | 작다 |
| 앱 내 정보 '여행 n번' | tripCount에 지난 여행이 들어가는지 | 확인함: TripContext trips(GET /trips 전체)의 길이라 지난 여행 포함 — 문제 없음 | 없음 |
| 앱 둘러보기 SaveButton | explore-cache(#495)의 useIsFavorite를 SaveButton에 아직 안 씀(CategoryScreen 테스트 목이 web-density 범위) | web-density 합친 뒤 한 줄 | 작다 |
| 겹치는 결재 | #485(talk-feed-memo)와 #489(home-render)가 components/sections/shared.tsx를 같이 고침 | 둘 다 승인되면 관리자가 합칠 때 충돌 풀기 | — |
| 장소 이름 사전 22차 | 식당·면·카페 목록 6,145개 중 3,477~5,476번째를 읽음(#483), 남은 669개는 다음 회차. 애매해 둔 엉터리 약 35개: 用守冷麺(찬 국수)·有馬ラー麺 青龍居(블루 드래곤)·老麺魂(올드 국수 영혼)·花臨蘭州牛肉麺(꽃 녹지)·讃岐うどん直白(똑바른 백색)·金麺と金蕎麦(Fried Noodles)·棋の音カフェ(놀이 카페) 등 | 읽기 근거를 찾으면 다음 차수에 | 작다 |
| 서버 테스트 실행 | 환경변수 없이 돌리면 supabaseUrl is required로 17개 실패 | 테스트는 늘 SUPABASE_URL·SERVICE_ROLE_KEY 더미값으로(5-1번 명령 그대로) | 없음 |

## 테스트 29차·서버 10·11차·장소 이름 20·21차에서 본 의심점 (2026-12-25 07:34 KST 오토파일럿)

| 위치 | 문제 | 제안 | 영향 |
|---|---|---|---|
| 서버 admin.js DELETE /reviews/:id, GET /reports, autopilot.js PATCH /tasks/:id | DB 오류를 무시(없는 리뷰 200·닉네임 null·403으로 보임) | **브랜치 autopilot/admin-error-paths(#472)로 고침** | 작다 |
| 서버 admin.js PATCH /translations·/places/:id/name | 숫자·객체 값이면 .trim() TypeError → 500 | 이미 server-tests-4(#423)에 textOf로 고침 — 4차 승인 때 같이 | 작다 |
| 서버 admin.js PATCH /strip-banners/order | 한 줄씩 쓰고 트랜잭션 없음 → 중간 실패 시 순서 일부만 바뀜 | RPC 하나로 묶거나 실패 시 원래 순서로 되돌리기 | 작다 |
| 서버 autopilot.js POST /workers | AUTOPILOT_KEY 없으면 supabase.from() 뒤에 예외로 400 | 키 검사를 DB 호출 앞으로 | 작다 |
| 앱 navigation 타입 | Policy params·탭 안쪽 navigate가 타입 검사 밖 | **브랜치 autopilot/nav-types(#473)로 고침**. 합친 뒤 HomeScreen.container·home shared·SchedulingScreen.container의 `as any` 3곳 제거 가능 | 작다 |
| 앱 MainTabNavigator HIDE_TABBAR | 탭바 숨김을 라우트 이름 문자열로만 판단 → 새 화면 이름 빠뜨리기 쉬움(ReviewWrite가 여러 스택에 같은 이름인 이유) | 화면 options(tabBarStyle)로 옮기거나 목록을 상수 하나로 — 29차 테스트가 지금 목록을 고정 | 작다 |
| 앱 탭 누를 때 경고 | bottom-tabs 7.8 내부 'navigate 객체 인자 deprecated' | 라이브러리 올릴 때 확인 | 작다 |
| 앱 RootStackNavigator | ✅❌ 이모지 주석 남음 | 정리 | 작다 |
| 서버 auth.js 콜백 500 응답 | 카카오 err.message·구글 err.response.data를 브라우저에 그대로 | **브랜치 autopilot/auth-error-detail(#475)로 고침**(구글 email_verified 판단 통일 포함). 11차(#474)와 합칠 때 그쪽 기대값 5개 고침 | 작다 |
| 서버 auth.js 새 가입 | profiles 삽입 실패 시 users만 남아 다시 로그인마다 users가 새로 생김, 연동은 있고 프로필 없으면 계속 500(복구 길 없음) | users·profiles·auth_providers를 RPC 하나(트랜잭션)로, 또는 프로필 없으면 그때 만들기 | 작다 |
| 서버 auth.js 딥링크 모드 | user 값 이중 인코딩, 토큰이 주소에 실려 브라우저 기록에 남음(지금 앱은 폴링만) | 딥링크 모드를 안 쓰면 지우기 | 작다 |
| 서버 auth.js 새 닉네임 | 이름+무작위 4자리, 겹침 확인 없음 — profiles.nickname 유니크면 가끔 가입 500 | 23505면 다시 뽑기 | 작다 |
| 장소 이름 사전 | 17·18차 상호 목록이 남지 않아 20차부터 목록을 다시 만듦(끝 지점 조금 겹칠 수 있음). そば処 喜久家는 14차와 옆 줄 충돌로 빠짐 — 14차 합친 뒤 '기쿠야'. 읽기 애매해 둔 엉터리: 刀削麺荘 唐家(스카프)·別府辛麺 大翔(핫 수프)·千馬餃子楼(Gyoza 타워)·台湾酒場 紅福臨(대만 Liquor)·中華そば 喜富·中華酒場 多来福 등 | 사람이 읽기 확인하거나 원문 음차로 | 작다 |

## 테스트 27·28차·서버 8·9차에서 본 의심점 (2026-12-25 06:34 KST 오토파일럿, 고치지 않음)

| 위치 | 문제 | 제안 | 영향 |
|---|---|---|---|
| 서버 routes/community.js POST /posts·draft | 제목·내용·image_urls 검사 없음, 옛 임시저장 삭제 실패 무시(여러 개 쌓임), 신고 연타 23505가 500, 여행후기를 여행 끝나기 전에도 씀 | 입력 검사·23505→409·end_date 미래면 400 | 작다 |
| 서버 routes/schedules.js | reorder가 중복 id·일부 목록 허용(순서 번호 겹침), 추가 때 마지막 순서 조회 오류 무시 → 맨 앞에 붙음 | 그날 일정 전체·중복 없음 검사, error 확인 | 작다 |
| 서버 routes/favorites.js | count가 실제 반영 수 아닌 요청 수, 단건은 정수 검사 없음 | 반영 행 수 반환, 같은 검사 | 작다 |
| 서버 routes/anime | 다시 읽기 실패 시 캐시 시각 안 갱신 → 장애 중 요청마다 2,480행 재조회 | 실패 때도 짧게(1분) 시각 갱신 | 작다 |
| 앱 home sections/shared timeAgo | 미래 시각이 '방금', '어제'가 달력 날짜 아닌 24~48시간 | 달력 기준·미래는 날짜로(니루톡 쪽 두 벌과 함께 하나로 — 아래 '니루톡·일정' 7) | 작다 |
| 앱 SortableScheduleList(테스트 28차) | 끄는 동안 따라다니는 줄 아래 글자가 메모·장소 이름(원래 줄은 시간만, 11-14 결정), 이동 구간 있는 날 끄는 중 rowYRef가 미리보기 순서로 다시 기록돼 가까운 줄 계산 어긋날 수 있음(추정) | 따라다니는 줄도 시간만, 위치 기록은 끌기 시작 때 고정 | 작다 |
| 앱 usePlacesInBounds·postSelectors EVENT_LABELS | 캐시·이벤트 이름이 전역에 쌓이기만 함 | 상한(useFacilities CACHE_MAX처럼) | 작다 |

## 테스트 25·26차·서버 7차에서 본 의심점 (2026-12-25 05:34 KST 오토파일럿, 고치지 않음)

버그 찾기는 꺼져 있어서(#246) 테스트를 쓰다 눈에 띈 것만 적는다. 사용자가 고르면 작업으로.

| 위치 | 문제 | 제안 | 영향 |
|---|---|---|---|
| 서버 routes/bookings.js·images.js(server.js에서 연결 끊김) | bookings는 인증·본인 확인 없음, images는 입력 검사 없음 — 다시 연결하면 남의 예약 읽기·고치기 가능 | 파일 삭제(항공·호텔 삭제 결정 12-02의 남은 조각) | 지금은 없음, 다시 연결하면 큼 |
| 서버 utils/badgeCalculator.js | place에 view_count 칸이 아예 없으면 HOT 점수 NaN → 배지 조용히 빠짐(null은 0) | `?? 0` | 작다(지금 select에 있음) |
| 서버 utils/translationCache.js | 구글 키 없으면 일괄 번역 전체 throw, 메모리 캐시 2만 개는 먼저 넣은 순 삭제(LRU 아님) | 키 없음은 원문 반환, Map 재삽입으로 LRU | 작다 |
| 앱 screens/schedules/components/ScheduleMap.tsx | 위치 허용 + 위치 서비스 꺼짐이면 getCurrentPositionAsync 거부를 안 받음, 언마운트 뒤 setState 가능. 안 쓰는 스타일 numDot·numDotText | try/catch + 취소 플래그, 스타일 삭제 | 작다 |
| 앱 AddTripModal | 날짜 고른 뒤 도시로 돌아가 다른 도시 골라도 날짜·요약 남음, 같은 기간 경고가 지난 여행까지 비교 | 의도 확인 후 지난 여행 제외 | 작다 |
| 앱 components/ui/Button | 버튼 역할 없음 → EmptyState '다시 시도'가 글자로 읽힘 | 고침: autopilot/a11y-labels-3(#453) | — |

## 결재 대기 브랜치 합치기 지도 (2026-12-25 04:34 KST 오토파일럿)

결재 대기가 47건으로 쌓여서, 한 번에 승인해도 되는지 미리 합쳐 봄(origin/master d490d8f 기준, `git merge-tree` + 임시 worktree에서 id 순서대로 차례 merge, HISTORY.md는 union으로 처리).

- **master와 단독 충돌: 없음** — 앱 브랜치 23개 모두 `docs/HISTORY.md`(맨 위 한 줄씩)만 겹침. 합칠 때 두 줄을 다 남기면 됨.
- **브랜치끼리 충돌 3곳**(#405 sheet-row-dense를 먼저 합쳤을 때):
  | 브랜치 | 겹치는 파일 | 내용 | 푸는 법 |
  |---|---|---|---|
  | #410 review-cleanup-38 | `components/express/index.tsx`, `components/kit/index.tsx` | 둘 다 PhotoTile·import 줄을 고침(#405는 딱지 Badge 통일, #410은 스타일 이름 정리) | #405 쪽 Badge를 두고 #410의 `s.tile`·`s.tileText` 이름만 옮김 |
  | #415 a11y-labels-2 | `components/kit/index.tsx` | 칩 스타일 주석·CHIP_SLOP 부근 | 두 쪽 다 남김(한쪽은 주석) |
  | #416 list-dense | `styles/foundation.ts` | 둘 다 썸네일 크기 토큰 추가(#405 `thumbSize`, #416 `rowThumb=88`) | `rowThumb` 대신 #405의 `thumbSize`를 쓰게 FavoritesScreen 한 줄 바꿈 |
- 나머지 19개(테스트 15~22차, 화면 밀도 브랜치들, dead-code-clean, ci-trip-alert)는 순서와 상관없이 깨끗하게 합쳐짐.
- **master와 공통 조상이 없는 옛 브랜치 6개**: #127~#135 `autopilot/ia-base`(정보 구조 시안), #159 tokens-4screens, #160 font-scale-off, #173 ds-text-one, #179 icon-outline, #181 empty-state-one.
  12-03~04 무렵 기록 정리(히스토리 다시 쓰기) 전에 만든 것이라 그대로는 합칠 수 없음. 필요한 것만 골라 master 위에 새로 만들어야 함 → 사용자에게 닫을지 물어볼 것.
- **회차 끝 다시 확인(같은 날 05:00 KST)**: 새로 올린 앱 #444 ci-trip-alert·#447 테스트 23차·#450 테스트 24차도 넣어 차례 merge → 23차가 16·19차와 같은 파일 이름이라 충돌해 이름을 바꿈(cd5095c), 이제 위 3곳 말고는 깨끗. 서버는 #445·#446·#449·#451·#452(장소 이름 11~13차)까지 13개 동시 merge 충돌 없음·테스트 306 통과·사전 54,840개.
- **서버 브랜치 10개를 한꺼번에 합쳐 봄**(origin/main 기준): 테스트 #418·#423·#429·#445, 입력 검사 #446, 장소 이름 #422·#425·#433·#439, #441 rank-compare → 충돌 없음, 합친 상태로 서버 테스트 306개 통과·실패 0, data/placeNamesKo.json 54,249개로 파싱됨. 한 번에 승인·배포해도 됨.
  따로: #395 ranking-popularity는 `utils/rankPlaces.js`, #344 release-rest는 `routes/users.js`가 지금 main과 충돌 → 승인되면 그때 main 위로 다시 맞춤.

## 2026-12-24 의존성·자산 점검 (오토파일럿 하위 작업, origin/master)

결재 전 보고만 — 코드 안 바꿈. 찾은 방법: package.json 패키지 53개마다 앱 코드·scripts·__tests__의 `from`/`require`/`import()`를 grep, app.config.js plugins·babel·metro·jest 설정·eas.json과 대조. assets/ 38개(8.4MB) 파일 이름을 코드·스크립트에서 grep.
**결과: 코드·설정 어디에도 안 쓰는 패키지 9 · devDependencies로 옮길 것 1 · 두 벌 1(axios+fetch) · 곧 없어질 것 1(expo-av) · 큰 자산 = 글꼴 4개 6.3MB.** 아이콘은 `@expo/vector-icons`의 Ionicons 하나만, 날짜 라이브러리는 없음(중복 없음).
패키지 제거·이동은 package-lock과 네이티브 빌드가 바뀌므로 전부 **빌드 때 함께**(사용자 지시로 앱 빌드할 때 한 브랜치로 묶어 하고, 빌드 뒤 실기기 확인).

| # | 패키지/파일 | 증거 | 제안 | 예상 이득 |
|---|---|---|---|---|
| 1 | 글꼴 `assets/fonts/Pretendard-{Regular,Medium,SemiBold,Bold}.otf` (각 1.5MB, 합 6.3MB) | `App.tsx:55 useFonts`로 네 개 다 씀. 전체 글리프(한자·일본어 포함) 판 | Pretendard **서브셋**(한글 2350자+영문·기호) 판으로 바꾸기. 확인 필요: 화면에 쓰는 한자·특수문자가 서브셋에 빠지지 않는지(장소 이름 일본어는 글꼴 대체로 보임) | APK·첫 실행 글꼴 로드 수 MB 감소(서브셋 판 크기는 받아 보고 확인), 빌드 때 함께 |
| 2 | `react-native-reanimated` + `react-native-worklets` | import 0. `babel.config.js`의 `react-native-reanimated/plugin`만 있음(worklets는 reanimated 4의 짝). 애니메이션은 전부 RN `Animated`, 드래그는 `SortableScheduleList.tsx`(PanResponder) | 두 패키지 + babel 플러그인 줄 삭제. 확인 필요: react-native-calendars·navigation이 런타임에 찾지 않는지(peer 아님으로 보임) | 네이티브 모듈 2개(APK 수 MB·빌드 시간) 감소, 빌드 때 함께 |
| 3 | `axios`(fetch와 두 벌) | axios는 `contexts/TripContext.tsx` 4곳(:195,:235,:296,:332)과 `utils/fetchTimeout.ts:31` 기본 타임아웃 설정뿐. fetch는 36개 파일. 테스트 `__tests__/contexts/TripContext.test.tsx`가 axios를 목으로 씀 | TripContext를 fetch(+fetchTimeout)로 바꾸고 axios 삭제, 테스트 목도 fetch로. 타임아웃 설정이 한 곳으로 모임 | JS 번들 약 30KB↓, HTTP 경로 하나로(401·타임아웃 처리 통일). 코드 변경 필요 — 별도 결재 |
| 4 | `@react-native-picker/picker`, `react-native-webview`, `react-native-gesture-handler`, `expo-blur`, `expo-symbols`, `expo-linking` | 코드·설정·테스트에서 이름조차 안 나옴(package.json만). gesture-handler는 navigation 7 bottom-tabs/native-stack에 필수 아님, expo-linking은 expo-router용(라우터 안 씀) | 삭제. 확인 필요: gesture-handler·expo-linking은 다른 패키지의 peer로 요구되는지 `npx expo install --check`로 | 네이티브 모듈 5~6개 감소(APK·빌드 시간), 빌드 때 함께 |
| 5 | `expo-av` | `VoiceTranslationScreen.tsx`만 녹음에 씀. SDK 54에서 deprecated, 55에서 빠짐(HISTORY 12-24에 경고 기록) | SDK 55 올릴 때 `expo-audio`로 교체(녹음 API만) | 업그레이드 막힘 방지, 빌드 때 함께 |
| 6 | `sharp` (dependencies) | `scripts/gen-brand-assets.js`만 씀(PC에서 브랜드 이미지 만들 때) | devDependencies로 이동 | EAS 설치 때 네이티브 바이너리 받기 줄어듦(APK엔 영향 없음), 빌드 때 함께 |
| 7 | `buffer`, `tslib` | import 0, tsconfig에 `importHelpers` 없음 | 삭제 | 정리(작음), 빌드 때 함께 |
| 8 | `assets/images/profile-placeholder.png`(31KB), `assets/images/tabi_logo.svg`(2.6KB, 옛 이름 타비) | 파일 이름·확장자 뺀 이름 모두 코드·스크립트 참조 0 | 삭제 | 저장소 정리(번들엔 안 들어감 — require 안 하므로) |
| 9 | `assets/brand/niru.png`(1.0MB) | `scripts/gen-brand-assets.js`만 읽음(앱 require 0 → APK엔 안 들어감) | 그대로(브랜드 원본). 원하면 저장소 밖으로 | 없음 |

**import 없음이어도 필요(그대로)**: `expo-build-properties`·`expo-web-browser`·`expo-splash-screen`·`expo-notifications`·`expo-image-picker`(app.config.js plugins — expo-web-browser는 코드 import 0이라 플러그인 줄과 함께 뺄 수 있는지 확인 필요), `expo-system-ui`(안드로이드에서 `userInterfaceStyle: "light"` 적용에 필요), `expo-dev-client`(eas.json `developmentClient`), `react-native-screens`(native-stack peer), `react-dom`·`react-native-web`(`scripts/web-peek.js` 웹 빌드, metro WEB_STUBS), `@babel/core`·`babel-preset-expo`·`jest`·`jest-expo`·`@types/*`·`react-test-renderer`(설정·타입). `assets/fonts/Pretendard-LICENSE.txt`는 OFL 고지라 남김.

## 2026-12-24 들어갈 길 없는 화면·안 쓰는 파일 (오토파일럿 하위 작업, master 4918b20)

결재 전 보고만 — 코드 안 바꿈. 찾은 방법: 내비게이터 6개의 `name="…"` 46개를 navigate/push/replace·`screen: "…"`·띠배너 target·탭 TABS와 대조, 모든 .ts/.tsx/.js의 import·require·jest.mock을 `@/`·상대경로로 풀어 아무도 안 부르는 파일을 셈(스크립트는 저장 안 함, 다시 할 땐 같은 방식).
**결과: 들어갈 길 없는 라우트 2 · 안 쓰는 파일 5(+반쯤 안 쓰는 훅 1) · 이름 오타 0 · 타입과 실제가 어긋난 것 7.** 테스트만 import하는 파일은 0개(HotPostsScreen은 내비게이터가 import해서 '파일'로는 안 잡히고 '라우트'로 잡힘).

| # | 대상 | 증거 | 제안 |
|---|---|---|---|
| 1 | 실시간 인기글 `HotPostsScreen` 라우트 | `navigation/CommunityStackNavigator.tsx:69` 등록, `:35` 타입. `"HotPostsScreen"`을 부르는 곳 0(테스트 `__tests__/screens/HotPostsScreen.test.tsx`만 직접 render). 화면이 쓰는 `services/community.ts:35 hotPostsUrl`·`:52 hotPosts`도 이 화면만 씀 | **고르기 카드 #435로 사용자에게 물음**(니루톡에 진입점 연결 vs 삭제). 2026-11 디자인 확정(a713e7e) 때 진입 버튼이 빠진 뒤 그대로(이 문서 아래 옛 보고 2건: "실시간 인기글 화면은 들어갈 길이 없음", "등록만 되고 여는 곳 0건") |
| 2 | 오늘(홈) 스택의 `ReviewWrite` | `navigation/HomeStackNavigator.tsx:39` 등록, `:16` 타입. ReviewWrite를 부르는 곳은 일정(`SchedulingScreen.container.tsx:110`, `PastTripScreen.tsx:114`)·니루톡(`TripReviewComposeScreen.tsx:235`)·둘러보기(`DetailScreen.container.tsx:89,249`)뿐 — 홈 스택 화면에서는 0. 홈의 장소 카드는 `검색` 탭의 DetailScreen으로 건너감(`HomeScreen.container.tsx:92`, `sections/shared.tsx:57`) | 삭제(등록 1줄 + 타입 1줄 + import 1줄). 화면 파일은 다른 스택 3곳이 써서 남김 |
| 3 | `components/ExploreSwitch.tsx`(42줄) | import 0. 시안 D(니루톡을 둘러보기 안 두 칸으로) 부품 — 지금 master는 니루톡 탭이 보임(`MainTabNavigator.tsx:42`, CLAUDE.md의 "master는 시안 D라 니루톡 탭 숨김"은 코드와 다름) | 삭제 |
| 4 | `screens/search/components/RecentPlaces.tsx`(34줄) + `hooks/useRecentPlaces.ts`의 `useRecentPlaces`·`clearRecentPlaces`(약 17줄) | 부품 import 0. 기록은 계속 함: `DetailScreen.container.tsx:61 addRecentPlace` → AsyncStorage에 쌓기만 하고 보여 주는 곳 없음(훅을 쓰는 건 이 부품과 `__tests__/hooks/useRecentPlaces.test.tsx`뿐) | 확인 — 둘러보기 허브에 '최근 본 곳' 다시 붙일지(ia-pages.md 허브 시안 공통 부품이었음), 아니면 부품·훅·`addRecentPlace` 호출까지 삭제 |
| 5 | `components/ui/IconButton.tsx`(62줄) | import 0(아래 옛 보고 "아무도 안 쓰는 파일·부품"에서 이미 짚었는데 남은 것) | 삭제 |
| 6 | `components/ui/Skeleton.tsx`(35줄) | import 0. 지금 스켈레톤은 화면마다 회색 View(`HomeScreen.view.tsx:197` 등)·`components/mix PhotoCardSkeleton` | 삭제(또는 디자인 시스템 v2에서 한 부품으로 쓸 거면 연결) |
| 7 | `components/GoogleMapsIcon.tsx`(25줄) | import 0. 2026-11-16 사용자 요청으로 만든 구글 지도 핀 아이콘 — 지금 '구글 지도로' 버튼은 이걸 안 씀 | 확인 — 상세의 바깥 링크 버튼에 다시 쓸지, 삭제 |

`types/images.d.ts`는 import 0이지만 전역 타입 선언이라 정상(지우면 안 됨).

**타입(params list)과 실제가 어긋난 것** — 동작에는 지금 문제 없음, 정리 대상:
- `navigation/MainTabNavigator.tsx:21-27` `MainTabParamList`가 홈·일정·타비톡·설정을 `undefined`로 둠 → 다른 탭 안 화면으로 가는 호출이 전부 `as any`로 타입 검사를 끔: `HomeScreen.container.tsx:65,72,76,86,92`, `screens/home/components/sections/shared.tsx:57,60-65`, `SchedulingScreen.container.tsx:171`, `SettingsScreen.container.tsx:93-96`(any 내비게이션). 검색처럼 `NavigatorScreenParams<…StackParamList>`로 바꾸면 이름 오타를 tsc가 잡음. (확인 필요)
- `components/StripBanner/index.tsx:180` 띠배너 누르기 = 변수 `t.tab`·`t.screen`으로 navigate. 앱 상수(`constants/stripBanners.ts:55,66,75,84,93`)는 다 있는 이름이지만, 서버 띠(`services/stripBanners.ts:13-22 toTarget`)는 문자열이면 그대로 받음 → 관리자 사이트에서 없는 화면 이름을 넣으면 눌러도 아무 일 없음(개발 모드 경고만). **확인 필요** — 앱 쪽에 허용 목록을 두거나 관리자 사이트에서 고르기로.
- `CommunityStackNavigator.tsx:15-22` CommunityScreen params: `updatedPost`·`fromComment`는 보내는 곳·읽는 곳 0. `newPost`는 `PostCreateScreen.container.tsx:45`가 보내지만 `CommunityScreen.container.tsx:38-43`은 안 읽음. 반대로 거기서 읽는 `fromEdit`은 타입에 없고 보내는 곳도 0(죽은 갈래, 주석 `:45`대로 지금은 markAllStale이 대신함).
- `ScheduleStackNavigator.tsx:18-26` SchedulingScreen params 중 `id`·`title`·`start_date`·`end_date`는 보내는 곳·읽는 곳 0(읽는 건 `createCity`·`from`만, `SchedulingScreen.container.tsx:32-34`). 같은 파일 `:10-15` `Plan` 타입도 쓰는 곳 0.
- `SearchStackNavigator.tsx:28` `FacilityScreen: { kind?: string }` — 읽기는 함(`FacilityScreen.container.tsx:35`)이지만 kind를 넘기는 곳 0(허브는 `SearchHubScreen.container.tsx:100`에서 인자 없이).
- `HomeStackNavigator.tsx:16` ReviewWrite 타입에 `existingReview`가 없음(다른 스택 3곳엔 있음) — 2번을 지우면 같이 사라짐.
- `SearchStackNavigator.tsx:17` `SearchHomeScreen: { query?: string }`에 `| undefined`가 없어 탭 첫 진입(params 없음)과 타입이 다름. 읽는 쪽은 `route.params?.query`로 안전.

이름 오타(없는 화면을 부르는 navigate): **0건**. `navigate|push|replace("…")`·`screen: "…"`·`returnTo: "…"` 문자열을 전부 등록 이름·탭 이름과 대조함. 동적 이름은 위 띠배너와 `hooks/useReturnToTab.ts:18 parent.navigate(returnTo)`(넘기는 값은 지금 "설정"뿐) 두 곳 — 확인 필요로 둠.

**지우면 줄어드는 줄(추정)**: 1번 HotPosts 화면 194 + 등록·타입·import 3 + services 함수 약 12 = 약 210(테스트 82줄 + community.test 일부도 같이), 2번 3, 3·5·6·7번 부품 164, 4번(삭제를 고르면) 51, 타입 정리 약 15 → **앱 코드 약 440줄, 테스트 약 100줄.** 1·4·7번은 사용자 결정 뒤에.



## 국내 앱다움(#284) 브랜치 겹침 — 합치는 순서 (2026-12-24 오토파일럿 19:34 KST 회차)

결재 전 메모만. 브랜치끼리 같은 파일을 고쳐서 승인 순서대로 합칠 때 맞출 곳.
- ~~**숫자 표기 함수가 두 벌**~~ → 2026-12-24 autopilot/format-one에서 utils/format 하나로 합침(상세 점수는 formatScore): dense-cards `utils/format.ts`(formatCount·formatRating·formatDistance·placeBadgeLabels)와 detail-dense `utils/detailFormat.ts`(formatCount·formatRating). 둘 다 승인되면 detailFormat을 지우고 format.ts로 합친다(formatRating 인자 모양이 다름: format.ts는 `(avg, count)` → 문자열|null, detailFormat은 `(v)` → "4.5"). talk-dense도 같은 함수를 화면 안에 두면 같이 합친다. 영향: 작다(중복 정리).
- **SearchHubScreen.view.tsx**: strip-banner(띠배너 자리)와 hub-search-sticky(맨 위 검색창·돋보기 제거)가 같이 고침 — import 줄에서 작은 충돌 예상.
- **styles/foundation.ts**: dense-cards(rhythm 값)·strip-banner(배너 높이)·token-ratchet-fix(fine 글자) 셋이 서로 다른 줄을 고침 — 자동으로 합쳐질 가능성 큼.
- **DetailScreen.view.tsx**: detail-dense와 token-ratchet-fix(creditText 한 줄). 한 줄 떨어져 있어 자동 병합 예상.
- detail-dense 에뮬레이터 실행 51561418832에서 작은 지도가 빈 바탕으로 찍힘(코드는 높이만 바뀜) — 합치기 전 다음 실행에서 다시 볼 것.

## 서버 회원 탈퇴 f94bd79(협업자 커밋, 이미 배포) (2026-12-17 오토파일럿 32회차)

결재 전 제안만 — 코드 안 바꿈. 탈퇴 방식(전부 삭제 vs 글 남기기 #243)은 고르기 카드에서 사용자 결정 대기.
- `middlewares/requireAuth.js`: 로그인 필요한 **모든 요청마다** `users` 한 번 조회(탈퇴 토큰 막기). Render 무료+Supabase 왕복이라 요청당 수십 ms 늘어남. 제안: userId별 60초 메모리 캐시(탈퇴 때 캐시에서 지움) 또는 탈퇴 시각보다 먼저 발급된 토큰만 막기(`iat` 비교).
- `routes/users.js` DELETE: 남의 글이 같은 사진을 쓰는지 보려고 `profiles`·`posts`·`place_reviews` **전체를 1000행씩 훑음** — 글이 늘면 탈퇴 한 번이 수십 초. 사진 경로가 `user_id/...`로 서버가 정하게 바뀐 뒤(#180)라면 공유될 일이 없어 훑기 자체를 뺄 수 있음.
- 사진 삭제 실패 시 계정은 남기고 오류(재시도 가능) — 좋음. OAuth 연결 해제·신고 기록 정리는 #243 방식으로 가도 살릴 부분.
## 28·29차 교차 검토·애니 성지 상세·프로필 고치기 (2026-12-21 버그 찾기 30차)

고친 것(design-loop, 결재 #306): 환율 붙여넣기 앞에 마침표가 있으면 0("Approx. ¥3,000" — 29차가 만든 것), 인기글 날짜 9시간 밀림(28차에서 빠진 HotPostsScreen, 지금은 들어가는 길 없음), 애니 성지 '출처 보기'가 주소 두 개 붙은 성지 11곳에서 안 열림(useAnimeSpots firstUrl).
보고만:
- 서버 scripts/importAnimePilgrimage.js:47 — 원본 '발견출처'의 " ; "로 붙은 주소를 나눠 넣기(syncAnimePlaces.js sources도 같음). 앱은 첫 주소만 씀. 영향 작다.
- contexts/TripContext.tsx — 일정 쓰기 axios에 timeout 없음 → 응답 없이 걸린 쓰기가 있으면 그동안 조용한 상세가 전부 '오래된 응답'으로 버려짐. timeout 15초 제안. 영향 중간.
- 같은 날 순서 저장 1·2번이 둘 다 실패하면 화면은 1번 순서, 서버는 원래 순서(28차 전부터). 영향 작다.
- CategoryScreen.container.tsx:48 — paramsKey에 autoFocusSearch 없음(같은 종류·검색어로 '검색으로 열기'만 바뀌면 펼침 안 바뀜). 영향 작다.
- 프로필 닉네임: 이미 20자 넘는 이름(구글 실명)이면 Android maxLength와 상태가 어긋날 수 있음 — 처음 값을 20자로 자를지 정하기, 실기기 확인. 키보드 열릴 때 아래 고정 저장 버튼 위치도 실기기 확인.

## 환율·날씨 상세 (2026-12-21 버그 찾기 29차 C)

범위: 와이어프레임 ⑩ 환율(`ExchangeRateDetailScreen.container`·`.view`, `hooks/useExchangeRate.ts`, `domain/exchange.ts`)과 ⑨ 날씨 상세(`WeatherDetailScreen.container`·`.view`, `domain/weather.ts`, `utils/weatherApi.ts`).
고친 것(`domain/exchange.ts`, 환율 container, 테스트 `__tests__/domain/exchange.test.ts`):
- 계산기에 가격을 붙여넣으면 소수점 뒤 숫자까지 이어 붙여 "1,280.50"이 128,050엔(100배)으로 계산됨 → 소수점 앞만 읽음. 일본 사이트 가격 "¥３,０００"(전각 숫자)은 0이 됨 → 전각 숫자·소수점을 반각으로.
- 엔 → 원 결과가 12자리를 넘을 때(1,000억 엔대) 바꾸기를 누르면 입력 12자리 제한에 잘려 10분의 1인 다른 금액이 새 입력이 됨 → `swapInput`: 그때는 입력을 그대로 두고 방향만 바꿈(0으로 반올림되는 경우와 같은 처리).
문제없던 것: 빈칸·0으로 시작·쉼표·12자리 제한(51회차), 환율 실패 → 다시 시도, 캐시 1시간·동시 요청 합치기, 1엔 미만 결과 표시, 날씨 칩 빠르게 바꿀 때 alive 플래그·로딩 중 칩 유지, 실패 → 다시 시도, 여행 없음·끝난 여행·예보 범위 밖(안내 문구)·일부만 안(남은 N일)·여행 중(지난 날 빼고 오늘부터)의 날짜 축, 기온 빈 날 '—', 응답 모양이 깨져도 실패 화면(then 안 throw도 catch), 화면 글자에 일본어·영어 없음.
결재 전 제안만:
- 환율 '오늘' 줄과 '전날보다'는 실제로 마지막 두 영업일(ECB) 비교라, 주말·월요일 낮엔 금요일 환율을 '오늘', 금요일 대비 목요일 변동을 '전날보다'로 보임(작다) — history 마지막 날짜가 오늘이 아니면 'M.D 기준'으로 적을지 문구 결정.
## 둘러보기 허브·목록·도시 바꾸기 (2026-12-21 버그 찾기 29차 D)

범위: 둘러보기 허브(내 도시 사진·종류 타일·저장한 곳 줄), 카테고리 지도+시트(`CategoryScreen.*`·`usePlacesInBounds`·`usePlaces`), 코인락커·충전(`FacilityScreen.*`·`useFacilities`), 저장한 곳 도시 줄·도시 시트. 서버 places·favorites·trips 대조(읽기만).
고친 것:
- 코인락커·충전(`useFacilities.ts`): 실패한 뒤 '다시 시도'·다른 종류·지도 옮기기로 다시 받는 동안에도 '불러오지 못했어요'가 그대로 떠, 새로 누른 종류까지 실패한 것처럼 보임(성공해야만 풀렸음) → 받기 시작할 때 실패 표시를 지움.
- 카테고리 지도(`CategoryScreen.view.tsx`·`.container.tsx`): 검색으로 연 화면이 스택에 남은 채 홈 '더보기'로 다른 종류가 다시 쓰이면 검색어는 비는데 펼친 검색창이 남아 제목('카페') 대신 빈 검색칸이 보임 → 들어온 값이 바뀌면 검색창 펼침을 새로 정함.
문제없던 것: 늦은 응답 버리기(usePlacesInBounds·useFacilities alive), 종류 바꿀 때 지난 핀·시설 지움, 여행 없을 때 허브·목록·코인락커 모두 도쿄로 같음, 허브 타일은 region 없이 여행 도시(허브 사진과 같은 도시), 저장한 곳 0개면 허브 구역 숨김·더미 사진은 photoUrl로 회색 칸, 도시 시트 닫기·폰 뒤로(Modal onRequestClose), 목록 실패·빈 결과 문구와 다시 시도. 카테고리 지도는 영역 150곳 한 번 받기라 페이지네이션 없음(usePlaces는 홈 PICK만 씀, e5e4b75에서 초기화 확인).
결재 전 제안만:
- 저장한 곳·카테고리·코인락커 이름이 `name_ko || name`이라 한국어 이름 없는 곳은 일본어가 보임(서버 favorites도 같은 대체) — 장소 데이터 품질은 그대로 두기로 한 항목이라 보고만(작다).
- (고침, 관리자 직접) 코인락커 `startCity`가 `CITY_META[...]`를 바로 읽어 TripCity 밖 도시로 된 여행이면 화면이 죽던 것 → 표에 없으면 도쿄(허브·카테고리와 같게). 남은 것: 서버 POST/PATCH /trips가 도시 값을 검사하지 않음(작다).

## 일정 편집 (2026-12-21 버그 찾기 28차 A)

범위: 일정 Day·편집 화면(추가·삭제·시간·이름·드래그), 이동 구간, TripContext 일정 쓰기, 서버 routes/schedules.js·trips.js 대조(읽기만).
고친 것(`contexts/TripContext.tsx`):
- 앱 시작·복귀·토큰 갱신 때 조용히 받는 여행 상세(잠든 서버면 30~60초)가 보낸 뒤 일정을 고치면, 고치기 전 일정을 들고 늦게 와 방금 추가한 장소가 화면에서 사라지고(서버엔 있어 다시 추가하면 중복) 끌어 옮긴 순서가 되돌아감 → 일정 쓰기 시작 횟수·진행 중 개수를 세어, 보낸 뒤 쓰기가 있었거나 보낼 때 진행 중이던 응답은 보던 여행의 일정만 버리고(여행·Day는 반영) 다음 복귀·일정 탭 진입 때 다시 받음(syncFailed).
- 같은 날을 연달아 두 번 끌면 순서 저장 두 개가 동시에 나가, 서버가 일정마다 따로 update(Promise.all)라 두 요청이 섞이거나 앞 요청이 나중에 처리돼 서버엔 다른 순서가 남음(다시 들어오면 순서가 바뀜) → 같은 날 순서 저장은 앞 요청이 끝난 뒤 보냄.
문제없던 것: 일정 쓰기 Bearer + 401 한 번 갱신 재시도, 삭제 연타·404, 추가 연타(addingRef), 순서 실패 때 옮긴 일정만 되돌림, 이동 구간이 좌표 없는 일정 건너뛰기, 수정 응답이 sort_order 유지. 여행 날짜 줄이기·다른 Day로 옮기기는 앱에 기능이 없음(서버 PATCH /trips/:id는 도시만).
결재 전 제안만:
- 같은 일정의 시간을 빠르게 두 번 바꾸면(잠든 서버) 두 PATCH 응답 순서대로 화면이 바뀌어 마지막 고른 시간이 아닌 값이 보일 수 있음(작다) — 일정별 요청 번호로 마지막 응답만 반영.
- 지우는 중인 일정이 든 채로 순서를 바꾸면 삭제가 먼저 끝날 때 서버가 400('이 날의 일정이 아닌 항목') → 순서 전체가 되돌아가고 '순서를 저장하지 못했어요'(작다) — 보낼 때 지우는 중인 id 빼기.
## 날짜·시간대 경계 (2026-12-21 버그 찾기 28차 B)

고친 것: **니루톡 글·댓글 시각이 한국 폰에서 9시간 밀림**. 서버 DB `posts`·`comments`의 `created_at`이 timestamp without time zone이라 `"2026-12-10T15:07:01.690403"`처럼 시간대 없이 UTC로 옴(실서버 /community/posts 응답과 글 사진 파일 이름의 Date.now()를 대조해 UTC 확인). `new Date()`는 이걸 기기 현지 시각으로 읽어, 한국 폰에선 방금 쓴 글·댓글이 "9시간 전", 하루 넘은 글 날짜도 9시간 앞당겨 보였음(CI 에뮬레이터는 UTC라 안 드러남). → `domain/serverTime.ts` `parseServerTime`(시간대 표시 없으면 UTC로)을 목록 `timeAgo`(sections/shared.tsx)·글 상세 `formatRelativeDate`(TaviTalkPostDetailView.tsx)에 씀. 테스트 `__tests__/domain/serverTime.test.ts`(Seoul·LA·UTC에서 통과).

문제없던 것: tripPhase·D-day·여행 기록 D-숫자·리뷰 기간(localDay, 56회차·21차에 고친 그대로), scheduleStatus 오늘·다음 갈 곳(ymd 기기 날짜), 여행 만들기 달력(minDate·기간 표시·박수 — 로컬 날짜·Date.UTC 일수, 월말·연말·윤년 안전), 날씨 날짜 축(서버 Asia/Tokyo 날짜, 요일은 로컬 `T00:00:00`), 장소 리뷰 7일 수정 제한(place_reviews는 timestamptz), 이벤트 마감 D-숫자(timestamptz), 최근 번역 오늘/어제(기기 날짜), 서머타임 하루 23·25시간(round).

결재 전 제안만:
1. 해외 로밍(폰 시간대 ≠ +9)에서 '오늘'은 폰 날짜 기준 — 미국 시간대 폰은 일본 날짜보다 하루 늦게 여행 중으로 바뀜. 일본 여행 앱이라 '오늘'을 Asia/Tokyo로 고정할지 기획 결정(ymd·localDay·getTripPhase 전체에 걸림). 영향: 작다(한국·일본 폰은 같은 날짜).
2. 서버 쪽 근본 해결은 posts·comments(·profiles·users) `created_at`을 timestamptz로 바꾸는 마이그레이션(`ALTER ... TYPE timestamptz USING created_at AT TIME ZONE 'UTC'`). 그러면 앱의 parseServerTime은 그대로 둬도 무해. 영향: 작다.

## 22~26차 수정 교차 검토 (2026-12-21 오토파일럿 01:34 회차, 27차)

하위 에이전트가 0440849·972747a·baf31fa·30465ce·0cda382를 읽기만 하고 검토 → 요청 폭주·무한 반복은 없음. 고친 것(27차 커밋):
- 26차 알림 토큰 재해제가 로그아웃 뒤에도 옛 로그인 토큰(7일, API 전체 권한)을 기기에 평문으로 남김 → 알림 토큰과 시각만 남기고, 서버 새 길 `POST /push/token/release`(로그인 없음, 그 시각 이전 등록만 지움, 서버 autopilot/push-release)로 다시 지움. 로그인 토큰 없이 로그아웃된 경우(세션 거절·만료)도 같은 길. 서버 배포 전엔 404라 기록을 남겨 두고 다음 시작 때 또.
- 24차 글 검색 다시 받기가 오프라인에서 실패하면 보던 결과가 사라짐 → 같은 검색어 다시 받기 실패는 결과 유지.
- 25차 일정 다시 받기가 404 등도 실패로 셈 → 응답 없음·5xx만.
- 26차 번역이 요청을 안 끊게 바뀐 뒤 같은 글자 요청이 겹침 → 받는 중인 글자는 빼고 보냄.
남은 것(낮음): 로그아웃 doUnregister의 authFetch가 401이면 기기에 저장된 accessToken으로 다시 보냄(주석과 다름, 지금은 해 없음). 다른 계정으로 로그인했는데 알림 권한이 없으면 못 지운 기록이 다음 시작까지 남음.

## 오프라인·서버 콜드스타트·푸시 알림 (2026-12-21 버그 찾기 25차)

고친 것(design-loop): 오프라인으로 켜서 기기 저장본을 먼저 보인 뒤 받기가 실패하면 니루톡 목록·홈 미리보기가 당겨서 새로고침 전까지 옛 글(CommunityContext fetchPostsIfNeeded가 실패 상태면 다시 받기), 일정·여행 목록도 앱을 껐다 켜기 전까지 저장본 그대로(TripContext resyncIfFailed — 앱 복귀·일정 탭 진입 때 실패했을 때만 다시 받기).
문제없던 것: 우리 서버 fetch·axios 90초 제한(콜드스타트보다 넉넉), 날씨 40초+직접 호출, 여행 경보·공지·애니 성지 실패 문구와 다시 시도, 로그인 폴링(일시 오류는 계속 폴링), 로그인·로그아웃 때 푸시 토큰 등록·해제 순서(serial).
26차에서 고친 것(design-loop): 오프라인 로그아웃 때 못 지운 푸시 토큰을 '지울 토큰 + 그때의 로그인 토큰'으로 남겨 다음 앱 시작 때 다시 지움(services/notifications.ts retryPendingPushUnregister, 다시 등록되면 기록 버림), 공지사항 목록 로딩을 Spinner onRetry로(8초 뒤 다시 불러오기, 요청 번호로 늦은 응답 무시), 일정 장소 번역은 2.5초 뒤에도 요청을 끊지 않아 늦은 번역이 기기 저장에 들어감(다음 검색부터 한국어).
결재 전 제안만 — 코드는 안 바꿈.

- 알림을 눌러 앱을 열어도 어느 화면으로도 안 감(`App.tsx` addNotificationResponseReceivedListener가 빈 함수, 앱이 꺼져 있을 때의 getLastNotificationResponseAsync도 없음). 관리자 사이트도 data를 안 보내서 지금은 '앱 열기'만 됨. 제안: data에 `{ screen: "NoticeDetail", id }` 같은 약속을 정하고 navigationRef로 이동(차가운 시작은 NavigationContainer onReady 뒤). 영향: 중간(기능 결정).
- (26차 일부 고침) 오프라인·잠든 서버(5xx) 로그아웃은 다음 시작 때 다시 지움. **남은 것**: 서버가 refreshToken을 거절해 생긴 자동 로그아웃·7일 넘게 안 켠 폰은 로그인 토큰도 만료라 DELETE /push/token이 401(routes/push.js requireAuth + user_id 일치) → 앱만으로는 못 지움. 서버 제안: DELETE를 인증 없이 토큰만으로(토큰 모양 검사, 토큰을 아는 건 그 폰뿐) 받기. 영향: 작음.
- (26차 일부 고침) 일정 장소 번역(`utils/koreanize.ts`) 2.5초 — 이제 요청은 끊지 않아 늦은 번역이 기기 저장에 들어가 같은 장소를 다시 고르면 한국어. **남은 것**: 이미 일정에 빈 주소로 들어간 장소를 나중에 다시 번역해 채우는 곳은 없음(일정 항목 수정 API를 거쳐야 해서 결정). 영향: 작음.
- 홈 여행 카드는 앱 복귀(AppState)로만 다시 받음 — 앱 안에서 네트워크가 돌아오면 일정 탭에 들어가야 갱신. NetInfo를 붙이면 바로 가능(패키지 추가라 결정). 영향: 작음.

## 니루톡 글쓰기·글 검색·내 글·로그아웃/탈퇴 (2026-12-21 버그 찾기 24차)

고친 것(design-loop): 여행후기 올린 뒤 '후기' 게시판에 안 보임(markAllStale 빠짐), 글 검색 결과에서 글을 지우거나 고치고 돌아오면 옛 결과가 남음(다시 받기).
문제없던 것: 글쓰기 연타·401 재시도·사진 일부 실패, 검색 늦은 응답, 내 글 요청 번호, 로그아웃(메인 화면이 통째로 내려가 화면 상태가 남지 않음), 탈퇴 실패 알림.
결재 전 제안만 — 코드는 안 바꿈.

- 글쓰기·여행후기 '취소'가 쓴 내용이 있어도 묻지 않고 닫음(`PostCreateScreen.container.tsx` onCancel). 제안: 제목·본문·사진이 있으면 '나갈까요?' 한 번. 영향: 작음(결정).
- 여행후기 화면은 토큰이 갱신되면(accessToken 바뀜) 포커스 효과가 다시 돌아 장소 목록을 한 번 더 받음(`TripReviewComposeScreen.tsx` useFocusEffect 의존성). 제안: 토큰은 ref로 읽고 의존성에서 뺌. 영향: 작음(요청 1번 더).
- 내 정보 '내 글' 개수(`SettingsScreen.container.tsx`)는 포커스마다 받는데 실패해도 다시 시도가 없음(숨김만). 영향: 작음.
- CommunityContext 기기 저장본의 게시판 목록은 로그아웃해도 남음 — 공개 글이라 개인정보는 아니지만, 다른 계정으로 들어가면 이전 계정이 보던 목록이 잠깐 보임. 영향: 작음.

## 일정 편집 죽은 화면·자정 넘김 (2026-12-20 오토파일럿 23:34 회차, 버그 찾기 20·21차 부산물)

결재 전 제안만 — 코드는 안 바꿈.

- `screens/schedules/TripEditScreen.view.tsx`(427줄): `TripEditScreen.view.search.tsx`가 `React.ComponentProps<typeof TripEditScreenView>` **타입으로만** 씀. 화면에는 안 그려지는 죽은 코드이고, 안의 `formatDate`가 `new Date(dateStr)`(UTC 자정)라 살리면 UTC 서쪽에서 하루 전 날짜가 나옴. 제안: props 타입만 `.view.search.tsx`(또는 types 파일)로 옮기고 파일 삭제.
- 앱을 켜 둔 채 자정을 넘기면: 오늘 탭 `todayStr`은 다시 그릴 때만 계산, 일정 화면은 처음 고른 Day가 남음(pickedFor 키가 여행 id·일수뿐). 제안: AppState 'active' 복귀·자정 타이머로 '오늘' 값을 갱신하는 공통 훅(`useToday`) 하나를 두고 두 화면이 씀.
- 여행 만들기 중 달력·도시 '변경'이 눌림(보낸 값과 화면 값이 잠깐 다름) — 보내는 중엔 막기. 만드는 중 로그아웃하면 응답이 빈 화면에 새 여행을 넣음 — createTrip에 세션 확인(sessionRef) 추가.

## design-loop 999db78~7a79683 검토 (2026-12-20 오토파일럿 04:34 회차)

홈 2×2 칸(여행 중 번역·긴급 연락처)·저장한 곳 도시 시트·편의시설 가까운 곳·댓글 칸·날짜 칩·애니 성지 목록/작품 상세 diff 직접 읽음. 큰 버그 없음(라우트 이름·import·스타일 키 확인).
1. 애니 성지 목록(`AnimePilgrimageListScreen`): 포스터 없는 작품은 포스터 자리를 통째로 빼서, 포스터 있는 줄과 제목 시작 위치가 52+12px 어긋남(목록이 지그재그로 보임).
   제안: 같은 크기의 연회색 칸 + 작은 아이콘으로 자리 유지. 영향: 작음(포스터 없는 작품 비율에 따라). 디자인 판단이라 와이어프레임 ⑰과 함께 결정.

## 59회차 — 둘러보기 허브 사진 (2026-12-18 오토파일럿 59회차, CI 50317543086 사진)

1. 둘러보기 허브 맨 위 '도쿄' 사진(`assets/cities/tokyo.jpg`)이 야마나시 아라쿠라야마 츄레이토 탑 + 후지산이라 도쿄가 아님. 크기도 275×183이라 허브 큰 사진(높이 200, 폭 전체)에서 흐림. 다른 14장도 출처 기록 없음(CREDITS.md).
   제안: 위키미디어 공용 CC 사진(도쿄는 시부야·도쿄 타워 등)으로 바꾸고 CREDITS.md에 적기 — 사용자가 사진을 구하는 중이라 결정 대기. 영향: 중간(첫인상, 도시 이름과 사진이 어긋남).

## 57회차 — 56회차 남은 것 정리 (2026-12-18 오토파일럿 57회차, 서브에이전트 2개)

고친 것(design-loop): 56회차 5번 authFetch 두 벌 → 실제로는 세 벌(useReviewWrite 포함), utils/authFetch.ts 하나로(refresh를 인자로 받아 순환 import 없음). 55회차 2번 일정 편집 '추가' 실패 때 시간 지워짐(원인은 view.search). 56회차 3번 날짜 빈 여행 NaN일차 → PRE·totalDays 0. 56회차 4번 LA 시간대 jest를 CI unit.yml에(npm run test:tz).
남은 결정은 56·55회차 목록 그대로(리뷰 기간 7일 기준, 서버 공개 번역 API 등).

## 56회차 — 공통 Context·도메인 날짜·서버 라우트 (2026-12-18 오토파일럿 56회차, 서브에이전트 3개)

고친 것(design-loop): 로그아웃 뒤 늦게 온 이전 계정 여행 목록(7e7c4fd), 기기 시간대가 UTC 서쪽이면 여행 단계·홈 날짜·D-day·마지막 날 활성 여행이 하루 어긋남(f706062·487b805·2e79961, domain/tripPhase localDay). 서버는 autopilot/server-bugs-56(결재).

결정 대기(코드 안 바꿈):
1. ~~남은 UTC 날짜 읽기~~ → 70076b2에서 고침(TripReviewComposeScreen.tsx:65 리뷰 기간 계산만 2번과 함께 남음).
2. 리뷰 작성 기간 7일을 마지막 날 0시(UTC)부터 셈(SchedulingScreen.container.tsx:72, TripReviewComposeScreen.tsx:65) — 의도 확인 필요.
3. getTripPhase에 날짜가 비면 NaN 일차. (mapCluster delta 0은 b652a95에서 고침)
4. jest는 Seoul 고정 — CI에 `TZ=America/Los_Angeles npx jest` 한 번 더 돌리기 제안.
5. ~~401 재시도 없음·refreshOnce undefined 저장~~ → b59ff8a·566184a에서 고침(authFetch가 Auth·Favorites에 두 벌 — 나중에 하나로). 남은 것: 로그인 전 누른 하트가 로그인하면 사라짐(정책).
6. 서버: 번역·STT·Vision 경로가 인증 없는 공개 API(구글 비용) → requireAuth 또는 IP 제한, 안 쓰는 /speech-to-text 삭제. 로그인 콜백 실패 페이지에 err.message(auth.js:260·398). /posts/:id/likes-count?user_id=로 남의 좋아요 여부 조회 가능(community.js:584). like-toggle이 임시저장 글 확인 안 함(542). 프로필 upload-url 인증 없음. (닉네임 검사·개인정보 로그·임시저장 글 좋아요는 서버 autopilot/server-bugs-56b 결재) 구글 네이티브 로그인은 id 토큰을 access_token 칸에 저장해 탈퇴 때 연결 해제 실패(auth.js:429, 지금 안 씀).

## 55회차 — 여행 만들기·일정 편집·니루톡 게시판·여행후기·약관·저장한 곳 (2026-12-18 오토파일럿 55회차, 서브에이전트 3개)

범위: TripEditScreen·AddTripModal·TripContext.createTrip, 니루톡 BoardScreen·HotPosts·ProfileScreen·TripReviewCompose, 설정 긴급 연락처·고객센터·약관·공지 상세, 저장한 곳·편의점·인트로·권한 안내.
바로 고친 것(design-loop 9커밋): 여행 만들기 '완료' 연타 두 여행, 일정 편집 '추가' 연타 두 번 들어감·늦은 장소 좌표가 새 선택 덮음(떠난 뒤 알림창), 늦은 옛 여행 상세가 방금 만든 여행 덮음, 여행후기 여행 빨리 바꾸면 앞 여행 장소가 덮음·게시 연타 두 번, 게시판 다음 쪽 실패가 말없이 목록 끝(→ '다시 시도'), 약관 줄 연타 두 겹, 저장한 곳 지도에서 저장 푼 곳 카드가 남음.
문제없던 것: 긴급 연락처·고객센터 전화/메일(openLink가 실패 알림), 공지 상세, 즐겨찾기 인증 헤더·연타, 인트로·권한 안내·편의점.

1. **여행 만들기 중 '취소'해도 서버에서 만들어지면 일정 화면으로 이동** (작다, 결정) — `screens/schedules/components/AddTripModal.tsx`. 막을지(만들어진 여행은 목록에만) 그대로 둘지.
2. **일정 편집 '추가' 실패 때 골라 둔 시간이 지워짐** (작다) — `TripEditScreen.container.tsx`. 다시 시도할 때 시간을 남기는 게 자연스러움.
3. **게시판 당겨서 새로고침 실패 → 보이던 목록이 전체 오류 화면으로** (작다, 결정) — `contexts/CommunityContext.tsx` refreshPosts. 목록 유지 + 토스트 제안. 메인 피드(CommunityScreen) 다음 쪽 '다시 시도' 줄은 관리자가 같은 회차에 넣음(fe03b28).
4. **마감 지난 이벤트 게시판에 [참여하기] 버튼이 남음** (작다, 결정) — BoardScreen 이벤트 머리. '마감됨' 표시 제안.
5. **저장한 곳 서버 목록 실패 때 기기 목록만 말없이 보임** (작다) — 오래된 목록 안내 한 줄 제안. 그리고 name_ko 없는 장소는 일본어 이름이 보임(장소 데이터 품질은 그대로 두기로 한 것과 연결).
6. **긴급 연락처 '일본어로 말하기' 문장** — 일부러 일본어를 보여 주는 기능. DESIGN.md 일본어 금지 규칙의 예외로 적을지.

7. **서버: 아직 안 끝난 여행에도 여행후기를 쓸 수 있음** (작다, 결정) — 서버 `routes/community.js` POST /posts(category=review)는 '종료 후 7일 이내'만 보고 종료 전인지는 안 봄.
8. **서버: GET /community/posts/:id/likes-count?user_id= 로 로그인 없이 남이 어떤 글에 좋아요했는지 알 수 있음** (작다, 결정) — 토큰 기준으로 바꾸기 제안.
9. **서버: 장소 리뷰 작성의 '토큰 없으면 본문 user_id를 믿음' 임시 허용** — 코드 주석대로 다음 앱 빌드 뒤 막을 것(빌드 때 같이 기억).
서버 바로 고친 것(결재 #269, autopilot/server-bugs-55 00b30db): 리뷰 작성 잘못된 입력 500·DB 오류 문구 노출 → 400, 댓글 수정 빈 내용 허용·숫자 내용 500 → 400. 테스트 68.

10. **일정: 여행 바꾸는 중 '다시 시도'는 loadTrips라 고른 여행이 아니라 가장 가까운 예정 여행으로 바뀔 수 있음** (작다, 결정) — TripContext에 '고른 여행 다시 받기'를 둘지.
11. **일정: 시간·이름 바꾸기에 낙관적 반영 없음** — 잠든 서버면 30초+ 예전 값. 낙관적 반영 vs 진행 중 표시.
일정 바로 고친 것(design-loop): 여행기록에서 고른 여행을 받는 동안 예전 여행 일정이 보이고 실패해도 말 없음(→ 스피너·토스트), 일정 줄 장소 종류가 5xx 한 번이면 세션 내내 안 나옴(404만 캐시), 일정 삭제 연타 DELETE 두 번·404를 '삭제 실패'로.

12. **서버: 번역 /speech-to-text·/stt·/image와 프로필 /upload-url이 인증 없이 열려 있음** (중간, 결정) — 외부 API 비용·악용. 토큰을 보내는 앱 빌드 뒤 막기. translation.js 500 응답의 `details: err.message`(외부 API 문구)도 앱이 안 쓰면 빼기.
13. **서버: GET /places/:id는 DB 오류(시간 초과)도 404 'Place not found'** (작다) — 앱이 '없는 장소'로 보여 줌. 오류는 500으로 나누기 제안.
14. **서버: 리뷰 신고 reason·프로필 nickname/bio·users.phone 길이·형식 검사 없음** (작다), routes/images.js는 server.js에 연결 안 된 죽은 코드(지울지).
서버 장소 목록 고친 것(결재 #270, autopilot/server-bugs-55b c5bc534 — #269 위에 쌓임): DB 오류 문구 노출, 소수·무한대 limit/offset 500. 테스트 71.

## 54회차 — 애니 성지·설정 하위·로그인·리뷰 쓰기 (2026-12-18 오토파일럿 54회차, 서브에이전트)

범위: 와이어프레임 밖 화면 — 애니 성지 목록·상세, 지난 여행, 알림 설정·공지·긴급 연락처·고객센터·약관·프로필 편집, 로그인(OAuth 폴링)·AuthContext, 장소 리뷰 쓰기. 서버 anime-pilgrimage·profiles·push·auth·places 대조(읽기만).
바로 고친 것(design-loop): 애니 성지 하트 연타 두 번 처리, 알림 설정 '허용하기' 뒤 토큰 미등록, 공지 새로고침 실패 무안내, 프로필 편집 떠난 뒤 알림창·저장 중 사진 바꾸기, 리뷰 쓰기 401 재시도(authFetch)·떠난 뒤 goBack이 상세까지 닫음·연타 409와 사진 재업로드, 로그인 연타 브라우저 두 번·떠난 뒤 알림창, 리뷰 사진 고르기를 남은 칸만큼(관리자). (지난 여행 늦은 응답은 이미 design-loop에 있었음)
문제없던 것: 서버 /auth/refresh(에이전트는 DB 오류도 401이라 했지만 isWithdrawn이 오류 때 false를 돌려줘 401 안 남 — 관리자 확인), 애니 성지 API 대조·실패/빈 상태 구분, 공지 상세, 긴급 연락처(일본어 문장은 의도), 약관, 프로필 저장 Bearer, AuthContext 갱신 공유·시작 진입, 리뷰 7일 판정(UTC, 앱·서버 같은 식).

1. **알림 종류 스위치(이벤트/혜택 등)가 서버에 안 감 → 꺼도 광고성 푸시를 받음** (크다, 결정) — `screens/settings/NotificationSettingsScreen.tsx` 알림 종류 묶음, 서버 `routes/push.js`
   - 왜: 설정이 폰에만 저장되고 관리자 푸시는 종류를 보지 않고 전원에게 보냄. 광고성 수신 동의 문제(정보통신망법)도 걸림.
   - 고치기: 안 1 서버에 종류 설정 저장 + 보낼 때 거르기 / 안 2 당분간 종류 스위치를 숨기고 전체 스위치만.
3. **애니 성지 '다 저장' 판정이 저장할 수 없는 성지까지 셈** (작다, 결정) — `screens/search/AnimePilgrimageListScreen.tsx:48,102`
   - 왜: spot_count는 전체 성지, 저장은 place_id 있는 성지만 → 하나라도 place_id가 없으면 하트가 안 차고 취소가 안 됨. 실제 데이터에 그런 행이 있는지는 미확인.
   - 고치기: 서버 /titles가 savable_count를 같이 주고 앱이 그 수로 판정.
4. **프로필 저장 401이면 갱신 재시도 없음** (작다) — `contexts/AuthContext.tsx:231`. 리뷰 쓰기에 넣은 authFetch를 공통 도우미(utils)로 올려 프로필·다른 화면에도 쓸지 결정(기존 authFetch 제안과 같은 일).
5. **서버 프로필 PATCH 닉네임 검증 없음·/upload-url 인증 없음** (작다, 서버 결재) — `routes/profiles.js`. trim 뒤 1~20자, upload-url requireAuth.
7. **리뷰 저장 중 떠나면 저장은 되지만 안내 없음** (작다, 기획) — 토스트 띄울지.
8. 그 밖: 애니 성지 상세 하트 연타(중복 저장은 서버가 거름, 해 작음), `useProfileUpload.ts:26` Supabase 공개 주소 하드코딩, 리뷰 POST의 토큰 없는 옛 앱 호환 분기·consume secret 필수화(새 빌드 퍼진 뒤, 기존 항목).

## 53회차 — 니루톡 목록·내 정보 (2026-12-18 오토파일럿 53회차, 서브에이전트)

범위: 와이어프레임 ⑦·⑧ — `CommunityScreen.*`·`PostSearchScreen`·`useMyPosts`, `contexts/CommunityContext`, `SettingsScreen.*`·프로필 편집·탈퇴, 서버 community·users 대조.
바로 고친 것(design-loop): 내 정보 — 저장한 곳을 받기 전·실패 때 "저장 0"(숨김으로). 내 글 — 늦게 온 첫 목록이 지운 글을 되살리고 로딩을 먼저 끔(마지막 요청만). 글 검색 — 실패하면 앞 검색어 결과가 그대로 남음(비우고 실패 문구).
문제없던 것: 목록 늦은 '더 보기'·연타, 게시판 캐시 먼저, 지운 글 목록·저장본에서 빠짐, 사진 칩 빈/실패 화면, 내 글 개수 기준, 로그아웃·탈퇴 순서, 알림 끄기·켜기 푸시 토큰. 401 재시도 없음은 기존 authFetch 제안과 같음.

1. **니루톡 목록 당겨서 새로고침이 실패하면 안내 없음** (작다, 디자인) — `contexts/CommunityContext.tsx` fetchPosts catch, `CommunityScreen.view.tsx` empty
   - 왜: 오류는 목록이 비었을 때만 보임. 글이 있으면 스피너만 멈추고 옛 목록이 최신처럼 남음.
   - 고치기: 토스트 "새로 불러오지 못했어요" 또는 목록 위 띠 — 결정 필요.

## 53회차 — 오늘·일정 Day·여행 만들기 (2026-12-18 오토파일럿 53회차, 서브에이전트)

범위: 와이어프레임 ①·⑤·⑥ — `HomeScreen.*`, 일정 Day·편집 화면, `contexts/TripContext`, `domain/tripPhase`·`schedule`, 서버 trips·schedules 대조.
바로 고친 것(design-loop): 오늘 — 여행을 못 불러오면(저장본 없는 첫 실행·서버 장애) '아직 만든 여행이 없어요'+도시 사진이 뜸 → "여행을 불러오지 못했어요 · 다시 시도"(CHECKLIST 홈 ❌ 칸). 일정 편집 — 순서 저장 실패가 목록 통째를 되돌려 그사이 추가·수정한 일정까지 지움 → 옮긴 일정 순서만 되돌림(`domain/schedule` restoreSortOrder, jest 4), 날마다 마지막 저장만.
문제없던 것: D-N·며칠차(한국 시간), 홈 첫날 일정 정렬, 날씨 도시 바뀔 때 늦은 응답, Day 칩 오늘 맞춤·이동 구간·경로 늦은 응답, 일정 쓰기 Bearer + 401 재시도, 서버 sort_order·90일 상한, 당일치기·겹침 경고.

1. **여행을 만드는 사이 늦게 온 여행 목록이 방금 만든 여행을 지울 수 있음** (작다, 결재) — `contexts/TripContext.tsx` loadTrips·createTrip
   - 왜: 앱을 켤 때 받는 목록이 만들기(POST)보다 늦게 오면 새 여행이 빠진 목록으로 덮고, 예정 여행이 없으면 activeTrip=null. 잠든 서버·401 재시도가 겹칠 때 드묾.
   - 고치기: tripsSeq를 create·copy·delete가 올리고 그 뒤 도착한 목록은 버림. createTrip에서 `++loadSeq.current`.
2. **지난 여행 복사 뒤 상세 불러오기가 실패해도 '완료'로 넘어감** (작다, 결재) — `TripContext.tsx` copyTrip, `AddTripModal.tsx:122`
   - 왜: loadTripFull이 오류를 삼켜 일정 화면에 이전 여행이 그대로 보이거나 '불러오지 못했어요'. '다시 시도'는 가장 가까운 여행을 골라 복사본이 안 나올 수 있음.
   - 고치기: 상세 실패를 알 수 있게(throw 또는 새 id로 다시 시도) + 안내 문구 결정.

## 53회차 — 둘러보기 허브·목록·장소 상세 (2026-12-18 오토파일럿 53회차, 서브에이전트)

범위: 와이어프레임 ②~④ — `SearchHub`, `CategoryScreen.*`·`usePlacesInBounds`·`usePlaces`, `DetailScreen.*`·`placeActions`, `FavoritesContext`, 서버 places·reviews 대조. 코인락커는 52회차에 해서 뺌.
바로 고친 것(design-loop): 장소 상세 — 돌아올 때마다 화면 전체 스피너·새로고침 실패면 보던 장소가 오류 화면, 공유하면 일본어 원래 이름이 나감. 목록 — '이 지역 다시 찾기' 실패 때 옛 핀이 "이 지역 N곳"으로 남고 다시 시도가 안 보임. 저장 하트 — 빨리 두 번 누르면 서버와 화면이 어긋남(가는 중이면 무시).
문제없던 것: 장소 상세 늦은 응답(요청 번호)·리뷰 삭제·신고 인증 헤더·7일 지난 리뷰 수정 숨김·일정 담기 연타, 허브 도시 제목·저장한 곳 거리순, 목록 종류 바꿀 때 지난 핀 지움·캐시, 서버 응답 모양.

1. **검색어가 지금 지도 영역 안에서만 찾아짐** (크다, 디자인) — `screens/search/CategoryScreen.container.tsx:53`
   - 왜: 도쿄 지도에서 "후시미이나리"를 치면 0곳·"이 지역엔 찾는 곳이 없어요". 허브 검색으로 들어와도 시작 영역은 내 도시의 좁은 범위.
   - 고치기: 검색어가 있으면 전국(또는 도시) 기준으로 찾고 결과로 지도를 옮기기, 또는 0곳일 때 "다른 지역에서 찾기" — 어느 쪽인지 결정 필요.
2. **로그인 안 한 상태에서 리뷰 '신고'를 누르면 "인증이 필요합니다."만 뜸** (작다, 디자인) — `screens/search/DetailScreen.container.tsx:145,150`
   - 왜: 토큰 없이 `Bearer null`로 보내 401. 로그인으로 가는 길 없음.
   - 고치기: 토큰이 없으면 요청 전에 "로그인하면 신고할 수 있어요" + 로그인 버튼, 또는 신고 버튼 숨김.
3. **`usePlaces` 다음 페이지 받는 중 요청이 바뀌면 `loadingMore`가 계속 true** (작다, 사소·지금은 안 드러남) — `screens/search/hooks/usePlaces.ts:203-205`
   - 왜: 대체된 응답이 `setLoadingMore(false)` 전에 return. 지금은 `loadMore`를 쓰는 곳이 없음.
   - 고치기: 리셋 경로에서 `setLoadingMore(false)` 또는 finally.

## 52회차 — 여행기록·저장한 곳·코인락커 (2026-12-18 오토파일럿 52회차, 서브에이전트)

범위: 와이어프레임 ⑭~⑯ — `TripHistoryScreen.container`·`PastTripScreen`, `FavoritesContext`·`FavoritesScreen.container`, `FacilityScreen.*`·`useFacilities`, 서버 trips·favorites·places(facilities) 대조. 0afb642에 적힌 것은 뺌.
바로 고친 것(design-loop): 지난 여행 보기 — 만료 토큰으로 보낸 첫 요청(401)이 늦게 와 받은 일정을 '불러오지 못했어요'로 덮음 → 마지막 요청만 반영. 코인락커·충전 — 위치를 받는 사이 칩·지도를 만졌는데 늦게 온 위치가 지도를 끌고 가고 칩을 끔 → 손댄 뒤엔 거리 기준만.
문제없던 것: 인증 헤더(지난 여행·즐겨찾기·삭제), 즐겨찾기 받는 중 하트·로그아웃·실패, 여행 삭제 후 목록, 시설 종류 바꿀 때 늦은 응답.

1. **'가장 가까운 곳' 카드가 실제로 가장 가깝지 않을 수 있음** (작다, 결재) — `FacilityScreen.view.tsx:83-90`
   - 왜: 목록은 지도 가운데 기준으로 받는데 '근처' 판정은 가운데가 내 위치 5km 안인지만 봄 → 확대 후 3~4km 옮기면 받은 범위 밖의 더 가까운 곳이 빠짐.
   - 고치기: '근처' = 내 위치↔가운데 거리 + 3km ≤ 받은 반경, 또는 근처면 내 위치 중심으로 따로 받기.
2. **시설 목록이 붐비는 곳에서 임의로 잘림** (작다, 결재·서버) — 서버 `routes/places.js` GET /facilities
   - 왜: 상자 범위를 정렬 없이 `.limit(1000)` 읽고 거리순 300 → 도쿄(반경 약 6.6km)처럼 1000곳 넘으면 가까운 곳이 빠질 수 있음.
   - 고치기: 페이지를 나눠 끝까지 읽거나 거리순 RPC.
3. **위치 거부·못 받음에 안내 없음** (작다, 디자인) — `FacilityScreen.container.tsx` 위치 effect
   - 왜: 조용히 도시 중심만 보여 '도보 N분'·'가장 가까운 곳'이 왜 없는지 모름.
   - 고치기: 시트 위 "위치를 켜면 가까운 순으로 보여요" + 설정 열기 줄 — 디자인에서 결정.

## 52회차 — 번역 (2026-12-18 오토파일럿 52회차, 서브에이전트)

범위: 와이어프레임 ⑬ 번역 — `screens/home/translation/` 전체(글자·사진·음성, LanguageBar, useRecentTranslations), 서버 `routes/translation.js` 응답 대조.
바로 고친 것(design-loop): 음성 번역 늦은 응답이 바뀐 언어를 덮음·못 알아들은 말이 '인식 실패'로 뜸, 마이크 거부 때 '설정 열기' 없음, 떠난 뒤 실패 창이 다른 화면에 뜸.

1. **사진이 커도 "너무 커요" 안내가 안 나옴** (작다, 사소·서버) — `ImageTranslationScreen.tsx:93`, 서버 `routes/translation.js:9`
   - 왜: multer 10MB 초과가 server.js에 오류 처리기가 없어 413이 아니라 기본 500(HTML)으로 옴 → 앱의 413 안내는 절대 안 나옴.
   - 고치기: 서버에서 multer 오류를 413 JSON으로 바꾸는 오류 처리기.
2. **번역 중에 입력을 고치면 옛 글 결과가 새 글 밑에 붙음** (작다, 동작 결정) — `TextTranslationScreen.container.tsx:57`
   - 고치기: onChangeText에서 로딩 중이면 seq를 올리고 로딩 끔(또는 로딩 중 입력 막기 — 어느 쪽인지 결정 필요).
3. **서버 사진 번역이 자기 자신을 HTTP로 부름(인증 헤더 없이)** (크다, 결재·서버) — 서버 `routes/translation.js:123`
   - 왜: `/translate`에 로그인 검사(사용자 #62 계획)가 붙는 순간 사진 번역이 전부 401→500.
   - 고치기: 번역 함수를 utils로 빼서 두 라우트가 직접 호출 — 로그인 검사 커밋과 함께.

## 52회차 — 니루톡 글 상세·글쓰기 (2026-12-18 오토파일럿 52회차, 서브에이전트)

범위: 와이어프레임 ⑪·⑫ — `redesign/TaviTalkPostDetail*`, `hooks/usePostDetail`, `PostCreateScreen.*`, `hooks/usePostCreate`, `contexts/CommunityContext`, 서버 `routes/community.js` 대조. 24·25회차에 고친 것은 뺌.
바로 고친 것(design-loop): 늦게 온 댓글 목록이 방금 쓴 댓글을 지우고 지운 댓글을 되살림 → `domain/comments.ts` mergeLoadedComments + 마지막 불러오기만 반영(jest 4). 아래 1·2(좋아요)도 같은 회차에 고침.
문제없던 것: 댓글 실패 때 입력 남음, 쓰기 요청 모두 Bearer, 수정 모드 게시판 고정·기존 사진 재업로드 안 함, 삭제 확인 창·목록에서 빠짐.

1. **다시 불러오는 중 누른 좋아요를 늦은 응답이 되돌림** (작다, 사소) — `usePostDetail.ts:117, 158~191`
   - 고치기: toggleLike 때 loadSeq를 올리거나 likeSeq를 두어 토글 뒤 도착한 불러오기는 liked·수를 덮지 않게.
2. **좋아요 여부를 못 받았는데 하트가 열림** (작다, 사소) — `usePostDetail.ts:117`
   - 왜: likes-count 실패에도 likeKnown=true → 이미 좋아요한 글을 누르면 서버가 '취소'로 처리.
   - 고치기: likeKnown은 lRes.ok일 때만 true.
3. **댓글을 쓰거나 지워도 댓글 수·목록 숫자가 그대로** (작다, 결재) — `TaviTalkPostDetailView.tsx:176`, `CommunityContext.tsx:124`
   - 고치기: 컨텍스트에 updatePostCounts(postId, {comments, likes}), 받기 전 개수는 목록 값 ± 이 화면 변화. 목록 숫자를 언제 바꿀지 정해야 함.

## 51회차 — 날씨·환율 (2026-12-18 오토파일럿 51회차)

범위: 와이어프레임 ⑨ 날씨 상세(`screens/home/WeatherDetailScreen.container.tsx`·`.view.tsx`, `domain/weather.ts`, `utils/weatherApi.ts`)와 ⑩ 환율(`ExchangeRateDetailScreen.container.tsx`·`.view.tsx`, `hooks/useExchangeRate.ts`). 서버 `TripJapan_Server/routes/weather.js`와 대조.
바로 고친 것(브랜치 dl-bugs-51): 환율 실패 때 다시 시도 없음 → 눌러서 다시 시도, 16자리 넘는 입력이 다른 숫자로 바뀜 → `domain/exchange.ts` 12자리 제한(jest).
확인했지만 문제 없던 것: 여행이 예보 범위 밖·일부만 안·이미 시작한 경우의 날짜 축과 안내 문구, 요일 계산(로컬 자정), 서버·직접 호출 모두 timezone Asia/Tokyo(한국과 같은 날짜), 칩 빠르게 바꿀 때 alive 플래그, 실패 시 무한 로딩 없음, 인증이 필요한 fetch 없음, 환율 쉼표·빈칸·0 입력.

1. **서버 날씨가 실패하면 기한 없는 지난 캐시를 줘서, 어제 받은 예보의 첫날이 "오늘"로 찍힘** (작다, 사소·서버) — `TripJapan_Server/routes/weather.js`(실패 분기 `if (hit) return res.json(hit.body)` 두 곳), 앱 `WeatherDetailScreen.container.tsx`의 `todayStr = days[0]?.date`
   - 왜: Open-Meteo가 실패하면 서버는 나이와 상관없이 캐시를 200으로 돌려준다. 앱은 첫 날짜를 오늘로 보므로, 자정을 넘긴 캐시면 어제 줄에 "오늘"이 붙고 오늘 칸 최저·최고도 어제 값이다. 200이라 앱의 Open-Meteo 직접 호출(백업)도 안 탄다.
   - 고치기: 서버 실패 분기에서 캐시 나이 상한(예: 6시간)을 두거나, 앱에서 `days`를 오늘(Asia/Tokyo 날짜) 이전 것은 걸러 `todayStr`을 실제 오늘로. 앱 쪽이 서버 배포 없이 되고 홈 날씨에도 같이 쓸 수 있음(`domain/weather`에 `dropPastDays(days, today)`).

## 50회차 — 여행 경보 (2026-12-18 오토파일럿 50회차)

범위: `screens/home/TravelAlertDetailScreen.tsx`(49회차 ba139ba에서 '내 여행 도시 답'을 새로 붙인 화면, 한 파일), 서버 응답 모양은 `TripJapan_Server/routes/travelAlerts.js:60-68`로 대조. 확신 있는 것만 적음. 코드는 안 바꿈.

1. **나라(Nara) 여행이면 경보 본문에 '우리나라'만 있어도 "내 여행 도시가 경보 내용에 있어요"(빨강)** (크다, 사소(결재 후 바로)) — `TravelAlertDetailScreen.tsx:42`
   - 왜: `\`${a.title} ${a.content}\`.includes(cityKo)`는 그냥 글자 포함 검사다. 도시 이름 '나라'는 외교부 본문에 흔한 '우리나라 국민'·'해당 나라'에 그대로 걸린다. 이 화면의 유일한 빨강 줄이 틀리게 뜨는 것이라 신뢰를 바로 깎는다(다른 도시 중 짧은 이름 '고베'·'교토'는 일반 낱말과 겹칠 일이 드묾).
   - 고치기: 도시 이름 바로 앞 글자가 한글이면 맞지 않은 걸로 본다 — `new RegExp(\`(^|[^가-힣])${cityKo}\`).test(text)`. 뒤쪽은 '나라현'·'나라에'처럼 붙어도 되니 막지 않는다('우리나라'는 앞 글자 '리'라서 빠짐). 판정 함수는 `domain/`에 순수 함수로 빼고 jest에 '우리나라 국민'·'나라현' 두 줄 테스트.

2. **본문이 없는 경보에도 "내 여행 도시는 경보 내용에 나오지 않아요"라고 답함** (작다, 사소) — `TravelAlertDetailScreen.tsx:90-94`
   - 왜: 서버는 `remark`가 없으면 content를 `"상세 정보가 없습니다."`로 채운다(`travelAlerts.js:67`). 그러면 도시 이름이 나올 수가 없는데도 앱은 '나오지 않아요'로 안심시키는 문장을 보여 준다. 주석(38-39줄)의 '단정하지 않는다' 의도와 어긋난다.
   - 고치기: 경보 중 본문이 비었거나 대체 문구인 게 하나라도 있으면(서버가 빈 문자열을 주도록 바꾸고 앱은 `!a.content`로 판단하는 게 깔끔) `!cityKo`일 때와 같은 "대개 일부 지역만이에요. 아래에서 지역을 확인해 주세요."로 떨어뜨린다. 대체 문구 비교를 앱에 박지 않으려면 서버 한 줄 수정이 같이 필요 — 서버는 별도 커밋.

3. **영사콜센터 번호를 두 화면에 따로 박아 둠** (작다, 사소) — `TravelAlertDetailScreen.tsx:29`, `screens/settings/EmergencyContactsScreen.tsx:18`
   - 왜: 주석으로 "같은 번호"라고만 묶어 둬서 한쪽만 바뀌면 어긋난다(규칙: 여러 곳에서 쓰는 건 `constants/`로).
   - 고치기: `constants/emergency.ts`에 `CONSULAR_CALL = { label, number }` 하나 두고 두 화면이 가져다 쓴다.

4. **조사 함수 `josa`가 화면 파일 안에만 있음** (작다, 사소) — `TravelAlertDetailScreen.tsx:24-27`
   - 왜: 순수 함수인데 화면에 있어서 테스트도 재사용도 안 된다. 1번 판정 함수와 함께 `domain/`(또는 `utils/korean.ts`)으로 옮기면 1·4를 한 번에 jest로 묶을 수 있다. 동작 문제는 없음(받침 계산 맞음, 16개 도시 확인).

5. **여백·크기 숫자 하드코딩** (작다, 사소) — `TravelAlertDetailScreen.tsx:85, 87`(인라인 `{ marginTop: 16 }`·`{ marginTop: 4 }`), `:132-137`(`paddingBottom: 48`·`paddingTop: 24`·`paddingVertical: 14`·`paddingBottom: 16`·배지 48/24)
   - 고치기: `spacing.lg`(16)·`spacing.xl`(24)·`spacing.xxxl`(48)로, 인라인 두 개는 `styles.title`·`styles.sub`로 빼기(매 렌더 새 객체도 같이 없어짐). 14는 kit 행 높이 규격이 있으면 그걸로, 없으면 그대로.

6. **container/view 분리 안 된 화면** (작다, 방향 결정 필요) — `TravelAlertDetailScreen.tsx` 전체(138줄)
   - 왜: 코드 규칙은 새 화면도 `.container`/`.view`. 지금은 fetch·판정·UI가 한 파일. 다만 작고 단순해서 나누는 이득이 크지 않다 — 1·2번을 고칠 때 판정 로직만 `domain/`으로 빼고 화면은 그대로 둘지, 규칙대로 셋으로 나눌지 결정 필요.

- 작은 것(적어만 둠): 경보 `id`가 서버에서 순번(`JP-${idx}`)이라 '다시 시도'로 순서가 바뀌면 펼쳐 둔 `open`이 다른 경보를 가리킬 수 있음(`:36, 52`) — 다시 불러올 때 `setOpen(null)` 후 1건이면 펼치기로 충분. `export type AlertItem`은 다른 파일에서 안 씀(`export` 빼도 됨).
- 문제 없음: 인증 필요 없는 공개 경로라 Bearer 불필요, `res.ok` 확인·오류 화면·다시 시도 있음, 목록은 0~2건이라 `map`으로 충분(FlatList 불필요), 화면 글자에 일본어 없음, 도시 이름은 `getCityLabel`(CITY_META 단일 출처) 사용.

## design-loop 12-17~18 변경 버그 찾기 (2026-12-18 오토파일럿 47회차)

범위: `autopilot/design-loop` 038f64e~3bd76cb의 화면 변경(.ts/.tsx). 6건 모두 고침(2026-12-18). 확신 있는 것만 적음.

1. **저장한 곳 — 고른 칩이 사라져도 필터가 남아 빈 목록** (작지 않다) — `screens/search/FavoritesScreen.container.tsx:150-151, 170-174` → 고침(7565887)
   - 왜: `city`·`category` 상태는 칩 목록(`cities`·`categories`)이 다시 계산돼도 그대로다. 고른 도시·종류의 마지막 곳을 저장 해제하면 그 칩은 사라지는데 필터는 남는다. 칩 줄은 선택지가 2개 미만이면 통째로 숨겨지고(`[]`), view엔 `ListEmptyComponent`도 없다.
   - 재현: 도쿄·오사카 두 곳 저장 → '오사카' 칩 → 장소 상세에서 저장 해제 → 뒤로. 칩 줄 없이 "0곳"과 빈 화면만 남고 '전체'로 돌아갈 방법이 없다(화면을 나갔다 와야 함).
   - 고치기: 그릴 때 `const cityOn = cities.includes(city) ? city : ALL`처럼 맞춰 쓰기(category도 똑같이). 걸러서 0곳일 때 쓸 빈 문구도 둔다.

2. **저장한 곳 — 더미 사진 주소를 거르지 않음(회색 칸 다시 생김)** (작다) — `screens/search/FavoritesScreen.container.tsx:180`, `FavoritesScreen.view.tsx:155` → 고침(7565887)
   - 왜: 39회차에 `utils/photoUrl`을 만들어 `dummy.image`·http·빈 문자열은 사진 없음으로 보기로 했다(4f2c6f9·d51272b). 그런데 새로 쓴 카드는 `uri: f.thumbnail_url || null`, 지도 카드는 `selected.thumbnail_url`을 그대로 쓴다. 장소 상세에서 저장하면 thumbnail_url에 서버 더미 주소가 그대로 들어온다.
   - 재현: 더미 사진이 있는 장소를 저장 → 저장한 곳. 에뮬레이터·느린 망에서는 onError가 늦게 와서 2열 카드가 회색 칸으로 남는다. 지도 보기에서 핀을 눌러도 같다.
   - 고치기: `uri: photoUrl(f.thumbnail_url)`로 바꾸고, 지도 카드도 `photoUrl(selected.thumbnail_url)`로 판단한다.

3. **프로필 편집 — 아래 여백 24라 '로그인 계정' 줄이 저장 버튼 밑에 깔림** (작다) — `screens/settings/ProfileEditScreen.view.tsx:107` → 고침(9176b86)
   - 왜: kit `BottomCTA`는 `position: absolute`(kit `cta` 스타일)라서 스크롤 내용 아래를 버튼 높이만큼 비워야 한다. 예전 140을 24로 줄였다. 46회차에 안내 문구를 빼서 키 큰 폰에서는 안 보이지만, 낮은 화면이나 키보드가 열려 화면이 줄면 마지막 줄이 버튼 밑에 깔리고 스크롤해도 올라오지 않는다(46회차 CI에서 본 잘림과 같은 원인).
   - 고치기: `paddingBottom: CTA_HEIGHT + insets.bottom + spacing.lg`(PostCreate·장소 상세와 같은 식). 같은 파일 46줄 `color="#FFFFFF"` 두 곳도 `colors.textInverse`로(전부터 있던 하드코딩).

4. **코인락커·충전 — 내 위치 기준이 아닌 거리에도 "도보 N분"을 붙임** (작다) — `screens/search/FacilityScreen.view.tsx:200` (184도 같은 함수) → 고침(9176b86)
   - 왜: `ranked`는 내 위치가 지도 가운데 5km 안일 때만 내 위치로 거리를 다시 잰다. 아니면(위치 권한 없음, 한국에서 준비 중, '다른 도시' 칩) 서버 `distance_m` = **지도 가운데 기준**이다. 새 줄 문구는 언제나 `도보 ${walkMin(distance_m)}분`이라서, 지도 가운데에서 잰 거리를 내가 걸어갈 시간처럼 보여 준다. 17회차에 '400km' 표시를 고친 의도와도 어긋난다.
   - 재현: 위치 권한 끔(또는 한국에서) → 둘러보기 → 코인락커·충전 → 오사카 칩. 줄마다 "도보 7분 · 560m"처럼 나오는데, 이건 오사카역(지도 가운데)에서 잰 거리다.
   - 고치기: `me && near`일 때만 "도보 N분"을 붙이고, 아니면 거리만(또는 "중심에서 560m") 보여 준다.

5. **둘러보기 목록 — 제목이 들어온 이름(categoryLabel)을 무시함** (작다) — `screens/search/CategoryScreen.container.tsx:67` → 고침(f6147c2)
   - 왜: 주석은 "들어온 타일 이름 그대로"인데, 코드는 `CATS`에서 `categoryKey`로 찾는다. 허브의 도시 사진(`onCity`, SearchHubScreen.container.tsx:72)은 `categoryKey: "attraction", categoryLabel: "도쿄"`로 들어오므로 제목이 '관광'이 된다. 검색 결과(`categoryKey: ""`)는 '둘러보기'가 된다. `categoryLabel` 파라미터는 이 파일 어디에서도 읽지 않는다.
   - 재현: 둘러보기 → 맨 위 도시 사진 누르기 → 제목 '관광'(눌렀던 건 '도쿄').
   - 고치기: `const title = route.params.categoryLabel || CATS.find(...)?.label || "둘러보기"`.

6. **고객센터 FAQ 문구가 바뀐 화면과 다름** (작다) — `screens/settings/SupportScreen.tsx:24` → 고침(f6147c2)
   - 왜: "글 상세 화면 오른쪽 위 '수정'·'삭제'"라고 안내하지만, 0a109ba(와이어프레임 ⑪)에서 글자 버튼이 ⋯ 하나(`IconBtn ellipsis-horizontal`, TaviTalkPostDetailView)로 바뀌었다. 안내대로 찾으면 그런 버튼이 없다.
   - 고치기: "내 글 상세 화면 오른쪽 위 ⋯ 를 눌러 고치거나 지울 수 있어요."로 바꾼다.

확인했지만 문제 없던 것: 날씨·환율·여행 기록·번역·내 정보 container 분리(훅 순서·early return 없음, 번역 Authorization 있음), useScheduleCategories(실패는 캐시 안 함, key 안정), SelectedPin mapReady 키, 글 상세 ⋯ 메뉴(Android 버튼 3개 이내), 탭 숨김 HIDE_TABBAR.

## 내 정보 → 내 글이 니루톡 탭으로 넘어감 (2026-12-18 오토파일럿 45회차, CI 50205734968 ci_d20)

- 위치 → `screens/settings/SettingsScreen.container.tsx` onMyPosts가 `navigate("타비톡", { screen: "MyPostsScreen" })` — 내 정보에서 눌렀는데 탭 바 강조가 니루톡으로 바뀌고, 뒤로 가면 니루톡 목록이 나옴. 시안 D(master)처럼 니루톡 탭을 숨기면 탭 강조도 없는 곳으로 감.
- 제안 → SettingsStack에도 MyPostsScreen·PostDetailScreen을 등록해 내 정보 탭 안에서 열기(다른 탭으로 건너뛰지 않음). 내 글 → 글 상세 → 뒤로가 내 정보로 돌아옴.
- 영향 → 작다(내비게이터 2줄 + 타입). 정보 구조(#50)와 겹쳐 결재 후 작업.

## 서버 타비톡·프로필·장소·번역·푸시 2차(서브에이전트, 2026-12-04 오토파일럿 26회차)

확인 8건 중 3건은 서버 autopilot/community-fixes-26(#226, 결재 대기): **자유 글에 남의 trip_id를 넣어 그 여행 도시·날짜 공개** · 글 사진 업로드 경로·확장자를 사용자가 정함 · 글 많은 사진 번역 413.
남은 제안:
1. 번역 `/translate/speech-to-text`·`/stt`·`/image`가 무인증·횟수 제한 없음 → 구글 Vision·STT 비용 → #144(translate-login, 승인·고르기 #155 뒤)에 같이. 앱이 안 쓰는 `/speech-to-text`는 삭제. 영향: 중간.
2. (고침 → community-fixes-26 5bf151f) `routes/community.js` PATCH posts — 마감 이벤트 글도 category를 빼고 보내면 본문·사진을 고칠 수 있음(검사가 body의 category만 봄) → 기존 category도 읽어 검사. 영향: 작다(직접 만든 요청만).
3. (고침 → community-fixes-26) `POST /community/posts/:id/view` 무인증·중복 무제한 → 1000번이면 좋아요 33개와 같은 인기 점수 → IP·사용자별 짧은 시간 중복 막기 또는 조회수 점수 상한. 영향: 작다.
4. (고침 → community-fixes-26 76446bd, unique 제약은 아직) `routes/places.js` 리뷰 신고 중복 확인 없음(글 신고엔 있음), reviewId가 그 장소 리뷰인지 확인 안 함 → (review_id, reporter_id) 확인 + unique. 영향: 작다.
5. (고침 → community-fixes-26) 없는 글 신고(`.single()` 오류 무시 → FK 500), 댓글이 글 존재·임시저장 확인 안 함(남의 임시저장 글에 댓글, 없는 글 500) → maybeSingle + 404. 영향: 작다.
6. `GET /posts/:id/likes-count?user_id=` 무인증으로 남의 좋아요 여부 조회, `places` `region=constructor`면 500(Object.hasOwn). 영향: 아주 작다.

## 서버 핵심 라우트 2차(여행·일정·리뷰·즐겨찾기·프로필·인증, 서브에이전트, 2026-12-04 오토파일럿 26회차)

남의 여행·일정을 고치는 길은 막혀 있음(trips·schedules 모두 소유 확인, refresh 토큰 회전, 리뷰 수정·삭제 7일 서버 강제). 확인 7건 중 3건은 서버 autopilot/server-auth-fixes-26(#224, 결재 대기):
**이메일을 남의 주소로 바꿔 그 사람의 첫 구글 로그인을 내 계정에 붙이기**(PATCH /users email 안 받음) · 별점 1~5 검사 · 방문한 장소 이름 한국어.
남은 제안:
1. **회원 탈퇴가 서버에서 안 됨** — 앱 `contexts/AuthContext.tsx:150-176`이 `DELETE /users/:id`를 부르는데 서버에 그 길이 없어 404 → 앱은 에러를 삼키고 로그아웃만. 같은 소셜로 다시 들어오면 계정이 그대로. 스토어 계정 삭제 정책에도 걸림 → 고르기 #202(글·댓글·리뷰 처리)가 정해지면 서버 라우트 + 앱 실패 표시. 영향: 크다.
2. 토큰 없는 리뷰 작성은 옛 앱 호환으로 본문 user_id를 믿음(`routes/places.js` POST reviews, 2026-12-02 결정) — 다음 앱 빌드 뒤 requireAuth로. 영향: 중간.
3. (고침 → server-auth-fixes-26 ecb5dcd) `routes/favorites.js:13-24` 목록이 1000개에서 잘림(bulk 500개라 애니 작품 몇 개면 넘음) → range 반복. 영향: 작다.
4. (고침 → server-auth-fixes-26 cbb20fc) `routes/places.js` review_count를 읽고-더하고-쓰기 → 동시 작성 때 1 빠짐 → SQL `review_count + 1`(rpc). 영향: 작다.
5. 앱 `services/notifications.ts:41` 푸시 토큰 경로 `/users/:id/push-token` vs 서버 `/push/token`(서버 주석 #47, 알려진 건).

## 리뷰 문서에 없던 화면 9개(서브에이전트, 2026-12-04 오토파일럿 25회차)

대상: PastTrip·ReviewWrite·MyPosts·TimeSheet·TimeWheelPicker·AddTripSteps·Login·TaviTalkPostDetailView·BoardScreen. 확인된 5건 중 4건은 autopilot/talk-detail-bugs-25(#218, 결재 대기):
글 못 받으면 빈 화면·여행후기 '수정'이 새 후기 쓰기(409)·댓글 0 깜빡임·게시판에 돌아와도 옛 목록. 문제 없던 파일: PastTrip, ReviewWrite(+useReviewWrite), MyPosts container/view, TimeSheet, TimeWheelPicker, AddTripSteps, Login, Board view.

1. (고침 → autopilot/my-posts-paging-25, #219) `screens/community/hooks/useMyPosts.ts` → limit 없이 `/community/posts?user_id=` — 서버 기본 50개라 글이 51개 넘으면 오래된 글이 '내가 쓴 글'에 안 보임(무한 스크롤 없음) → `limit=20&offset` + FlatList onEndReached. 영향: 작다(글 많이 쓴 사람만).
2. `screens/schedules/TripEditScreen.view.search.tsx:28` → `hhmm`이 "00:00"을 '시간 없음'으로 취급하는데 TimeWheelPicker는 0시를 고를 수 있음 → 자정 일정이 '시간 없음'으로 보이고 다시 열면 10:00. 휠에서 0시를 빼거나 옛 기본값 00:00을 서버에서 null로 바꾸기 — 기획 판단 필요. 영향: 작다.

## 리뷰 문서에 없던 훅·유틸·내비게이터(서브에이전트, 2026-12-04 오토파일럿 25회차)

확인 5건 중 3건은 autopilot/home-search-bugs-25(#220, 결재 대기): 홈에서 만든 여행이 홈으로 튕김·편의시설 종류 실패 때 다시 시도 없음·날씨 옛 도시 기온.
문제 없던 파일: useEventBoards, postSelectors, homeShared, seasonalCities, mapYoutuberCategory, calendarLocale, Schedule·Search·Settings 스택(파라미터 일치), 서버 utils/hotPosts.js.

1. `navigation/CommunityStackNavigator.tsx:62` + `screens/community/HotPostsScreen.tsx` → 등록만 되고 여는 곳 0건. 화면은 서버 `/community/posts/hot`을 안 쓰고 이미 받은 '전체' 글로만 순위(좋아요×2+댓글, 기간 없음, 반응 0 포함 — 서버는 ×3+×2·최근 N일·반응 0 제외), 목록을 받기 전에 들어오면 빈 화면 → 서버 API를 쓰고 진입점을 만들거나 라우트·화면 삭제. 기획 판단(인기글 진입점) 필요. 영향: 작다(지금은 안 보임).
2. (고침 → 서버 autopilot/facility-keep-name-ko, #222) 서버 `utils/facilityImport.js:83-84, 132-150` → 시설 CSV를 다시 넣으면 `name_ko`를 CSV 값으로 덮음 — 관리자 '장소 이름 고치기'(routes/admin.js)로 고친 이름이 되돌아감 → 기존 name_ko를 읽어 다르면 유지(또는 고친 표시). 영향: 작다(재반영할 때만).
3. (고침 → autopilot/linking-catch-26, #223 — 같은 꼴 5곳 더: 문의 메일·전화, 애니 출처 2, 시설 출처) `screens/search/utils/placeActions.ts:11` → `Linking.openURL`에 catch 없음(브라우저 없는 기기에서 처리 안 된 거절) → `.catch(() => {})`. 영향: 아주 작다.

## 타비톡 master 2차 점검(서브에이전트, 2026-12-03 오토파일럿 24회차)

1·2·5·6·8 ✅(`autopilot/talk-bugs-24`, #217): 좋아요 상태 받기 전 하트(usePostDetail) · 더 보기 두 번에 20개 건너뜀(CommunityContext.loadMorePosts) · 지운 글 뒤 offset · 등록 연타(usePostCreate) · 사진 일부 실패 시 성공분 버림.
남은 제안(화면 흐름이 걸려 결재 전 코드 안 바꿈):
3. **수정하고 돌아온 목록이 옛 제목** — `markAllStale` 표시는 `fetchPostsIfNeeded`에서만 지워지는데 category가 바뀔 때만 불림(CommunityScreen.container:26, BoardScreen.container:24). 여행후기 작성(TripReviewComposeScreen:118)은 markAllStale도 안 부름. 제안: 두 컨테이너에 useFocusEffect로 `fetchPostsIfNeeded(category)`, 후기 성공 때 markAllStale. 영향: 중간. 정보 구조 시안(ia-base)이 같은 파일을 고쳐서 시안 고른 뒤.
4. **여행후기 글의 '수정'이 새 후기 작성 화면** — TaviTalkPostDetailContainer:63-69가 review면 TripReviewCompose로 보내는데 editPost를 무시 → 여행 다시 고르고 게시하면 409. 제안: 후기 글은 수정 숨기기, 수정 모드 드롭다운에서 review 빼기. 영향: 중간(기획 — 후기 수정을 허용할지).
7. **좋아요·댓글 수가 목록에 반영 안 됨** — 제안: Context `patchPost(id, {likesCount, commentsCount})`. 영향: 작다.

## 서버 오늘 합친 6브랜치 점검(서브에이전트, 2026-12-03 오토파일럿 24회차)

push-tokens·post-search·admin-queries·anime-titles-cache·badge-kst·weather-rain-prob. 인증 누락·필터 주입 없음, post-search·weather-rain-prob 문제 없음.
1. ✅(`autopilot/server-small-fixes-24`, #216) 푸시 보내기 묶음 하나가 연결 오류면 전체 500 → 다시 누르면 중복 발송, 시간 제한 없음(utils/expoPush.js).
2. ✅(#216) 보낼 토큰 `.limit(5000)` 정렬 없음 → 1000행 상한에서 말없이 잘림(routes/push.js).
3. **알고 둠**: `/push/token` upsert onConflict token — 남의 Expo 토큰 문자열을 알면 그 폰을 자기 계정으로 가져감. 같은 폰 계정 바꾸기용 설계, 토큰을 알기 어려워 위험 낮음.
4. 사진 내리기 재시도 409 — 이미 #193(image-sources-fixes)에서 고침.
5. ✅(#216) 애니 성지 개수 정렬 없이 쪽 나누기(routes/animePilgrimage.js) → `.order("id")`.
6. ✅(#216) 관리자 `safeTerm`이 `"` `\` `:`를 안 막아 500(routes/admin.js) → 커뮤니티 검색과 같은 글자.
7. 뱃지 trips 조회 limit 없음(utils/badges.js:12) — 1000행 넘으면 잘림. 사용자 7명이라 지금은 둠. 영향: 작다.
- 앱 master WeatherDetailScreen은 아직 `precipitation_probability_max`를 안 부름(앱 쪽 미병합), 앱 master 푸시 토큰은 옛 경로(→ push-token-app 결재 대기).

## 서버·앱 API 대조(서브에이전트, 2026-12-03 오토파일럿 23회차)

**404·실패**: 푸시 토큰 옛 경로(→ #170), 탈퇴 DELETE /users 없음(→ 고르기 #202), 관리자 장소 사진 업로드 401(→ 서버 admin-upload-url #209).
**고친 것**: '내가 쓴 글' 50개 잘림(my-posts-all #208), 조회수 안 올림(post-views #210), 안 쓰는 /flights·amadeus(remove-flights #207). 관리자 배너·광고 탭이 앱에 안 나옴 → 고르기 #206.
**아무도 안 부르는 서버 경로(지울지 나중에)**: POST /auth/kakao/token·google/token(#203이 막음), GET /users/:id, PATCH /trips/:id(도시만), GET /schedules?trip_day_id=,
/community posts/draft 3개·PATCH comments/:id·GET posts/hot(#172가 씀)·?q= 검색(#161이 씀), POST /translate/speech-to-text(앱은 /stt), DELETE /push/token(#170이 씀).
**이번 회차 새 브랜치 2차 리뷰(서브에이전트 2개)**: trip-write-401 — 시작 때 백그라운드 갱신과 겹치면 refreshAccessToken이 null(옛 세션 응답 무시)이라 '만료'가 뜸 → 저장된 새 토큰으로 재시도, 여행 만들기도 withAuth로(9b46947·429a2da).
my-posts-all 쪽 경계 중복 제거(b12e8ab), admin-upload-url 올린 사진 줄이기(8a894cf), error-400에 조회수 경로 400(8494aa2). 나머지 OK.
남은 메모: POST /posts/:id/view는 로그인·속도 제한이 없어 조회수를 부풀릴 수 있음(전부터) — 인기글이 조회수를 쓰면 막을지 정하기. 토큰 갱신을 AuthContext에서 한 번만 돌게(진행 중 Promise 공유)는 bugfix-20(#174)과 같은 파일이라 그 뒤에.
**알고 둔 것**: 리뷰 작성 토큰 없으면 본문 user_id를 믿음(places.js — 설치된 옛 앱 호환, 다음 빌드 뒤 막기).
**제안(결재 전, 코드 안 바꿈) — 401 재시도를 한 곳에서**: 토큰 만료(401) 때 갱신 후 다시 보내는 곳은 TripContext뿐(여행 만들기 + #212 쓰기 5개).
즐겨찾기·타비톡 글쓰기·댓글·좋아요·신고·리뷰·프로필 사진·번역(13파일)은 401이면 그냥 실패 → 며칠 안 켠 앱을 열자마자 쓰면 실패만.
AuthContext에 `authFetch(path, init)`(지금 토큰으로 보내고 401이면 refreshAccessToken 후 한 번 더)를 두고 하나씩 옮기기(FN-092 공통 API 클라이언트의 첫 단계).
정보 구조 시안(ia-base)이 같은 화면을 많이 고쳐서, 시안을 고른 뒤 하는 게 충돌이 적음. 영향: 중간.
**안 쓰는 import·변수 31개(tsc --noUnusedLocals, master 18029d8)**: index.tsx(float) · CommunityContext.tsx(getState) · ToastContext.tsx(Platform, View) · CommunityScreen.view.tsx(getCategoryLabel) · HotPostsScreen.tsx(ActivityIndicator) · TripReviewComposeScreen.tsx(useEffect) · TaviTalkPostDetailContainer.tsx(Alert) · ExchangeRateDetailScreen.tsx(spacing) · HomeScreen.view.tsx(CategoryBar, MoreRow, PlaceAsset) · WeatherDetailScreen.tsx(spacing) · ImageTranslationScreen.tsx(spacing, titleLine1) · TextTranslationScreen.tsx(spacing, titleLine1) · VoiceTranslationScreen.tsx(spacing) · SchedulingScreen.container.tsx(user) · AddTripModal.tsx(Ionicons, TouchableOpacity) · ScheduleMap.tsx(Marker, PROVIDER_GOOGLE, Text, View, styles) · ScheduleViews.tsx(getScheduleSubtitle) · ConbiniScreen.tsx(TouchableOpacity) · DetailScreen.view.tsx(social) · PolicyScreen.tsx(radius, typography).
지우기는 정보 구조 시안을 고른 뒤 한 번에(ia-base가 같은 파일 다수를 고침) → 그다음 typecheck CI(#213)에 --noUnusedLocals를 켜서 다시 안 생기게. 영향: 작다.
관리자 사이트 XSS 점검(23회차): 사용자 글·장소 이름·사진 주소를 innerHTML에 넣는 55곳 모두 escapeHtml — 문제 없음.

## 결재 대기 브랜치 미리 합쳐 보기(2026-12-03 오토파일럿 23회차, 합치는 날 참고)

**앱**(origin/master 3bb44a0 위에 차례로, ia-* 제외 35개): 30개 충돌 없음 — 합친 상태 tsc 0·jest 40 통과.
충돌 5개(앞 브랜치와): ds-text-one(HotPostsScreen — hot-posts-api와), bugfix-20(AuthContext — push-token-app과, 21회차에 알던 것),
icon-outline(TripEditScreen.view·FavoritesScreen), empty-state-one(usePlacesInBounds·design-tokens-baseline), press-native(kit/index — 앞의 a11y·토큰 계열과). 승인되는 순서대로 손으로 풀기.
**서버**(origin/main c770067 위에 차례로 12개): 10개 충돌 없음 — 합친 상태 테스트 46개 통과.
충돌: user-choice(routes/autopilot.js — dashboard-fixes-21과), translate-login(routes/translation.js — main과, #155 고르기와 같은 문제).

## 22회차 결재 대기 앱 브랜치 재검토(서브에이전트, 2026-12-03 오토파일럿 23회차)

OK: talk-saved(목록은 공개 글·인증 없이 받아 계정 섞임 없음), cached-query-seq, tripedit-region, press-native(네이티브는 scale만), sheet-resize, kit-color-tokens(값 같음).
고침: ① pick-saved — 저장본을 보이는 동안 loading=false·hasMore=true라 잠든 서버 사이 끝까지 스크롤하면 loadMore가 첫 응답을 버려 옛 목록이 남음 → 저장본 표시 중 hasMore=false(52d5179).
② talk-saved — 지운 글이 기기 저장본에 남아 다음 시작 때 잠깐 다시 보임 → removePost가 저장본에서도 뺌(1e30cd6).
CI: 사진 올리기 단계가 curl 연결 오류(35) 한 번에 실행 전체를 실패로 만듦(talk-saved 47188350911) → autopilot/ci-upload-retry(#204).
서버 결재 대기 4개(서브에이전트): kakao-token-appid(#203 — app_id 문자열 비교, KAKAO_APP_ID 없으면 404로 닫힘, 앱은 이 경로 안 씀)·error-400(#196)·remove-dead-upload(#197 — storages.js는 원래 등록 안 됨)·image-sources-fixes(#193) 모두 OK.
사소: 카카오 장애도 401 'invalid token'(routes/auth.js:281), 등록 실패 뒤 출처 행 지우기 실패는 무시(imageSources.js:44) — 고칠 만큼 아님.
ci-offline(#195) 실패는 #168 이전 흐름(홈 '날씨' 못 찾음 → back으로 앱 꺼짐) 탓 → #168을 합친 시험 브랜치 autopilot/ci-offline-test로 오프라인 사진만 따로 받음.

## 리뷰 문서에 없던 마지막 5파일 (2026-12-04 오토파일럿 27회차)

- useWeather(홈 날씨): 도시가 바뀌어도 이전 도시 기온·날씨가 남음 → 고침 autopilot/weather-city-reset-27(#227). 영향 작다(시작 직후·실패 때).
- useFacilities: 지역을 옮겨 새로 받는 동안 이전 실패 표시가 남음(성공하면 지워짐), kind가 null이 되면 loading이 true로 남음 — 지금 화면은 kind가 늘 있어서 안 드러남. 제안: 요청 시작 때 setError(false)·early return 때 setLoading(false). 영향 작다.
- useMyPosts: 로그아웃 상태면 빈 목록(“쓴 글 없음”)으로 보임 — 로그인 안내가 맞음. user_id를 encodeURIComponent 안 함(uuid라 무해). 영향 작다.
- MyPostsScreen.container·LanguageBar: 문제 없음.

## 표시 없는 항목 master 대조(서브에이전트, 2026-12-03 오토파일럿 22회차)

아래 절들의 ✅ 없는 항목을 origin/master(0ee2289)와 맞춰 봄. **이미 고쳐진 것(다시 보지 말 것)**:
홈 1·4 · 검색 1·2·4·6 · 도메인 1·2 · 일정·타비톡 1~6(3·5·6은 본문에 '남음'이지만 고쳐짐) · 공통 Context 2·4·5·6 · 공통 컴포넌트 2·3·5(navigationRef 파일 삭제) ·
접근성 11·12 · 설정 3·4·5·7·8·9·10·11(화면 삭제) · 인증 1~5·8·9.
**반쯤**: 홈 2(안 쓰는 import `MoreRow`·`PlaceAsset`·`CategoryBar` HomeScreen.view:5-6), 검색 3(ReviewCard·SearchHub·CategoryScreen 이름표 따로)·5(Facility 인라인 renderItem)·7(안 쓰는 스타일 3화면),
일정·타비톡 7, 공통 Context 3(안 쓰는 transit 분기)·7(AuthContext value 메모 없음)·9(App.tsx 빈 `<>`), 공통 컴포넌트 10(남은 안 쓰는 부품 — #178), 접근성 10, 설정 1(`POST /profiles/upload-url` 인증 없음)·12, 인증 6·7.
**남음**: 홈 3·5, 검색 8(#FFFFFF·rgba 3화면), 일정·타비톡 8, 공통 Context 1(탈퇴 — 서버 DELETE /users 없음)·8(useCachedQuery 요청 번호), 공통 컴포넌트 1·14·설정 6(푸시 옛 경로 → #170)·4·7·8·9(→ #191·#192·#194)·6, 접근성 9(폰트 6MB)·13(인기글 → #172), TripEdit 1·5·6·7.

## 서버 이미지 출처·읽기 전용 라우트 + 공통 부품 (2026-12-03 오토파일럿 22회차)

서브에이전트가 서버 imageSources·banners·slides·tips·storages·notices를 읽음. banners·slides·notices·tips는 문제 없음(읽기 전용, 필요한 칸만 내보냄, 잘못된 id 400).
1. ✅(`autopilot/image-sources-fixes`, #193) **사진 내리기가 중간에 실패하면 다시 못 함** — 상태를 먼저 removed로 바꿔 재시도가 409. 버킷 삭제 `{error}` 무시. 등록 실패 때 출처 행만 남아 재등록 409. stored_path 무검사(아무 버킷 파일 삭제 가능).
2. **입력 오류가 500으로 나감** — `middlewares/errorHandler.js:6`이 22P02만 400. 없는 FK(23503)·날짜 형식(22007)·숫자 범위(22003)·필수 칸(23502)도 400으로. 영향: 작다(관리자가 무엇이 틀렸는지 모름).
3. **`routes/storages.js`는 연결 안 된 죽은 코드** — server.js에 없음. 누가 연결하면 인증 없음·크기 제한 없음·원래 파일 이름으로 저장(`../`)이 한꺼번에 열림. 제안: 파일 삭제. 영향: 지금은 없음.
4. **`server.js:48` `/uploads` 정적 공개가 필요 없음** — 번역 임시 업로드(사용자 사진·음성)가 처리되는 동안 `/uploads/<hex>`로 열려 있음(이름이 무작위라 위험은 낮음). 쓰는 곳 없음 → 줄 삭제.
5. **푸시 알림을 눌러도 아무 화면으로 안 감** — `App.tsx:39-40` 응답 리스너가 비어 있음("navigate … if needed"). 푸시 기능(#147)이 들어오면 알림 data의 화면 이름으로 이동해야 하는데, 지금 App.tsx의 지역 navigationRef로 `isReady()` 확인 후 이동하면 됨. 무엇을 보낼지(고르기 #185)가 정해진 뒤에.
6. **오프라인 안내 없음** — NetInfo·expo-network 없음. 비행기 모드면 요청이 바로 실패해 화면마다 '불러오지 못했어요'가 따로 뜸. CI 오프라인 바퀴(#195) 사진을 보고, 위에 띠 하나("인터넷 연결이 없어요")를 둘지 정함(새 패키지라 빌드 필요 — 디자인·결재 항목).
- 공통 컴포넌트 7번(누름 반응 JS) → `autopilot/press-native` #191, 8번(시트 높이) → `autopilot/sheet-resize` #192, 9번 중 흰색·그림자 → `autopilot/kit-color-tokens` #194(rgba 반투명 4곳은 다크 모드 시안 뒤).
- 시안 A·B CI(ia-a 47123881839 재실행도 실패): 설정 줄 이름이 달라 back이 앱을 닫음 → CI 흐름 #168(ci-flow-fixes)이 합쳐져야 시안 A·B 사진이 끝까지 찍힘.

## 결재 대기 브랜치 재검토(서브에이전트, 2026-12-03 오토파일럿 21회차)

bugfix-20·trip-401-retry·map-cat-switch 문제 없음. 고친 것: favorites-load-race(받는 사이 또 누르면 영영 안 받던 '3초 뒤 한 번' → 누른 것을 받은 목록에 다시 적용, fd487e2),
push-token-app(기본값 켬인 사람 미등록·시작 때 로그아웃이 서버 토큰을 못 지움·기기 기록 먼저 삭제·끔→켬 경쟁 → 68c91d6), bugfix-20(로그아웃 뒤 옛 갱신 결과 공유 → 6cda2b2).
주의: bugfix-20과 push-token-app이 둘 다 AuthContext.tsx 줄끝(CRLF→LF)을 바꿔 서로 충돌 — 하나 합친 뒤 다른 쪽을 맞춘다.

## 오토파일럿 대시보드(서버 autopilot.html·routes/autopilot.js) 버그 찾기 (2026-12-03 오토파일럿 21회차)

서브에이전트 점검 8건 → 전부 서버 브랜치 autopilot/dashboard-fixes-21(#184, 결재 대기)로 고침: 메시지 오래된 200개만 내려줌, esc가 따옴표를 안 바꿔
선택지 값 잘림·`javascript:` 링크, 선택 두 번 누르기·처리 뒤 변경·선택지 밖 값, 늦은 load 응답이 승인 뒤 화면을 덮음, 실행 카드 실패 시 영구 멈춤,
runs에 head_branch·html_url 없음, 에이전트가 needs_approval=false로 결재 칸에서 뺄 수 있음, 반려 이유 전송 실패 시 유실. 전후는 Playwright(가짜 응답)로 확인.

## 오늘 합친 코드(0e85ccb 이후) 버그 찾기 (2026-12-03 오토파일럿 20회차)

서브에이전트 점검 8건. 고친 것: 토큰 갱신 겹침·사진 번역 늦은 응답·음성 정지 두 번·알림 설정 깨진 저장값(autopilot/bugfix-20),
카테고리 지도 종류 바꿀 때 이전 핀(map-cat-switch), 인기글이 서버 순위 안 씀(hot-posts-api), 푸시 토큰 경로(push-token-app),
그리고 아래 4건도 같은 회차에 브랜치로(전부 결재 대기):
- [중간] `contexts/TripContext.tsx` 401 재조회: 갱신 응답이 /trips 401보다 먼저 오면 다시 안 받음 → 옛 일정·"로딩 실패" 남음 → trip-401-retry(요청에 쓴 토큰과 지금 토큰이 다르면 바로 재요청).
- [중간~낮음] `contexts/FavoritesContext.tsx` 첫 받기 중 누른 하트가 늦게 온 GET에 덮여 꺼짐 → favorites-load-race(받는 사이 바뀌었으면 덮지 않고 3초 뒤 다시).
- [낮음] 글 수정 뒤 보던 게시판에 옛 제목, removePost가 offset 안 줄여 '더 보기'에서 글 1개 빠짐 → community-stale.
- 홈 '타비톡 미리보기'(마운트 때 한 번만 받음)도 community-stale에 포커스마다 확인으로 넣음.

서버 오늘 배포분(30커밋) 점검 — 높음 0. 고친 것: 이미지 번역 긴 글 413·좋아요 연타 500·여행경보 장애 8초·마이그레이션 번호 겹침·조회수 조작(IP·글당 10분 1회)(서버 autopilot/server-bugfix-20), #144 브랜치의 사진 번역 내부 호출(로그인 필수면 401 — translate-login 91611c0). 남은 제안:
- (고침, server-bugfix-20 f3aba9c) `post-images` 업로드 경로를 앱이 정하던 것 → 서버가 `u{userId}/{시각}_{랜덤}.jpg`(앱은 응답 path만 써서 그대로 동작).
- [낮음] `POST /push/token` upsert가 이미 다른 사람에게 묶인 토큰의 주인을 바꿈(토큰을 알아야 함). 다른 user_id면 last_seen_at만.
- 참고(오늘 생긴 것 아님): `/translate` 인증·요청 제한 없음은 #144(고르기 #155) 대기.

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

## 공통 컴포넌트·서비스·내비게이션 (2026-12-02)

1. **푸시 토큰을 앱 켤 때마다 등록하는데, 서버에 받는 곳이 없어요** — `App.tsx:31-35`, `services/notifications.ts:31-51`
   - 문제: 서버엔 `POST /users/:id/push-token`이 없음(`TripJapan_Server` 전체에 push-token 없음) → 매번 404인데 `res.ok`를 안 봐서 조용히 실패. 그런데도 로그인 상태로 앱을 켤 때마다 알림 권한 창 요청 + Expo 토큰 요청을 함.
   - 같이: 알림 설정에서 "앱 푸시 알림"을 꺼도(`NotificationSettingsScreen`) App.tsx는 설정을 안 보고 등록함. 첫 로그인 직후 아무 설명 없이 알림 권한 창이 뜨는데, 권한 안내 화면(`PermissionNoticeScreen.container.tsx`)엔 알림이 없고 "기능을 처음 쓸 때 물어봐요"라고 적혀 있음.
   - 제안: 서버 라우트(인증 확인 포함)가 생기기 전까진 App.tsx 자동 등록을 빼고 알림 설정 스위치에서만 등록. 생기면 `res.ok` 확인, 같은 토큰이면 다시 안 보냄(AsyncStorage에 마지막 토큰), projectId는 `app.config.js` 값(`Constants.expoConfig.extra.eas.projectId`)으로. 안드로이드 13+는 권한 요청 전에 알림 채널(`setNotificationChannelAsync`)이 있어야 창이 뜨는 걸로 알고 있어 실기기 확인 필요.
   - 영향: 중간(필요 없는 권한 창·요청, 알림 끔 설정 무시).
2. **카카오·구글 로그인 창을 그냥 닫으면 버튼이 5분 동안 돌기만 해요** — `screens/auth/components/KakaoLogin.tsx:29-53`, `GoogleLogin.tsx` 같은 자리
   - 문제: 브라우저를 열고 폴링하는 동안 `loading`이라 kit Button이 눌리지 않음. 사용자가 브라우저에서 뒤로 가 앱에 돌아오면 취소 수단 없이 5분 타임아웃까지 스피너만 보임(앱을 꺼야 함). `/auth/session/init`이 콜드스타트 502(HTML)면 `res.json()` 오류 문구("JSON Parse error…")가 그대로 알림에 뜸.
   - 제안: 폴링 중에도 버튼은 다시 누를 수 있게(누르면 이전 폴링 취소 + 새 세션), 또는 AppState가 active로 돌아오면 "로그인을 마치지 않았어요" + 재시도. `res.ok` 확인 후 한국어 안내. 두 파일이 90줄 거의 같은 코드라 `useOAuthPolling(provider)` 훅 하나로.
   - 영향: 중간(첫 화면에서 막힘).
3. **사진 탭 격자가 가상화되지 않아 글이 늘수록 무거워져요** — `components/express/index.tsx:134-185` `ExploreGrid`(타비톡 `CommunityScreen.view.tsx:109`에서 FlatList 머리글로 씀)
   - 문제: 받은 사진 글 전부를 한 번에 그리고, 더 불러올 때마다 격자 전체(이미지 수십~수백 장)를 다시 만듦. 화면 밖 사진도 계속 메모리에 있음.
   - 제안: 6장 덩어리(block)를 FlatList `data`로 두고 덩어리 하나를 `renderItem`(memo)으로. 영향: 중간(사진 글이 쌓이면 스크롤·메모리).
4. **사진 크게 보기 닫기 버튼에 이름이 없어요** — `components/ui/ImageLightbox.tsx:43-49`
   - 문제: 아이콘만 있는 TouchableOpacity라 TalkBack이 "버튼"으로만 읽어 닫는 법을 알 수 없음.
   - 제안: `accessibilityRole="button" accessibilityLabel="닫기"`. 같이: kit `Press`가 `disabled`일 때 `accessibilityState`가 없고, `Chip`·`Segment`·mix `CategoryBar`도 선택 상태(`selected`)를 안 알림. 영향: 작다.
5. **`navigation/navigationRef.tsx`가 아무 데도 연결 안 돼요** — App.tsx(`:28`, `:50`)는 자기 `useRef`를 NavigationContainer에 붙이고, 공용 `navigationRef`·`navigate()`는 아무도 안 씀.
   - 문제: 나중에 알림 탭 이동 등에 `navigate()`를 쓰면 `isReady()`가 늘 false라 조용히 아무 일도 안 일어남.
   - 제안: App.tsx가 공용 `navigationRef`를 쓰게 하거나 파일을 지움(App.tsx의 지역 ref도 쓰는 곳 없음). 영향: 작다(잠재).
6. **탭 파라미터 타입이 비어 있어 `as any`로 넘김** — `navigation/MainTabNavigator.tsx:20-26`
   - 문제: 홈·일정·타비톡이 `undefined`로만 정의돼 중첩 이동(`HomeScreen.container.tsx:52·60`, `JapanMap.tsx:244`)이 `as any`로 타입 검사를 건너뜀. `ReviewWrite` 파라미터 타입도 스택 네 곳에 따로 있고 홈 쪽(`HomeStackNavigator.tsx:20`)만 `existingReview`가 빠짐.
   - 제안: `NavigatorScreenParams<ScheduleStackParamList>` 등으로, ReviewWrite 타입은 한 곳에 두고 가져다 씀. 영향: 작다.
7. **누름 반응이 JS 스레드에서 돌아요** — `components/kit/index.tsx:56-58` `Press`
   - 문제: 배경색 보간 때문에 `useNativeDriver: false` → 글자·카드 전부의 누름 축소가 JS에서 계산됨. 목록 불러오는 중(JS 바쁨)엔 눌러도 늦게 반응. 대부분은 `pressedBg`를 안 씀.
   - 제안: `pressedBg`가 없으면 native driver로(값 두 개로 분리). 영향: 작다.
8. **시트가 처음 잰 높이에 묶여요** — `components/mix/SnapSheet.tsx:36-39`, `:48-51`
   - 문제: 위치는 처음 `h`일 때 한 번만 맞춤. 부모 높이가 나중에 바뀌면(첫 onLayout 뒤 다시 잼, 키보드) 시트 높이(`h*high`)는 바뀌는데 이동량은 옛 값 → `level`을 안 주는 화면에선 끌기 전까지 시트가 어긋난 위치.
   - 제안: `h`가 바뀌면 `snapTo(at.current)`. 영향: 작다.
9. **하드코딩 색** — kit `Button`·`Chip`·`Tip`의 `"#FFFFFF"`(`kit/index.tsx:260·373·383` → `colors.textInverse`), `SnapSheet.tsx:99`·`express:220`의 `shadowColor: "#000"`(→ `colors.shadow`), `express:222` 잠긴 뱃지 베일, `ImageLightbox.tsx:62·70·80`·`ImageGrid.tsx:106`의 `rgba(...)`(→ scrim 토큰 하나). 탭바 `MainTabNavigator.tsx` 높이 62·글자 12·아이콘 24도 숫자(그리고 `tabBarLabel`을 직접 그려 `tabBarLabelStyle`은 안 쓰임). 영향: 작다.
10. **아무도 안 쓰는 파일·부품** — `components/layout/` 셋 다(`SafeAreaWrapper` 0줄, `Center`, `ScreenWrapper`), `components/ui/Card.tsx`·`ui/styles.ts`(0줄), `ui/ImageWithFallback.tsx`, `ui/IconSymbol(.ios).tsx`, `ui/TabBarBackground(.ios).tsx`(Expo 템플릿 잔재), kit `ListHeader`·`Section`·`IconBtn`·`Segment`, mix `StatusCover`·`PhotoCardSkeleton`·`MoreLink`·`Hairline`·`SectionTitle`, express `CoverGrid`·`badgeLabel` export(내부에서만), `Header`의 오른쪽 버튼 4개(`rightButtons`를 넘기는 화면 없음 → `ui/IconButton`도 같이 안 쓰임, 그리고 IconButton엔 접근성 이름 prop이 없음), `navigationRef.tsx`. 항공·호텔·투어 스택 파일은 사용자 결정으로 남김.
    - 주의: `styles/foundation.ts:41` 주석은 "구역 간격은 kit `Section`을 쓴다"인데 실제로 쓰는 화면이 없음 → 지우면 주석도 고칠 것. 영향: 작다.
- 문제 없음: `Spinner`·`Skeleton`·`FadeUp`·`IntroScreen`의 애니메이션은 언마운트 때 멈춤, `SettledMarker`(타이머 정리, 바뀔 때만 추적), 알림 응답 리스너 정리, `RootStackNavigator`의 권한 안내 → 로그인 분기, 탭바 숨김 대상 화면 이름(실제 라우트와 일치).

## 서버 라우트: 여행·일정·커뮤니티·장소 (2026-12-02)

`TripJapan_Server/routes/` 기준(auth·users·profiles·translation·autopilot·admin은 따로 봄). 줄 번호는 지금 main.

1. **장소 리뷰 작성에 인증이 없고 작성자를 body에서 받아요** — `routes/places.js:429-484` `POST /places/:id/reviews`
   - 문제: `requireAuth` 없음 + `user_id`를 body 그대로 씀 → 아무나 남의 user_id로 리뷰(닉네임·사진 붙어서 보임)를 쓸 수 있음. `user_id`를 빼면 null로 들어가 unique(place_id, user_id)에 안 걸려 같은 장소에 별점 무한 등록. `rating`도 범위 확인이 없어 `rating: 1000` 한 개로 평균 별점을 망가뜨림(DB에 check 없음).
   - 제안: `requireAuth` + `user_id = req.userId`, `rating`은 1~5 정수만. 앱 `useReviewWrite.ts:82`가 작성일 땐 Bearer를 안 보내니 같이 고침. 영향: 크다(보안·별점 조작).
2. **일정 수정으로 남의 여행에 일정을 끼워 넣을 수 있어요** — `routes/schedules.js:126` `PATCH /schedules/:id`, `:66` `POST /schedules`
   - 문제: 소유 확인은 "지금 이 일정"만 보고 `update(req.body)`로 body 전체를 씀 → 내 일정에 `{ trip_day_id: 남의 Day id }`를 보내면 그 일정이 남의 여행으로 옮겨감(id는 순번이라 추측 쉬움). POST도 `{ ...req.body }`라 `id` 등 임의 컬럼을 넣을 수 있음.
   - 제안: 허용 필드만 골라 씀(`time, activity, notes, place_name, latitude, longitude, place_id, sort_order`), `trip_day_id`를 바꾸려면 새 Day도 `isTripDayOwnedByUser` 확인. 영향: 크다(보안).
3. **여행 수정이 body를 그대로 써서 여행을 남에게 넘길 수 있어요** — `routes/trips.js:77-93` `PATCH /trips/:id`
   - 문제: `update(req.body)` → `{ user_id: 남의 id }`로 내 여행을 남의 목록·도시 뱃지(`cityBadges`)에 넣을 수 있음. 날짜를 바꿔도 `trip_days`를 다시 만들지 않아 일정과 어긋남. 앱은 이 라우트를 안 씀.
   - 제안: 라우트를 지우거나 `city`만 허용(날짜 변경은 trip_days 재생성과 함께). 영향: 중간(보안, 지금 앱 사용처 없음).
4. **여행 기간 상한이 없어 요청 하나로 서버가 멈춰요** — `routes/trips.js:33-61` `POST /trips`
   - 문제: `start ≤ end`만 확인 → `end_date: "9999-12-31"`이면 약 290만 개 trip_days를 메모리에서 만들어 한 번에 insert 시도 → Render 무료 인스턴스 메모리 초과·다운.
   - 제안: 일수 상한(예: 60일) 넘으면 400. 영향: 크다(누구나 로그인만 하면 서버 다운).
5. **예약 라우트 전체에 인증이 없어요** — `routes/bookings.js:7-118`(`/bookings` 연결됨)
   - 문제: `GET /bookings/user/:userId`·`GET/PATCH/DELETE /bookings/:id`를 아무나 호출 → 남의 예약 조회·수정·삭제. 지금은 표가 비어 있고 POST는 없는 컬럼(title·status 등)이라 항상 500.
   - 제안: 안 쓰면 `server.js`에서 연결을 빼고, 쓸 거면 `requireAuth` + `user_id = req.userId` 조건. 같은 이유로 `routes/images.js:7` `POST /users/images`(인증 없이 images 표에 아무 행이나)도 빼거나 인증. 영향: 중간(지금 데이터 없음).
6. **이벤트 글 마감 뒤 수정 막기가 우회돼요** — `routes/community.js:256-260` `PATCH /community/posts/:id`
   - 문제: 마감 확인을 body의 `category`로만 함 → category를 안 보내면 `eventPostError(undefined)`가 통과해 마감된 이벤트 글을 심사 중에 고칠 수 있음. category를 일반 게시판으로 바꿔 이벤트에서 빼는 것도 가능.
   - 제안: DB의 기존 글 category로 마감 확인, category 변경은 같은 종류(일반↔일반)만. 영향: 중간.
7. **임시저장 글이 id만 알면 누구에게나 보여요** — `routes/community.js:153-169` `GET /community/posts/:id`
   - 문제: 목록은 `is_draft=false`로 거르는데 상세는 안 거름 → id 순번으로 남의 임시저장 글을 읽을 수 있음. 없는 id는 `.single()` 오류로 404가 아닌 500.
   - 제안: `.eq("is_draft", false)` + `maybeSingle()` 후 없으면 404(본인 초안은 `/posts/draft/:userId`로 봄). 영향: 중간(개인정보).
8. **좋아요 두 번 누르면 두 개 들어가요** — `routes/community.js:477-499` `like-toggle`
   - 문제: 조회 후 insert(경주) + likes 표에 unique(post_id, user_id) 없음(마이그레이션에 없음) → 빠른 연타·재시도로 중복 행, 이후 토글은 `.single()`이 여러 행 오류(error를 안 봄)로 "없음" 판정돼 계속 늘기만 함. insert·delete 오류도 안 봐서 실패해도 `liked: true`.
   - 제안: unique(post_id, user_id) 추가 + `upsert(... ignoreDuplicates)`/delete 결과로 판정, 오류는 throw. 영향: 중간(좋아요 수 부풀림).
9. **장소 검색어에 쉼표·괄호가 있으면 500** — `routes/places.js:152-154`(`GET /places` keyword), `:198`(`/places/search` q)
   - 문제: 검색어를 PostgREST `or()` 문자열에 그대로 넣음 → "도쿄, 시부야"나 `(`가 들어가면 필터 문법 오류로 500(오류 메시지 그대로 응답). `%`·`_`도 와일드카드로 동작.
   - 제안: `,()"` 제거 또는 큰따옴표로 감싸기 + `%`·`_` 이스케이프. 영향: 중간(사용자 입력으로 바로 재현).
10. **`/places/nearest` 반경 상한이 없어요** — `routes/places.js:332-349`
    - 문제: `radius`를 그대로 써서 `radius=10000000`이면 13만 건 표를 limit 없이 조회(PostgREST 1000행 캡에 걸려 결과도 틀림). `/facilities`는 상한(30km)이 있음.
    - 제안: `Math.min(radius, 500)` 정도 + `.limit(500)`. 영향: 중간(부하).
11. **리뷰 수(`review_count`) 갱신이 읽고-쓰기라 동시에 쓰면 어긋나요** — `routes/places.js:470-481`, `:545-555`
    - 문제: 두 사람이 동시에 쓰면 +1이 한 번만 반영. 숨김 리뷰도 셈.
    - 제안: RPC로 `review_count = review_count + 1`(조회수 `increment_views`와 같은 방식) 또는 count로 다시 계산. 같이: 목록 평균 별점 `getAvgRatingMap`(`:18`)은 `is_hidden`을 안 걸러 신고로 숨긴 리뷰가 목록 별점엔 반영됨(상세는 거름). 영향: 작다.
12. **게시글 목록에 상한이 없고 여행후기 글마다 조회 2~3번** — `routes/community.js:121-125`, `:24-66` `attachTripReviewData`
    - 문제: `limit`이 없으면 전체, 있어도 상한 없음(`limit=100000`). 여행후기 글마다 trip_days·schedules·place_reviews를 따로 조회(N+1).
    - 제안: 기본 20·최대 50, trip_days·schedules를 trip_id 목록으로 한 번에 받아 묶기. 영향: 작다(지금 글 15개) → 글이 늘면 중간.
13. **오류 응답에 내부 메시지가 그대로 나가요** — `middlewares/errorHandler.js:4`, `routes/places.js:170`·`:466`
    - 문제: Supabase/Postgres 메시지(`invalid input syntax for type bigint: "abc"`, 컬럼·제약 이름)를 클라이언트에 줌. 숫자가 아닌 id(`/community/posts/abc`, `/anime-pilgrimage/titles/abc/spots` 등)가 전부 400이 아닌 500.
    - 제안: 응답은 "서버 오류"만, 상세는 로그로. Postgres `22P02`는 400으로. 영향: 작다.
14. **작은 것** — `community.js:79` `upload-url`에 filename 확인 없음(없으면 500, 경로를 마음대로 정함 → 서버가 `post-images/{userId}/{uuid}`로 만들어 줄 것), `community.js:503` `likes-count?user_id=`로 아무나 남이 누른 글 확인 가능(토큰의 userId로 판단 권장), `community.js:574` 조회수는 인증·중복 제한 없이 무한 증가, `animePilgrimage.js:22-36` 작품 목록 요청마다 성지 2,480행을 3번에 나눠 받음(모듈 캐시 몇 분이면 충분), `places.js:109` `limit=-5`면 range가 뒤집혀 500. 영향: 작다.
- 문제 없음: 여행 목록·상세·삭제·visited-places(소유 확인), 일정 조회·생성·삭제·reorder의 Day 소유 확인, 글·댓글 수정·삭제 소유 확인, 신고 중복 확인, 즐겨찾기(전부 토큰 userId, bulk 500개 상한), 리뷰 수정·삭제·신고(본인·7일 확인, userId는 숫자라 `!==` 비교 정상), `/places` 목록·`/facilities` 상한, 공지·배너·슬라이드(공개 읽기). `routes/storages.js`는 `server.js`에 연결 안 됨.

## 서버 라우트: 나머지(프로필·번역 업로드·여행경보·관리자·애니) (2026-12-02)

앞 절에서 안 본 routes/ 나머지와 middlewares를 읽음(서버 실행·네트워크 호출 없이). ✅ = 브랜치로 고침(결재 대기).

1. **프로필 수정 무인증** `profiles.js:31` — URL의 userId만 바꾸면 남의 닉네임·사진 변경, 요청 내용 console.log. → 이미 #28 users-auth가 `requireAuth, onlySelf`로 막음. 로그 삭제는 남음.
2. ✅ **프로필 업로드 주소 무인증·이름 자유** `profiles.js:6` — 공개 버킷 `profile-images`에 아무 이름·확장자. → 서버가 이름 결정(.jpg), 앱은 토큰 같이 보냄(#56·#57). 인증 필수는 그 앱 빌드 이후.
3. **예약·이미지 API 무인증** `bookings.js`, `images.js`(`/users/images`) — bookings는 #34 auth-hardening이 해제, ✅ `/users/images`는 #56에서 해제. `storages.js`는 연결 안 된 죽은 코드.
4. ✅ **번역 업로드 크기 제한 없음** `translation.js:9` — 큰 파일 하나로 512MB 인스턴스 메모리 초과 → 10MB·1개, `/image` 파일 없으면 400.
5. ✅ **오류 처리기가 전부 500 + 원문** `errorHandler.js` — 잘못된 JSON(400)·큰 본문(413)·22P02도 500, DB 문구 노출 → 상태 구분·고정 문구(앞 절 13번과 같은 것).
6. ✅ **여행경보 실패가 '경보 없음'으로 30분 캐시** `travelAlerts.js:40-56` — 시간 제한·ok 확인 없음 → 8초, 실패면 지난 캐시 또는 502. serviceKey 인코딩은 키 형식(인코딩/디코딩 키)을 확인해야 해서 보류.
7. ✅ **관리자 로그인 시도 제한 없음·일반 비교** `admin.js:12` → IP당 10분 10번, timingSafeEqual. 토큰에 `aud:'admin'` 넣기는 남음(requireAdmin 같이 바꿔야).
8. ✅ **애니 작품 목록이 요청마다 2,480행을 3번** `animePilgrimage.js:22-32` — 10분 캐시로 고침(#65 anime-titles-cache, 앞 절 14번과 같음). 영향: 중간(콜드스타트 때 느림).
9. **애니 상세가 places(13만+)를 인덱스 없이 훑음** `animePilgrimage.js:68-72` (`source`+`extra->>title_id`) — `create index … ((extra->>'title_id')) where source = …` 제안. SQL이라 사용자 실행 필요 → 결재 후.
10. **관리자 장소 이름 목록이 페이지마다 13만 행 정규식 + count exact** `admin.js:621-635` — `count:'estimated'` 또는 첫 페이지만. 영향: 무료 티어 시간 초과 가능.
11. **관리자 검색 q가 배열이면 500** `admin.js:282·472` — `?q=a&q=b` → `q.replace` 오류. 548줄 `safeTerm` 재사용 권장. 영향: 작다(관리자만).
12. **이미지 출처 내리기** `imageSources.js:49-70` — 없는 id면 500, 다시 내리면 첫 기록 덮어씀, `stored_path` 접두어 검사 없음(관리자만). 영향: 작다.
13. ✅ **관리자 페이지 escapeHtml이 따옴표 안 바꿈** `public/admin/index.html:351` — 속성값(`data-name`, `src`)에 쓰여 장소 이름으로 스크립트 주입 가능 → `"` `'` 도 바꿈.
14. **관리자 리뷰 목록 상한 없음·O(n×m)** `admin.js:348-364`, 리뷰 삭제의 review_count 감소가 읽고-쓰기 경주. 지금은 리뷰 1행이라 급하지 않음.
- 문제 없음: weather(좌표·필드 화이트리스트, 캐시 상한, 실패 시 지난 값), notices, slides, banners, tips, favorites, 편의시설 CSV 가져오기(관리자 전용, 20MB).

## 접근성·플랫폼 설정·번역/환율 (2026-12-02 오토파일럿 7회차)

1. ✅ **아이콘만 있는 버튼 15곳 이름 없음** — 톡백에서 "버튼"으로만 읽힘. kit 부품은 이미 있음, 화면에서 직접 만든 터치·`ui/IconButton`이 빠짐 → #70 a11y-labels(+ 댓글 등록 24px·길찾기 32px 누르는 범위 hitSlop, kit Press에 hitSlop 속성).
2. ✅ **글자 배율 상한 없음** `components/ui/Text.tsx` — 폰 글자 크게(1.6~2배)면 높이 고정 칸에서 잘림 → 기본 1.3배 상한(#71 font-scale-cap, CI에서 1.6배 전후 비교).
3. ✅ **다크 모드 대응 없음인데 userInterfaceStyle automatic** `app.config.js` — 다크 폰에서 색 안 준 글자·Alert가 다크로 → light 고정(#76, CI 다크 전후 비교).
4. ✅ **fetch 시간 제한 없음** — RN 안드로이드 fetch는 무한 대기, 앱 fetch 80여 곳 중 제한은 날씨·번역 조각뿐 → 우리 서버 주소만 90초(#72 fetch-timeout). `config/api.ts`의 axios(10초)는 아무도 안 씀(TripContext의 axios는 기본 인스턴스).
5. ✅ **안 쓰는 패키지 22개·카카오 메이븐 저장소** `package.json`, `app.config.js` → #74 unused-deps. `buffer`는 react-native-svg가 씀(지우면 번들 실패 — expo export로 확인).
6. ✅ **사진 번역** — 서버 400(글자 없음)·413·500이 전부 "번역 결과가 없어요", 권한 거부 무반응, 원본 화질 업로드, 방향 바꾸면 사진 삭제 → #77. 카메라로 바로 찍기 없음 → #78(기능, 결정 필요).
7. ✅ **환율 계산 결과 소수·쉼표 없음, 입력 쉼표면 1로 읽음** → #79.
8. ✅ **번역·환율 화면 폭 320·308 고정** — 360보다 넓은 폰에서 왼쪽 쏠림 → #80.
9. **글꼴 4개가 6.3MB** `assets/fonts/Pretendard-*.otf`(각 1.58MB, 한글 11,172자 전부) — APK·첫 실행 글꼴 로딩 대부분. 제안: 굵기 4 → 3(Medium 500을 Regular/SemiBold로 합침, 쓰는 곳 확인 후) 또는 서브셋은 드문 한글(장소 이름·사용자 글)이 기본 글꼴로 빠져 모양이 섞이므로 비추천. 영향: 중간(용량), 결정 필요.
10. **도시 사진 크기 들쭉날쭉** `assets/cities` — kyoto 2000px·937KB, beppu 1920px·637KB인데 10장은 10~18KB 저화질. 쓰이는 최대 크기는 화면 폭(약 1200px) → 큰 것은 1200px로 줄이면 약 1.5MB 절약. 사용자가 고화질 사진을 구하는 중이라 교체 때 같이(출처 기록은 CREDITS.md).
11. **환율은 엔 → 원 한 방향만** — 예산 짤 때 원 → 엔도 자주 씀. 입력칸 둘 다 입력 가능하게(기능 제안, 결정 필요).
12. **서버 콜드스타트 30~60초** — #75 keep-warm(한국 낮 시간 10분마다 /health, 월 558시간 < 무료 750). Render 다른 무료 서비스가 있으면 합산 확인 필요.
13. **실시간 인기글 화면은 들어갈 길이 없음** `screens/community/HotPostsScreen.tsx` — 2026-11 디자인 확정(a713e7e) 때 진입 버튼이 빠지고 화면·라우트만 남음. 들어가도 날짜가 "1202."로 깨짐(`toLocaleDateString` 뒤 replace 순서), 안내 문구 합니다체. → 지울지(remove-unused 묶음), 타비톡 탭에 다시 연결할지 결정 필요.
14. **알림 설정 4개 스위치는 기기에만 저장되고 아무도 안 읽음** `NotificationSettingsScreen.tsx` — 종류별(여행 소식·이벤트·커뮤니티) 끄기가 서버로 안 감, 푸시 끄기도 토큰을 안 지움. 서버 푸시 경로가 없어서(USERFLOW) '푸시' 결정과 같이.
- 문제 없음: 키보드 가림(입력이 아래에 있는 4화면 모두 KeyboardAvoidingView), 화면에 일본어 글자 하드코딩 0곳, 여행 경보 상세(res.ok·오류 상태 있음).

## 일정 편집(TripEdit)·장소 검색 훅 (2026-12-02 오토파일럿 8회차)

`screens/schedules/TripEditScreen.container.tsx`, `TripEditScreen.view.search.tsx`, `hooks/usePlaceSearch.ts`. ✅ 2·3·4번은 브랜치 `autopilot/trip-edit-fixes`로 고쳐 결재 대기, 나머지는 결재 대기.
1. **지도를 누를 때마다 구글 유료 호출 최대 4번** `usePlaceSearch.ts` findPlaceAt — 근처 검색 80m·300m(각각 Nearby Search, 비싼 축) → 우리 DB → 역지오코딩 순. 빈 땅을 누르면 4번 다 돌고, 연달아 누르면 앞 요청도 취소 없이 계속 감. 제안: 우리 DB `/places/nearest`(무료)를 50m 안일 때 먼저, 구글 근처 검색은 한 번(150m), 새로 누르면 앞 결과는 버림(요청 번호 — 이미 선택 비교는 있음). 영향: 중간(지도 API 비용).
2. ✅ **고른 DB 장소에 좌표가 없으면 지도 이동에 null** `TripEditScreen.container.tsx` handleSelectPlace — `quickAdd`는 좌표가 비면 상세에서 보충하는데(서버 4518c74 주석) 결과 줄을 눌러 미리 보는 길은 보충 없이 `animateToRegion({latitude: null…})`. 안드로이드 지도 네이티브 오류 가능. 제안: quickAdd의 보충 부분을 함수로 빼서 두 길 모두. 영향: 작다(좌표 빈 장소가 드묾).
3. ✅ **편집 중 보던 여행이 바뀌면 다른 여행의 Day 1에 추가됨** — `currentDayIndex`가 tripDayId를 못 찾으면 0으로. 앱 시작 직후 캐시 여행 → 실제 여행 교체(일정·타비톡 리뷰 3번 경주)와 겹치면 엉뚱한 날에 저장. 제안: 못 찾으면 추가 버튼을 막고 "여행이 바뀌었어요" 안내 후 뒤로. 영향: 작다.
4. ✅ **구글 자동완성 오류가 '결과 없음'으로 보임** — 응답 `status`(REQUEST_DENIED·OVER_QUERY_LIMIT)를 안 봐서 키 제한·한도 초과가 그냥 빈 목록. Maps 콘솔 설정 미해결(OPS.md)과 겹치면 원인을 못 찾음. 제안: status가 OK·ZERO_RESULTS가 아니면 console.warn 한 줄(화면은 그대로 우리 DB 결과). 영향: 작다(진단용).
5. **한국어 다듬기 두 번** — 검색 결과를 `koreanizePlaces`로 다듬은 뒤, 고를 때 `resolvePlace`가 DB 장소를 다시 다듬음. 제안: 이미 다듬은 장소는 그대로 반환. 영향: 작다.
6. **지도 `region`을 고정 값으로 줌** `TripEditScreen.view.search.tsx` — `region={p.mapRegion}`(activeTrip이 바뀌면 새 객체)라 앱 시작 직후 여행 정보가 새로 오면 장소로 옮겨 둔 지도가 도시 가운데로 튐. 제안: `initialRegion`. 영향: 작다(타이밍이 겹칠 때만).
7. **작은 것** — 딤 `rgba(0,0,0,0.4)` 두 곳(overlay 토큰), 검색 결과가 ScrollView+map(최대 6+3줄이라 괜찮음), 디바운스 타이머를 화면을 떠날 때 안 지움(해는 없음), `TripEditScreen.view.tsx`(427줄)는 타입만 가져다 씀(일정·타비톡 7번과 같은 결정).
- 문제 없음: 검색 경주(요청 번호로 늦은 결과 버림), 뒤로 키가 검색만 닫음, 0.3초 모아 요청·엔터 즉시.

## 지도 핀 묶음(domain/mapCluster) (2026-12-02 오토파일럿 8회차)

1. **한 자리(20m 안)에 여러 곳이 묶인 핀을 누르면 첫 장소만 열림** — `samePoint` 묶음은 "확대 대신 목록으로 보여줘야 하는 묶음"(mapCluster 주석)인데,
   `CategoryScreen.view.tsx` pressCluster·`FavoritesScreen.tsx`·`AnimePilgrimageDetailScreen.tsx`는 `c.items[0]`만 고름. 편의시설(`FacilityScreen.view.tsx`)만 id 전체를 넘겨 목록으로 보여줌.
   핀엔 숫자(예: 3)가 보이는데 나머지 2곳은 지도에서 고를 길이 없음(애니성지는 한 장면 여러 스폿이 같은 건물인 경우가 흔함). 제안: 편의시설처럼 아래 시트에 묶음 목록. 영향: 중간, 모양 결정 필요.
2. 한 곳만 든 칸도 `samePoint=true`(최대-최소=0) — 호출부가 모두 `items.length === 1 ||`로 먼저 걸러서 지금은 해 없음.

## 일정·타비톡 부품(서브에이전트 버그 찾기 10건) (2026-12-02 오토파일럿 8회차)

이미 다른 결재가 고친 것: 날짜 하한 UTC(#43), 이동 구간 늦은 응답(#43 useRouteInfo), 사진 탭 가상화(#48), 목록 res.ok(#15).
✅ 댓글 '익명'·좋아요 수 0·댓글 입력창이 탭바 밑 → `autopilot/post-detail-small`.
남은 것:
1. ✅(`autopilot/community-error`) **타비톡 목록 실패가 "첫 글을 남겨보세요"로 보임** — `CommunityScreen.container.tsx`가 `getError`를 안 넘겨서 빈 화면 문구. 제안: 오류 문구 + 다시 시도. 영향: 중간(#15가 res.ok는 넣음 — 합친 뒤 화면만).
2. ✅(`autopilot/community-stale`) **글 쓰기·고치기·지우기 뒤 다른 게시판 목록이 옛것** — 쓰면 '전체'만 새로 받음(이미 받은 '자유' 탭은 fetchPostsIfNeeded가 넘어감), 지우면 상세가 goBack만 해서 목록에 남고 누르면 오류, 고친 제목·상세에서 누른 좋아요 수도 목록에 안 옴. 제안: CommunityContext에 `invalidateAll()`·`removePost(id)`·`patchPost`. 영향: 중간.
3. **좌표 없는 일정이 섞이면 목록 번호·지도 핀 번호·구간 거리 줄이 어긋남** — 목록은 전체 기준 i+1, 핀·segments는 좌표 있는 것만 셈(`ScheduleViews.tsx`, `SortableScheduleList.tsx`, `ScheduleMap.tsx`). 제안: 핀 번호를 전체 index로, segment는 일정 id로 매핑. 영향: 낮음~중간(#89가 좌표 빈 추가를 줄임).
4. **끌기 중 칸이 바뀔 때마다 모든 줄 재렌더 + PanResponder 줄 수만큼 새로** `SortableScheduleList.tsx` — 줄을 memo 컴포넌트로, PanResponder는 useRef로 한 번. 영향: 낮음(일정 많을 때 버벅임). #59와 같은 파일이라 그 뒤에.
- 문제 없음: 일정 요일·오늘 판정(KST에선 같은 날), 인증 필요한 댓글·좋아요·신고·글 삭제는 모두 Bearer 헤더.

## 여행 경보·여행 정보·여행기록·로그인·관리자 사이트 (2026-12-02 오토파일럿 9회차)

이미 다른 결재가 다룬 것: 여행 정보 화면 통째 삭제(#24 — 어디서도 안 열리고 상세 라우트가 목록 화면을 다시 띄움), 로그인 약관 눌러 읽기(#69),
여행경보 서버 실패가 '경보 없음'으로 30분 캐시(#56), '없습니다' 문구(#83), 실시간 인기글 화면 진입로 없음(7회차 13번), 카메라 권한 안내(#78).
1. ✅(`autopilot/alert-history-fixes`, #95) **여행기록 목록 실패가 "아직 여행이 없어요"** — `TripHistoryScreen.tsx`가 `tripsState.status === "error"`를 안 봄. 오류 문구 + 다시 시도.
2. ✅(같은 브랜치) **옛 손 헤더 3화면** — 여행 경보 목록·본문(`TravelAlertDetailScreen`·`TravelAlertItemScreen`), 여행후기 작성(`TripReviewComposeScreen`) → SubTop.
   남은 옛 헤더: 글쓰기(`PostCreateScreen.view.tsx`, #62가 같은 파일이라 그 뒤에), 실시간 인기글(진입로 없음 — 지울지 결정 뒤).
3. **글 상세가 `screens/community/redesign/` 폴더에 남아 있음** — 지금 쓰는 화면(`TaviTalkPostDetailContainer`)인데 이름이 시안 폴더라 "시안을 코드에 두지 않는다" 규칙과 헷갈림.
   제안: `PostDetailScreen.tsx`/`.container.tsx`/`.view.tsx`로 옮기기(동작 같음). 영향: 작음 — #63·#91이 같은 파일을 고쳐서 그 둘이 합쳐진 뒤에.
4. **거리 표시 경계** `domain/geo.ts` formatKm — 0.995~0.999km가 "1000m"로 보임(`Math.round(km*100)*10`). 제안: 반올림 뒤 1000m 이상이면 km로. 영향: 아주 작음.
- 문제 없음: 관리자 사이트 두 페이지(index·autopilot)는 사용자 글·이름·주소를 모두 escapeHtml/esc로 넣음(innerHTML 71곳 확인), 인트로 화면 타이머·애니메이션 정리, 권한 안내 목록이 실제 요청 권한과 같음.
- 통합 점검: 결재 대기 앱 브랜치 58개를 master에 차례로 합치면 42개는 그대로, 합친 결과 tsc 오류 0. 충돌은 문서 9·CI 설정 3·코드 2쌍(#24·#50 × #2 홈, #45 × #23 검색 카테고리) — 합칠 때 관리자가 푼다.

## 앱 용량·시작 속도 (2026-12-03 오토파일럿 11회차)

assets 11MB를 파일별로 보고 코드에서 부르는지 검색(ts/tsx/js/json/yaml 전체).
1. ✅(`autopilot/asset-diet`, #107) **안 쓰는 자산 30개 약 1.6MB** — 옛 로그인 배경 `intro_bg.mp4`(1.3MB), `header_bg`·`ticket_bg`·`tabi_logo.png`, `SpaceMono`, `assets/icons` 24개 전부(지금은 아이콘 글꼴), `fukuoka.jfif`(jpg와 중복).
2. ✅(같은 브랜치) **도시 사진 5장이 화면보다 몇 배 큼** — 가장 크게 쓰는 곳이 홈 사진 카드 200×250dp(약 600×750px)인데 교토 2000×1335·936KB 등. 높이 800으로 2.8MB → 1.1MB, 눈으로 차이 없음.
   반대로 10장(도쿄·오사카 등)은 300×180 안팎이라 3배 화면에서 흐림 — 사용자가 고화질을 구하는 중(그대로).
3. **글꼴 4개가 6.3MB로 자산의 대부분** — 한글 11,172자 전부라 부분 집합(한글 전부 + 라틴·기호)으로 잘라도 1.58→1.43MB(10%)뿐.
   상용 2,350자로 자르면 크게 줄지만 이름·장소명에 드문 글자가 나오면 그 글자만 시스템 글꼴로 바뀜 → 하지 않음.
   가변 글꼴(PretendardVariable 1개)은 안드로이드에서 fontWeight가 축에 안 붙는 경우가 있어 굵기 4개가 깨질 위험 → 하지 않음. 굵기 4개는 모두 쓰임(700 137곳·600 81·500 25·400 7).
4. **글꼴을 실행할 때 읽음** — `App.tsx` `useFonts`가 6.3MB를 시작 때마다 등록하고 그동안 `return null`(스플래시 유지).
   제안: `app.config.js` plugins에 `["expo-font", { fonts: [4개 경로] }]`를 넣어 빌드에 심기(안드로이드는 파일 이름이 글꼴 이름이라 지금 이름 그대로 맞음) → `useFonts` 대기 없음.
   영향: 네이티브 설정이라 **새 빌드가 필요**(지금 폰의 dev build엔 안 심겨 있음) → 앱 빌드할 때 함께 하자고 사용자에게 물을 것. 시간 차이는 실기기에서 재 봐야 함.
- 문제 없음(서버 응답 시간, 깨어 있을 때 클라우드에서 2번씩): 공지·배너·슬라이드·이벤트 0.4~1.1초, 글 목록 20개 1.2초, 애니 작품 목록 1.4~1.6초, 장소 도시별 30개 0.6~2.2초, 지도 영역 150개 0.7~1.3초(21KB), 여행 경보 0.4~1.8초. 대부분 왕복 시간이라 서버 쪽 손볼 곳 없음. 잠든 서버 첫 요청 30~60초는 #75(깨워 두기, 사용자 확인 #87 대기).
5. **서버가 잠들어 있으면 홈 타비PICK·타비톡 미리보기가 30~60초 빈칸** — 여행은 `TripContext`가 기기에 저장해 바로 보이는데(`TRIP_CACHE_PREFIX`),
   타비PICK(`usePlaces` 메모리 캐시)·타비톡(`CommunityContext`)은 앱을 새로 켜면 처음부터 서버를 기다림.
   제안: 두 목록의 첫 페이지를 AsyncStorage에 마지막 값으로 두고 먼저 보여준 뒤 새 값으로 바꾸기(여행 캐시와 같은 방식, 로그아웃 때 타비톡 것도 지움).
   영향: 같은 파일을 고친 결재 대기 브랜치가 많아서(category-prefetch·home-prefetch·community-error·community-list-race·community-stale) **그것들이 정해진 뒤** 작업. #75(서버 깨워 두기)가 되면 필요성이 줄어듦.

## 리뷰 문서에 이름이 없던 13파일(서브에이전트 버그 찾기) (2026-12-03 오토파일럿 11회차)

대상: 글 상세 View·usePostDetail·usePostCreate·내가 쓴 글, 음성·사진·글자 번역, 프로필 편집, 고객센터, 지난 여행, 리뷰 작성, 시간 휠, FavoritesContext.
이미 결재 대기 브랜치가 고친 것: 음성 번역 화면 떠날 때 녹음 정리(settings-fixes), 프로필 저장 실패 알림·Hooks 순서(settings-fixes),
리뷰 사진 업로드 실패 확인(review-upload-check), 댓글·좋아요 연타(post-detail-guards), 새 댓글 '익명'(post-detail-small), 로그아웃 뒤 즐겨찾기 남음(favorites-fixes),
사진 번역 서버 오류(image-translate-errors), 서버 프로필·회원 정보 무인증(users-auth)·리뷰 user_id 위조(auth-hardening).
1. ✅(`autopilot/small-fixes-run11`) **이미 리뷰한 장소면 "review post failed: 409"** — 서버는 `{ error }`, 앱은 `message`만 읽음.
2. ✅(같은 브랜치) **내가 쓴 글에서 글을 지우고 돌아와도 남음** — 포커스 때 다시 받지 않음.
3. ✅(같은 브랜치) **시간 휠이 09:15 같은 값이면 00에 머묾** — 10분 단위 목록에 없는 값.
4. 남은 작은 것: 음성 번역 마이크를 권한 창·준비 중에 두 번 누르면 녹음 두 개(settings-fixes가 합쳐진 뒤 `startingRef`로), 글 상세 좋아요 수 대체값이 `likes`(서버는 `likes_count`).
- 문제 없음: usePostCreate(업로드 실패 확인 있음), 글 상세 삭제·신고·댓글 삭제 Bearer, 글자 번역, 고객센터, 지난 여행(토큰·다시 시도 있음).

## 설정 하위·날씨·환율·번역 선택·프로필(서브에이전트 버그 찾기 2차) (2026-12-03 오토파일럿 11회차)

이미 결재 대기 브랜치가 고친 것: 날씨 상세 실패 스피너·늦은 응답(settings-fixes·weather-codes), 공지 가짜 MOCK(settings-fixes), 환율 쉼표·원→엔·폭(exchange-format·exchange-both-ways·fixed-width), 프로필 실패(profile-error), 로그인마다 알림 권한(push-on-demand).
1. ✅(`autopilot/emergency-call`) **긴급 연락처 전화가 "연결 불가"로 막힐 수 있음** — `canOpenURL('tel:')`은 Android 11+에서 `<queries>`가 없으면 false. 실기기 확인 필요.
2. ✅(같은 브랜치) **앱 푸시를 끄면 알림 종류 스위치가 눌러도 반응 없음** — 표시 `push && 값`, 바꾸는 건 값만.
3. **"여행자보험 긴급출동 1588-1688"** — 보험사마다 번호가 다른데 번호 하나를 박아 둠(카드사 고객센터 번호로 보인다는 의견, 확인 필요). 일본 로밍에선 1588 번호가 국가번호 없이는 안 걸림. 제안: 줄을 빼거나 "가입한 보험사 번호를 확인하세요" 안내. 내용 결정이라 사용자에게 물음.
4. **알림 설정이 아무 효과 없이 저장된 것처럼 보임** — 서버에 `/users/:id/push-token`이 없고(7회차 101행과 같은 원인) 종류 스위치는 기기에만 저장. 제안: 서버 경로가 생기기 전까진 화면에 "준비 중" 표시 — 기획 결정.
5. 작은 것: 서버 `utils/badges.js` `today()`가 UTC라 KST 0~9시엔 오늘 시작한 여행이 뱃지에 하루 늦게, `ProfileScreen.container.tsx` 글 목록 실패를 `[]`로(사진 칸이 말없이 사라짐, profile-error도 그대로).
- 문제 없음: 번역 선택(이동 화면 이름 모두 있음), 약관(정적), 편의점(준비 중 화면), 공지 상세(응답 형식·실패 문구), 날씨 API 시간대(Asia/Tokyo). 화면 글자에 일본어 새는 곳 없음(가나 검색, 주석 1곳만).
- 문제 없음(서버 공용, 리뷰 문서에 이름 없던 것): `utils/translationCache.js`(메모리→표→구글, 관리자 수정값 안 덮음), `utils/eventBoards.js`(마감·사진 필수 판정), `utils/badgeCalculator.js`(장소 배지 계산 — 예약·현지 점수 칸은 데이터가 없어 사실상 근처·리뷰만 붙음). `utils/badges.js` 날짜는 ✅ `autopilot/badge-kst`(서버, #113).
- 프로필 글 목록 실패 → ✅ `autopilot/profile-photos-error`(#114), 음성 번역 두 번 시작 → ✅ `autopilot/voice-double-start`(#115).
- 통합 점검(11회차): 결재 대기 앱 브랜치 72개를 작업 번호 순으로 master에 합치면 56개 그대로, 합친 결과 tsc 오류 0·jest 45/45.
  충돌 16개 = 문서 HISTORY 4(subtop-settings·batch2~4)·code-review.md 6(리뷰 브랜치는 앞 회차를 이어 쓴 것이라 **마지막 code-review-run11 하나만 합치면 됨**)·CI 설정 2(font-scale-cap·dark-mode-light, emulator.yml)·코드 3(remove-unused·remove-unused-2 × 홈 화면, category-rerender × 검색 카테고리 — 9회차와 같은 쌍).

## 훅 규칙(eslint react-hooks)·사진 용량·장소 이름 검색 (2026-12-03 오토파일럿 12회차)

저장소에 lint 설정이 없어 `eslint-plugin-react-hooks`(rules-of-hooks·exhaustive-deps)와 typescript-eslint 타입 규칙(no-misused-promises·await-thenable)을 임시 설정으로 돌림(설정 파일은 안 올림). 경고 21개.
1. ✅(`autopilot/favorites-token-refresh`, favorites-fixes 위) **토큰이 만료된 채 앱을 켜면 즐겨찾기가 기기 사본으로 남음** — 시작 때 저장된 토큰으로 바로 들어가고 갱신은 백그라운드라, 7일이 지나면 첫 요청이 401. effect가 `user.id`에만 걸려 새 토큰이 와도 다시 안 부름.
2. ✅(`autopilot/trips-token-refresh`) **같은 원인으로 일정** — 저장본이 있으면 silent라 옛 일정만, 없으면 "여행 목록 로딩 실패". 401이면 표시해 두고 토큰이 바뀌면 다시 받음.
3. 프로필 편집 `if (!user) return null`이 useState보다 앞(조건부 훅, 로그아웃 순간 크래시 가능) → settings-fixes가 이미 고침. 여행 정보·항공 화면 경고는 지울 화면(remove-unused).
4. ✅(서버 `autopilot/shrink-uploaded-images`) **사진 원본 업로드**(CLAUDE.md 미해결) — 앱은 새 빌드가 필요해서 서버가 글·리뷰·프로필 저장 직후 같은 주소에 1600/512로 줄여 덮어씀(예시 3.4MB → 0.36MB). sharp 0.34 취약점 → 0.35.5, JPEG·PNG·WebP만 풂. 결재 대기 #102(sharp 빼기)와 겹침 — 둘 다 승인되면 sharp는 남김.
5. ✅(서버 `autopilot/place-names-landmarks`) **한국어로 유명 관광지를 찾으면 0건** — 공개 `/places/search`로 139곳 확인: 정확히 같은 이름 행 38곳 중 25곳이 빈 이름(清水寺·伏見稲荷大社)·엉터리 번역(アメヤ横丁→숙박 플랜, 海遊館→바다 전망, 知恩院→이름 *) → 사전 추가. **101곳은 DB에 없음**(도쿄 타워·센소지·금각사·다자이후 텐만구·USJ) — OSM 일괄 임포트에서 빠짐, 사용자 질문.
6. ✅(서버 `autopilot/search-spacing`, places-query-guard 위) **띄어쓰기만 달라도 0건** — "구로몬시장"·"나라공원"·"오타루운하"·"유니버설스튜디오"·"오사카 성" 모두 0건. 보통 검색이 0건일 때만 글자 사이 " *" 정규식(imatch)으로 한 번 더.
7. ✅(서버 `autopilot/hide-garbage-names`, 질문 겸 결재) **한국어 이름 22~24%가 웹사이트 문구·오역** — 무작위 9,800행 22.3%("큰 가슴"·"털이 많은"(미용실), "찜질방"(라멘집)도), 처음 4,000행: "이름 *" 9%·"숙박 플랜" 3%·사이트맵·뚱 베어·호텔 & 료칸·제품정보·채용정보…(서로 다른 이름 3개 이상이 같은 값이면 의심), 빈 값 11%. 문구 목록 `data/placeNameKoGarbage.json`(72개), 응답에서 null로 → 원래 이름이 보임(일본어 금지 규칙과 부딪혀 사용자 결정). 사전은 340→513(유명 관광지 25·"숙박 플랜" 가게 38·표본에 두 번 이상 나온 이름 110, place-names-landmarks).
- 문제 없음: eslint-disable로 막아 둔 18곳(타비톡 목록·지도 맞춤·검색 페이지·후기 작성 포커스 등)은 일부러 고른 의존성. 애니 작품 목록 실패 처리·여행 만들기 최소 날짜(UTC)는 anime-spots·route-date-fixes가 이미 고침. 타입 규칙 경고 0.
- 통합 점검(12회차): 결재 대기 앱 브랜치 73개를 번호 순으로 합치면 58개 그대로, tsc 0. 충돌 15개는 11회차와 같은 종류(HISTORY·code-review.md·emulator.yml).

## 승인 61건 합친 뒤 의미 충돌 (2026-12-03 오토파일럿 19회차)

범위 908e97b..7c5738f(앱 master), 2개 이상 브랜치가 고친 파일 위주. **앱 코드 의미 충돌은 없음** — Favorites(#36×#116)·Community(#15×#93)·Auth refresh × 전역 fetch 시간 제한(#72)·로그인 폴링(#35×#49)·번역 3화면(#144·#77·#78·#80)·지운 패키지 22개(#74, 남은 import 없음, lock 일치)·지운 UIContext·navigate 경로 이름 모두 맞음.

1. **[CI] ci_deep '관광지'** — #24가 타일을 '관광'으로 바꿔 못 찾음(optional) → ci_d05·ci_d06이 허브·엉뚱한 칸. → autopilot/ci-flow-fixes(#168)
2. **[CI] ci_smoke 애니성지 사진에 카테고리 지도** — #23이 ci_05b에서 카테고리 지도를 연 채 탭 이동, #41은 검색 탭 한 번만 누름(탭 스택 유지) → 같은 브랜치에서 두 번 누르기.
3. (합친 탓 아님, 낮음) 오늘 날짜 'YYYY-MM-DD' 만드는 코드가 `domain/scheduleStatus.ts` `ymd`(export) 말고도 `HomeScreen.container.tsx:29`·`SchedulingScreen.container.tsx:122`에 따로 — `ymd`로 모으기. `AddTripModal.tsx:38`·`useExchangeRate.ts:21`의 `toISOString().split("T")[0]`는 한국 시간대에선 결과가 맞아(UTC 자정으로 읽고 UTC로 다시 씀 / 7일 범위) 버그는 아님 — 정리할 때 같이.

## 배포된 사진 줄이기·쌓인 브랜치 (2026-12-03 오토파일럿 18회차)

1. **남의 사진도 줄이게 할 수 있음**(서버 `utils/shrinkImages.js`, 낮음) — 글 쓰기·고치기·리뷰의 `image_urls`를 그대로 `shrinkUrlsLater`에 넘겨서, 다른 사람이 올린 post-images·profile-images 주소를 넣고 글을 저장하면 그 사진이 1600/512·JPEG 80으로 덮어써짐.
   한 번 줄면 300KB 미만이라 다시 안 줄어서 피해는 화질 한 단계뿐. 고치려면 주소의 파일 이름이 방금 이 사용자가 받은 업로드 주소인지 확인(업로드 주소 발급 때 경로를 기록)하거나, 글에 이미 있던 주소는 건너뜀. 결재 후 작업 후보.
2. **결재 대기 브랜치가 서로 쌓여 있음** — 18회차에 #122(search-spacing)를 합치다 아래 #52 커밋 2개가 승인 없이 같이 배포됨(사용자에게 알림). 합치기 전에 `git rev-list <브랜치> ^main`에 다른 결재 대기 커밋이 섞였는지 본다.
   지금 쌓인 것(앞 번호를 품고 있음 — 뒤 번호만 승인하면 앞 번호도 들어감): #116⊇#36, #37⊇#31, #49⊇#35, #103⊇#74, #92⊇#15, #93⊇#15·#92, #33⊇#30, #115⊇#30, #6⊇#4, #32⊇#4·#6, #39⊇#4·#6·#32, #98⊇#62, #78⊇#77, #82⊇#79, #50⊇#24, #73⊇#60, #108⊇#60·#73, #86⊇#40, #111⊇#100, #114⊇#90.
- 배포 확인: `/places/search?q=구로몬시장` → 구로몬 시장 1건, 쉼표 검색 200(전엔 500), `/places/nearest` 정상. 기존 사진 dryRun: post-images 7장 12.1MB→1.4MB, profile-images 10장 9.5MB→0.28MB(실행은 되돌릴 수 없어 사용자 확인 대기).
- 시안 A·B·D CI 실패(2차 47112278624 등): CI 흐름이 설정 첫 카드 자리를 눌렀는데 시안에선 그 카드가 타비톡 '내 프로필'로 넘어감 → "프로필 편집" 글자로(ia-base 4ef1c23). 시안 D 뒤로 동작은 `backBehavior="history"`(ia-d 0aa02b4).
- 승인 묶음 의미 충돌 점검(서브에이전트, autopilot/merge-approved 27개): 두 번 이상 고친 파일 13개(즐겨찾기·타비톡 Context, 로그인 2, 리뷰 쓰기, 글 상세, 글쓰기, 일정 편집, 날씨, 환율·번역) — 합쳐서 틀어지는 곳 없음. fetchTimeout 이중 시간 초과 없음.
  곁가지 발견(합침과 무관, 작음): community-stale(#93) `removePost`가 그 게시판 offset을 안 줄여서, 글을 지운 뒤 '더 보기'가 한 칸 건너뛰어 글 하나를 놓침 → 합친 뒤 고칠 후보.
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

## 12-23 이후 합친 코드 최적화 제안 (2026-12-24 오토파일럿)

범위: `git log --since=2026-12-23 origin/master -- screens components hooks domain contexts`(35파일, 크게 바뀐 것은 CityPager·useExploreCity·ConbiniScreen 분리·홈 주인공 사진·useHotpepperPhotos·사진 업로드 3곳·sessionFetch 전환). 버그 찾기가 아니라 속도·데이터·배터리·중복 줄이기 제안. 코드만 읽음(실기기·tsc 확인 없음). 크기 S(반나절 안)/M(하루 안)/L. 위에서부터 우선순위.

1. `../TripJapan_Server/utils/signPhotos.js:106` · `screens/settings/SettingsScreen.container.tsx:39-52` — **서명 주소가 응답마다 새로 만들어져 사진 캐시가 매번 빗나감**. RN `Image`는 주소로 캐시하는데 `createSignedUrls`는 부를 때마다 토큰이 다른 주소를 줌 → 내 정보 탭에 들어올 때마다(useFocusEffect) 아바타를, 니루톡 목록을 새로 받을 때마다 글 사진을 처음부터 다시 받음(데이터·배터리, 목록 사진 깜빡임). — 서버에서 path → {주소, 만료} 메모리 캐시(남은 시간 10분 이상이면 같은 주소 재사용). 앱은 손댈 것 없음. — M(서버) / 위험 작음.
2. `screens/community/hooks/usePostCreate.ts:55-82` · `screens/home/hooks/useReviewWrite.ts:116-133` · `screens/settings/hooks/useProfileUpload.ts:7-30` — **"업로드 주소 받기 → blob PUT → storedPhotoValue"가 세 벌**(오류 문구·인증 방식만 조금씩 다름). 게다가 셋 다 원본 크기(quality 0.8만)로 올려 한 장 3~5MB — 올리는 쪽 데이터, 그리고 목록 썸네일이 원본을 받아 줄이는 비용(CLAUDE.md 미해결 "이미지 원본 크기 업로드"). — `utils/uploadPhoto(uri, kind, send)` 하나로 모으고, 그 안에서 긴 변 1600px로 줄여 올림(expo-image-manipulator — 새 네이티브 모듈이라 앱 빌드 필요). 먼저 합치기만 해도 이번 사진 접근 7절처럼 세 곳을 같이 고치는 일이 사라짐. — M / 위험 작음.
3. `assets/cities/*.jpg` — **도시 사진 크기가 들쭉날쭉**: 10장(tokyo·osaka·sapporo·nagoya·nara·okinawa·otaru·takayama·yokohama·yufuin)은 275~300px 폭이라 200dp 카드(S23에서 약 1000px)·홈 정사각 주인공 사진에서 흐릿하고, 6장(beppu 1422px 206KB·fukuoka·kyoto·takamatsu·hakone·kobe)은 160~270KB. 이번에 CityPager·홈 주인공으로 화면에서 가장 큰 사진이 됨. — 전부 약 1080×720, 100KB 안팎으로 맞춤(같은 출처에서 큰 원본 받기, CREDITS.md 갱신). — S / 위험 없음(사진만).
4. `screens/search/components/CityPager.tsx:97-114` — **16장 카드를 한꺼번에 그림**(ScrollView + map): 사진 16장 디코딩, `Svg` 그라데이션 16개, 카드마다 새 `onPress` 화살표·`outerStyle` 객체. 넘길 때마다 `onChange` → 허브 전체 다시 그림 → 16장 모두 다시 그림. — 카드를 `memo(CityCard)`로 떼고(`onPress`는 key를 받는 안정 함수 하나), `FlatList horizontal`(`initialNumToRender=2`, `windowSize=3`, `getItemLayout`) 또는 지금 칸 ±2만 사진을 그림. 그라데이션은 같은 것 16벌이라 PNG 한 장이나 공용 부품(6번)으로. — M / 위험 중간(웹 스크롤 복귀 처리 `active`·`quietUntil` 그대로 옮겨야 함).
5. `hooks/useExploreCity.ts:30-37` · `screens/search/SearchHubScreen.container.tsx:33-37, 62-67, 85` — **카드를 한 장 넘길 때마다 AsyncStorage 쓰기 + 모든 구독자 다시 그림**(허브, 스택에 남아 있는 카테고리 지도·코인락커 화면까지). 허브는 그때마다 저장한 곳을 `km`로 다시 정렬(useMemo 없음), `km`은 `domain/geo.ts`의 `distanceKm`과 같은 계산의 복붙. — 저장은 넘기기가 멈춘 뒤 한 번(300ms 늦춤 또는 `onMomentumScrollEnd`), `favs`는 `useMemo([favorites, myCity])` + `distanceKm`, `km` 삭제, `onCityChange`/`onCity`/`onTile`은 `useCallback`. — S / 위험 작음.
6. `hooks/useHotpepperPhotos.ts:72-83` — 사진 응답이 올 때마다(`tick`) **핫페퍼 사진이 붙은 모든 장소를 새 객체로** 다시 만듦 → 목록 행이 memo여도 전부 다시 그림. 더 보기로 60개씩 물을 때마다 반복. — 원래 장소 객체 → 합친 객체를 `WeakMap`에 기억해서 같은 입력이면 같은 객체를 돌려줌. — S / 위험 작음.
7. `screens/home/HomeScreen.view.tsx:38-55, 285-298` · `CityPager.tsx:98-112` · `screens/search/SearchHubScreen.view.tsx`(옛 도시 카드) — **"사진 + 어둡게 받침 + 아래 흰 글씨" 카드가 화면마다 따로**(홈은 단색 `scrimHero`, 허브는 SVG 그라데이션, 예전 허브는 `scrim`). `heroImg`·`fill`의 웹 대비 `width/height 100%` 주석도 두 곳에 같은 이유로. — `components/kit`에 `PhotoCard`(image, scrim 종류, children) 하나. 4번 그라데이션도 여기서 한 번만. — S~M / 위험 작음(모양 같은지 스크린샷 확인).
8. `screens/community`(HotPosts:74·PostSearch.container:56·useMyPosts:32) · `contexts/CommunityContext.tsx:142,244` · `SettingsScreen.container.tsx:46` — 이번에 `fetch → sessionFetch`로 바꾼 곳이 6곳인데, 글 목록 주소 만들기·응답 → `Post` 변환은 여전히 곳마다(지난 리뷰 2번 `toPost`). — `services/community.ts`에 `listPosts({q, userId, category, offset})`·`hotPosts()`를 두고 sessionFetch·toPost까지 한 번에. 다음에 인증 방식이 또 바뀌면 한 곳. — M / 위험 작음.
9. `screens/search/ConbiniScreen.view.tsx:43-44, 147-156` — 행마다 `KONBINI_CHAINS.find`·`KONBINI_CATEGORIES.find`(15개라 비용은 미미하지만 `!` 단언), `gap: 12`·`2`·`6`·`4`·`paddingVertical: 12` 숫자 하드코딩. 상품이 늘면 ScrollView 안 map이라 전부 한 번에 그려짐(지금 15개는 괜찮음). — `constants/konbini.ts`에 `CHAIN_BY_KEY`·`CATEGORY_BY_KEY` 맵, 숫자는 spacing 토큰. 상품이 50개를 넘으면 `FlatList`(sticky 헤더는 `ListHeaderComponent`+`stickyHeaderIndices`). — S / 위험 없음.
10. `components/SelectedPin.tsx:15` · `components/NumberMarker.tsx:17-18` — 이름표를 뺀 뒤 `SelectedPin`의 `name`은 말풍선(title)으로만 쓰이고 `mapReady`가 `boolean | number` 두 모양. `MAX_PIN`은 iOS 44 고정·안드로이드 `floor(100/PixelRatio)`인데 CountPin·FacilityScreen이 각자 `Math.min`으로 자름. — `mapReady`는 숫자 하나(`mapKey`)로, 핀 크기 자르기는 NumberMarker 안 `pinSize(n)` 하나로. react-native-maps가 New Architecture 핀 크기 문제를 고치면 `ANDROID_BOX` 감싸기를 지울 수 있게 주석에 버전 조건 적어 둠. — S / 위험 작음.

## 디자인 깎기 합친 뒤 화면들 (2026-12-23 오토파일럿)

범위: 5e2fc5d(2026-12-17 디자인 루프 합침) 뒤 가장 많이 바뀐 파일 — PostSearch·usePostDetail·usePlaceDetail·CategoryScreen(container·view)·SchedulingScreen.container·TripReviewCompose·HotPosts·domain/exchange. 버그 찾기가 아니라 유지보수·성능 제안. 코드만 읽음(node_modules 없어 tsc 안 돌림, 실기기 확인 없음). domain/exchange.ts는 순수 함수·주석 모두 좋아 제안 없음.

1. `screens/schedules/SchedulingScreen.container.tsx:84-112` · `screens/community/TripReviewComposeScreen.tsx:73-94` · `screens/schedules/PastTripScreen.tsx:82` — **방문 장소(`/trips/:id/visited-places`) 받기가 세 군데에 따로**(요청 번호·실패 처리·`VisitedPlace` 타입까지 복붙). 게다가 일정 탭·지난 여행은 맨 fetch + Bearer라 401 때 토큰 갱신 재시도가 없고, 여행후기만 `authFetch`(12-20 버그 찾기 15차에서 여기만 고침). — `screens/schedules/hooks/useVisitedPlaces(tripId)`(authFetch + seq + {places, loading, error, reload})로 합치고 `VisitedPlace` 타입도 한 곳에. — 효과 큼(같은 버그를 세 번 고치는 일 제거, 일정 탭 401 문제도 같이 사라짐) / 위험 작음.
2. `PostSearchScreen.container.tsx:65` · `hooks/useMyPosts.ts:46` · `HotPostsScreen.tsx:77` · `contexts/CommunityContext.tsx:129` — **서버 글 → 앱 `Post` 변환(`likes_count → likesCount`, `comments_count → commentsCount`)이 4곳에 복붙**. usePostDetail은 따로 `PostType`(:13-27)을 다시 정의하고 `seed as unknown as PostType`로 억지 변환. — `domain/post.ts`에 `toPost(raw)`(이미지 `image_urls`/`image_url` 정리 :120-125도 함께) 하나 두고 모두 그걸 씀, `PostType` 삭제 후 `Post` 사용. — 효과 중간(서버 필드가 바뀌면 한 곳만) / 위험 작음.
3. `screens/community/HotPostsScreen.tsx` 전체 — **container/view 규칙 위반**(데이터·네비게이션·UI가 한 파일, 198줄)이고 스타일이 옛 토큰 그대로: `fontSize: 12/14` 하드코딩(:137,163,180,185,196), `ActivityIndicator`(다른 화면은 `Spinner`), 아이콘 `size={16}`(iconSize 토큰 있음). — `HotPostsScreen.container/view`로 나누고 글자는 `text.t5/t7`, 로딩은 `Spinner`. 디자인 깎기 루프에서 빠진 화면으로 보임. — 효과 중간 / 위험 작음(모양이 약간 바뀜 → 스크린샷 확인 필요).
4. `screens/community/TripReviewComposeScreen.tsx` 전체(301줄) — **같은 규칙 위반**(한 파일에 받기·게시·UI), `TouchableOpacity`(:183,231)만 남아 다른 화면의 `Press`(눌림 배경·scale)와 손맛이 다름, 장소 사진을 `photoUrl()` 없이 그대로 씀(:217 — 검색 화면은 더미 주소를 걸러 회색 칸을 막음). — 1번 훅으로 받기를 빼면서 container/view로 나누고 `Press`·`photoUrl` 사용. — 효과 중간 / 위험 작음.
5. `M.D` 날짜 포맷이 7곳에 따로 — `TripReviewComposeScreen.tsx:42 md`, `components/ScheduleViews.tsx:27 md`, `TripHistoryScreen.container.tsx:20`, `PastTripScreen.tsx:216`(이 둘은 완전히 같은 함수), `TripEditScreen.view.search.tsx:57`, `DetailScreen.container.tsx:211`, `home/homeShared.ts:45`. HotPosts `formatDate`(:20-30)는 `toLocaleDateString`+replace 두 번이라 기기 로케일 구현에 기대는 취약한 방식. — `domain/dateLabel.ts`에 `shortDate(v, {year?, weekday?})`(localDay/parseServerTime 기반) 하나. — 효과 중간(시간대 버그가 여러 번 났던 영역이라 한 곳에 모으는 가치 큼) / 위험 작음.
6. `screens/community/hooks/usePostDetail.ts:111-118, 211-218` — **likes-count 받기가 두 번**(불러오기·토글 뒤), `send`(:44)는 매 렌더 새 함수, `loadAll`·`toggleLike`·`submitComment`도 매 렌더 새로 만들어 돌려줌(:232). 화면이 이 함수를 memo 자식에 넘기면 매번 다시 그림. — `fetchLikes(userId?)` 내부 함수 하나로, 반환 함수는 `useCallback`(상태는 ref로 이미 대부분 들고 있음). 233줄 훅이 조회수·글·댓글·좋아요를 다 하므로 `usePostLike`를 떼면 읽기 쉬움. — 효과 중간 / 위험 중간(경쟁 조건 방어 코드가 촘촘해 옮기다 깨질 수 있음 — 52회차 주석 그대로 옮길 것).
7. `screens/search/CategoryScreen.view.tsx:26-31` — **`CATS`(관광/맛집/카페/쇼핑 이름표)를 view가 정의하고 container가 view에서 import**(:10 of container). 이름은 `constants/placeCategories.ts`(CLAUDE.md '관광' 단일 출처)와 중복. — `PLACE_CATEGORY_LABEL`에서 만들어 constants에 두고 양쪽이 거기서 import. — 효과 작음~중간(이름 한 곳) / 위험 작음.
8. `screens/search/CategoryScreen.view.tsx:174-181` — 지도를 끌 때마다(region → clusters 재계산) **모든 핀에 새 `onPress` 화살표·새 `coordinate` 객체**를 만들고, `on` 계산이 핀마다 `c.items.some(key(x) === key(sel))`(핀 수 × 묶음 크기). `sel` 찾기(:140)도 매 렌더 `find`. — 고른 id를 문자열로 한 번 구해 비교, 클러스터 쪽은 `useMemo`로 `{key, coordinate, on}` 배열을 미리 만들고 `pressCluster`는 `useCallback(c => ...)` + 마커에 key만 넘기기. SettledMarker가 `changeKey`로 이미 비트맵을 아끼므로 남은 건 JS 쪽 비용. — 효과 중간(100곳+ 영역에서 끌기 버벅임 완화) / 위험 작음.
9. `screens/search/CategoryScreen.view.tsx:231` — `photoUrl(sel.thumbnail_url)`를 한 줄에서 두 번 부르고 `!`로 단언. :102,104,232 인라인 스타일 `{ gap: 8 }`·`{ gap: 4 }`·`{ flex:1, gap:4, padding:14 }`, :252 `fontSize: 11` 하드코딩(t8 등 토큰 있음), :145 `edgePadding` 숫자 객체를 누를 때마다 새로. — 변수 하나로, 스타일은 `s.`로 옮기고 숫자는 `ui.gutter`/spacing 토큰. — 효과 작음 / 위험 작음.
10. `screens/schedules/SchedulingScreen.container.tsx:159-163` — `categoryLabels`를 **매 렌더 새 객체로** 만들어 view에 넘김(→ 목록이 memo여도 늘 다시 그림), `useMemo([currentDay, categoryOf])`로. 같은 파일 `user`(:46) 안 씀, `useRoute<any>`·`as any` 두 곳(:30,41,176)은 `RouteProp<ScheduleStackParamList, ...>`로, `mapRef = useRef<any>`(:63)는 `MapView`로. 인라인 `onRetryLoad`/`onPressOtherCity`/`onClose`도 `useCallback`. — 효과 작음~중간 / 위험 작음.
11. `screens/community/PostSearchScreen.container.tsx:63-65` — "옛 서버가 q를 모르면 전체 글을 줌" 대비로 **클라이언트에서 한 번 더 거름**. 서버 q 검색(routes/community.js listPosts)이 이미 배포돼 있으면 이 필터는 서버가 찾은 결과(예: 서버가 띄어쓰기·초성 등을 더 넓게 찾게 바뀌면)를 몰래 지우는 이중 기준이 됨. — 서버 배포 확인 후 필터 삭제(또는 서버 응답에 플래그). 뷰의 `renderItem`(view :44)도 인라인 화살표라 `useCallback` 권장. — 효과 작음 / 위험 작음.
12. `screens/search/hooks/usePlaceDetail.ts:78-105` — youtuber_places 조회·변환이 `usePlaces.ts:39`와 따로(선택 칸 목록도 다름). 상세 화면은 `useCachedQuery`를 안 써서 목록 → 상세 → 뒤로 → 같은 상세 재진입 때마다 스피너(잠든 서버면 30~60초). — youtuber 변환은 `toPlaceDetail` 같은 함수로 hooks 밖에, 상세는 `useCachedQuery(\`place:${source}:${id}\`)`로 이전 값 즉시 표시 + 뒤에서 새로(loadedFor·seq 처리는 useCachedQuery가 대신). — 효과 중간(체감 속도) / 위험 중간(리뷰 작성·삭제 뒤 무효화 지점 챙겨야 함).

## 서버 경로·컨텍스트 최적화 제안 (2026-12-24 21:34 회차)

범위: 서버 `routes/places.js`·`routes/community.js`·`middlewares/optionalAuth.js`·`requireAuth.js`, 앱 `contexts/`(Auth·Trip·Community·Favorites), 일정 탭(`screens/schedules`). 버그 찾기가 아니라 속도·비용·중복·구조를 본 제안이다. 코드만 읽었고 실기기·tsc·실제 DB로는 확인하지 않았다.
뺀 것: 결재 대기 브랜치와 겹치는 곳(citypager-perf, hotpepper-memo, sign-cache=서명 주소 캐시, community-service=글 목록 주소 만들기·`Post` 변환, places-sort=지도 영역 정렬 인자), 그리고 12-23·24 절에 이미 있는 것(방문 장소 받기 세 벌, usePostDetail, CategoryScreen 핀, SchedulingScreen categoryLabels).
크기는 작음/중간/큼. 10건 모두 **화면은 바뀌지 않는다**(같은 화면이 더 빨리 뜨거나 덜 다시 그려질 뿐).

1. `../TripJapan_Server/middlewares/optionalAuth.js:17` · `middlewares/requireAuth.js:22-26` — **로그인한 사람의 요청이 오면 읽기든 쓰기든 매번 `users` 행 전체(`select("*")`)를 한 번 더 읽는다**(탈퇴한 계정 막기). 12-17에 requireAuth를 두고 낸 제안인데, 12-23 `sessionFetch` 전환 뒤로는 니루톡 목록·인기글·글 상세·댓글·장소 상세·프로필 같은 **모든 읽기**도 토큰을 보내서 optionalAuth가 같은 조회를 한다. 글 상세 화면 하나에 요청이 3~4개(상세·댓글·좋아요 수·조회수)라 화면 하나마다 Render↔Supabase 왕복이 3~4번 늘고, 이메일·전화까지 담긴 행 전체를 읽는다. — 두 미들웨어가 같이 쓰는 `isActiveUser(userId)` 헬퍼를 두고 60초 메모리 캐시(Map, 크기 상한), 탈퇴할 때(`utils/withdrawUser.js`) 캐시에서 지운다. `deleted_at` 열이 이미 운영 DB에 있다면 `select("id, deleted_at")`로 줄인다. — 영향: 중간(로그인 사용자의 모든 요청이 수십 ms씩 빨라짐, DB 호출이 줄어듦) / 크기: 작음.

2. `../TripJapan_Server/routes/community.js:19-74` `attachTripReviewData` · `:173-174` — **여행후기 글마다 조회를 차례로 3번 한다**(trip_days → schedules → place_reviews). 12-02 #12에서 지적한 것 가운데 글 수 상한(pageParams)은 고쳤지만 N+1은 그대로 남았다. 목록 한 쪽(20개)에 후기 글이 10개면 왕복이 30번이고, 인기글·글 상세도 같은 함수를 쓴다. 또 `listPosts`는 서로 상관없는 `attachTripReviewData`와 `attachAuthorBadges`(trips 조회)를 하나씩 기다린다. — 묶어서 3번만 조회한다: `trip_days.in("trip_id", tripIds)` → `schedules.in("trip_day_id", dayIds)` → `place_reviews.in("user_id", userIds).in("place_id", placeIds)`. 그다음 메모리에서 글별로 나눈다(글의 user_id와 그 여행의 place_id가 둘 다 맞는 것만). 뱃지와 후기 붙이기는 `Promise.all`로 함께 돌린다. — 영향: 작음(지금 글 15개) → 후기 글이 늘면 니루톡 첫 화면이 느려지는 주원인이 됨 / 크기: 작음.

3. `../TripJapan_Server/routes/places.js:536-593` `GET /places/:id` — **장소 상세가 장소 → 리뷰 → 사진을 차례로 3번 조회한다**(서로 상관없음). 리뷰는 개수 제한 없이 전부 읽고, 장소는 `select("*")`로 읽은 뒤 `extra.osm`(순서 점수용 OSM 태그)을 응답에서 다시 지운다. — 장소·리뷰·`place_images`를 `Promise.all`로 함께 받고 장소가 없으면 404를 낸다. 장소는 앱 상세가 쓰는 열만 고른다(`extra->osm` 제외). 리뷰는 `.limit(50)`으로 받고, 평균 별점은 받은 리뷰가 아니라 전체 기준으로 내야 하니 `getAvgRatingMap([id])`를 같은 `Promise.all`에 넣는다. — 영향: 작음~중간(상세를 열 때마다 왕복 2번이 줄어듦, 리뷰 많은 곳의 응답 크기 상한) / 크기: 작음.

4. `../TripJapan_Server/routes/places.js:148-215, 250-277, 282-290` `GET /places` — **같은 조건과 같은 열 목록이 네 벌이고, 별점 조회도 두 번 한다**. (a) `LIST_SELECT` 상수를 만들어 두고도 `:150-166`·`:252`·`:272`에 같은 열을 다시 적었다. (b) 종류·검색어·지역 필터가 `query` 본체(`:193-215`), `sameFilters`(`:185-191`), 띄어쓰기 재검색 `q2`(`:259-261`)에 따로 있다. 목록(페이지) 모드에서는 `:148-215`에서 만든 `query`를 아예 안 쓴다(tieredPage가 sameFilters로 새로 만듦). (c) 지도 영역 조회에서 `ratingsOf(pool)`(`:282`)로 받은 별점을 버리고 `:290`에서 `getAvgRatingMap`으로 같은 표를 다시 읽는다(data ⊂ pool). — 열은 `LIST_SELECT` 하나만 쓴다. 필터는 `sameFilters`만 남기고 `query`는 inBounds일 때만 만든다. 별점은 순위 매길 때 받은 맵을 응답에도 쓴다(목록 모드 `:287`도 같음). places-sort가 같은 구간을 고치므로 **그 브랜치를 합친 뒤에** 작업한다. — 영향: 작음(지도 영역 조회마다 최대 300개 id IN 조회 한 번 줄어듦, 필터를 한 곳만 고치면 됨) / 크기: 작음~중간.

5. `../TripJapan_Server/supabase/migrations/` — **13만 행 `places`를 거르는 조건에 맞는 색인이 마이그레이션에 없다**(있는 것은 `name`·`name_ko` trgm과 시설 전용 부분 색인뿐). 목록 요청마다 `region`이 `address.ilike.%도쿄%` 3개 OR 좌표 상자로 걸리는데, `address`에 trgm 색인이 없고 일반 장소의 `latitude/longitude`에도 색인이 없다. OR 안에 색인 없는 조건이 하나라도 있으면 Postgres는 표 전체를 훑기 쉽다. tieredPage는 한 요청에 묶음 조회를 최대 3번(+count)까지 하고, 검색어가 있으면 `description.ilike`까지 붙는다. 지도 영역 조회도 좌표 상자다. 함께 쓰이는 `place_reviews(place_id)`, `likes(post_id)`, `comments(post_id)`, `trip_days(trip_id)` 색인도 마이그레이션에 없다(likes·comments는 목록마다 `count` 집계를 함). — 먼저 Supabase SQL에서 `select indexname, indexdef from pg_indexes where tablename in ('places','place_reviews','likes','comments','trip_days')`와 대표 요청의 `explain analyze`로 실제 상태를 확인한다(대시보드에서 따로 만들었을 수 있음). 없으면 `places (latitude, longitude)` btree, `places using gin (address gin_trgm_ops)`, `place_reviews (place_id) where is_hidden = false`, `comments (post_id)`, `likes (post_id, user_id)` unique(12-02 #8의 중복 좋아요도 같이 막힘), `trip_days (trip_id)`를 마이그레이션으로 추가한다. — 영향: 중간~큼(확인 전이라 추정. 둘러보기 목록·지도가 잠든 서버가 아닐 때도 느리면 이게 원인일 가능성이 큼) / 크기: 작음(SQL), 확인 필요.

6. `contexts/TripContext.tsx:535-555` · `contexts/AuthContext.tsx:256` — **TripContext의 value가 렌더마다 새 객체이고, 함수 12개(createTrip·addSchedule·reorderSchedules·deleteTrip …)도 렌더마다 새로 만든다**. useTrip을 쓰는 16곳 가운데 7곳(SearchHub·Favorites·AnimePilgrimageDetail·Weather·TravelAlert·useExploreCity 등)은 `activeTrip`만 읽는데도, 일정 한 칸 추가·순서 끌기·로딩 상태 변경 때마다 스택에 남아 있는 그 화면들까지 전부 다시 그린다. AuthContext value도 인라인이고 `refreshAccessToken`이 렌더마다 새로 만들어진다(`:60`). 그래서 Auth가 바뀌면 Trip·Favorites Provider까지 따라서 새 value를 낸다. — 함수는 이미 ref(tokenRef·schedulesRef·activeTripRef)로 최신값을 읽고 있으니 `useCallback(…, [])`로 감싸도 동작이 같다. value는 `useMemo`로 감싼다. 한 단계 더 가려면 데이터 context(trips·activeTrip·tripDays·schedules·상태)와 동작 context(함수들)를 둘로 나누거나, `activeTrip`만 쓰는 곳용 작은 context를 둔다. Auth도 `refreshAccessToken`·login·logout을 useCallback으로 감싸고 value를 useMemo로 감싼다. — 영향: 중간(일정 편집·드래그 중 버벅임과 배터리, 특히 탭 여러 개가 열린 상태) / 크기: 중간(나누기까지 하면), useMemo·useCallback만 하면 작음.

7. `contexts/CommunityContext.tsx:293-308`(그리고 `:167, :224, :264, :267-291`) — **value를 useMemo로 감쌌지만 함수 13개 가운데 11개가 `stateByCategory`에 걸려 있어 메모가 사실상 효과가 없다**. 게시판 하나의 `loading`만 바뀌어도 홈 니루톡 미리보기·글쓰기·후기 쓰기 등 useCommunity를 쓰는 곳이 전부 다시 그려진다. 그래서 쓰는 쪽이 함수가 바뀌는 걸 피하려고 "최신 함수를 ref에 담는" 우회를 세 군데에 각자 넣어 두었다(`CommunityScreen.container.tsx:32-33`, `BoardScreen.container.tsx:26-27`, `home/components/sections/shared.tsx:77-78`). — `stateRef.current = stateByCategory`로 두고 fetchPostsIfNeeded·loadMorePosts·markAllStale·findPost는 ref를 읽게 해서 `[]` 의존성으로 고정한다. 게시판별 값(posts·loading·hasMore·error)은 `useCommunityBoard(category)` 훅 하나로 돌려준다(getter 6개 대신). 그러면 세 군데 우회 코드를 지울 수 있다. `buildUrl`·`mapPosts`는 community-service 브랜치 몫이라 건드리지 않는다. — 영향: 작음~중간(니루톡 스크롤·더 보기 중 다른 화면이 다시 그려지지 않음, 우회 코드 세 벌이 사라짐) / 크기: 중간.

8. `contexts/FavoritesContext.tsx:152-155, 169-202` — **`isFavorite`가 부를 때마다 `favorites.some(...)`으로 목록 전체를 훑는다**. 그런데 행마다 여러 번 부른다: `FacilityScreen.view.tsx:223` 2번, `AnimePilgrimageDetailScreen.tsx:224-249` 3~5번, `components/SaveButton.tsx:13` 1번. 성지 300곳 × 저장 100곳이면 한 번 그릴 때 수만 번 비교한다. `toggleFavorite`도 `favorites`에 걸려 있어 하트 하나를 누르면 모든 SaveButton이 새 함수를 받는다. — `const ids = useMemo(() => new Set(favorites.map(f => f.id)), [favorites])`로 집합을 만들고 `isFavorite = id => ids.has(id)`로 바꾼다. toggleFavorite·addFavorites·removeFavorites는 `favoritesRef`를 읽게 해서 의존성에서 favorites를 뺀다. — 영향: 작음(긴 목록에서만 체감) / 크기: 작음.

9. `contexts/TripContext.tsx:3, 89-101` · `utils/fetchTimeout.ts:1, 30-31` · `package.json:40` — **앱에서 axios를 쓰는 곳은 TripContext 하나뿐이다**(fetchTimeout의 axios 줄은 TripContext 때문에 있음). 그 때문에 401이면 갱신하고 다시 보내는 규칙이 `utils/authFetch.ts`와 TripContext `withAuth`에 두 벌로 따로 있다(authFetch 주석에도 "TripContext의 withAuth와 같은 규칙"이라고 적혀 있음). 시간 제한도 fetch 쪽(전역 90초)과 axios 기본값으로 나뉘어 있다. — TripContext의 `axios.get/post/patch/delete`를 `authFetch(url, init, {token}, refreshAccessToken)` + `res.ok` 확인으로 바꾼다. 그다음 `e.response.status`를 쓰는 곳(`markAuth`·`isRetryable`·deleteSchedule 404 처리)은 `HttpError{status}`를 던지게 맞춘다. axios 의존성과 fetchTimeout의 axios 부분을 지운다(번들에서 axios 약 30KB 축소). 30차의 "일정 쓰기 timeout 15초" 제안도 이때 쓰기 요청에만 `AbortSignal`로 같이 넣으면 된다. — 영향: 작음~중간(규칙 한 곳, 번들 축소) / 크기: 중간(오류 모양을 바꾸는 곳이 6~7군데라 회귀 테스트 필요).

10. `screens/schedules/TripEditScreen.container.tsx:22, 95-97` · `screens/schedules/PastTripScreen.tsx:22, 56-59` · `SchedulingScreen.container.tsx:20` · `TripEditScreen.view.tsx:18` — **`domain/schedule.ts`에 `groupSchedulesByDay`·`DaySchedule`가 있는데도**, 일정 편집과 지난 여행은 같은 묶기(`filter(trip_day_id) + sort(sortSchedules)`)를 직접 다시 쓴다. `DaySchedule` 타입은 다섯 곳에 따로 정의돼 있다(일정 화면만 domain 함수를 씀). CLAUDE.md "화면에 로직 중복 금지"에 어긋나고, 2026-11-26 "드래그 순서 초기화" 같은 정렬 규칙이 바뀔 때 한 곳이 빠질 수 있다. — 두 화면 모두 `groupSchedulesByDay(tripDays, schedules)`를 쓰고, 타입은 `import type { DaySchedule } from "@/domain/schedule"` 하나로 모은다. 홈의 오늘 일정(`HomeScreen.container.tsx:40`)도 `groupSchedulesByDay`에서 오늘 칸을 꺼내거나 `schedulesOfDay(dayId, schedules)` 함수를 domain에 하나 더 둔다. — 영향: 작음(유지보수) / 크기: 작음.

덤(작음): `routes/places.js:390-429` `/places/facilities/kinds`는 종류 3개 × (전체 1 + 도시 16) = **51번 count 조회**를 하고 캐시는 5분이다. 서버가 깨어날 때마다 첫 코인락커 화면이 이걸 기다린다. 시설 데이터는 CSV 임포트 때만 바뀌므로 TTL을 6~24시간으로 늘리거나, `source=facility` 행의 `category, latitude, longitude`를 한 번만 받아 메모리에서 센다.
문제없던 것: 일정 탭의 목록들(하루 일정·지난 여행·여행 기록)은 ScrollView + map인데, 하루 일정이 수십 개 안쪽이라 FlatList로 바꿀 필요가 없다(끌어 옮기기 목록은 전부 그려져 있어야 함). `/places/search`는 10개 상한이 있다. 인기글은 300개만 가볍게 읽은 뒤 상위만 다시 읽는다. 좋아요·신고는 중복을 확인한다. ToastContext value는 이미 메모돼 있다(12-02 #7 반영됨). Favorites 받기는 늦은 응답을 버린다(alive).

## 니루톡·일정 최적화 제안 (2026-12-25 06:34 KST 회차)

범위: origin/master afc2753의 `screens/community/**`·`screens/schedules/**`. 위 '일정·타비톡(12-02)', '일정·타비톡 부품', '12-23 이후 합친 코드 최적화 제안', '디자인 깎기 합친 뒤 화면들', '서버 경로·컨텍스트' 절에 이미 있는 것(방문 장소 훅 세 벌, toPost 복붙, HotPosts·여행후기 container/view, M.D 날짜 7곳, usePostDetail 좋아요 두 번, categoryLabels 매 렌더, PostSearch renderItem, 댓글 ScrollView, 끌기 목록 재렌더)은 뺐다. 코드만 읽음(node_modules 없어 tsc·eslint 안 돌림, 실기기 확인 없음). 버그 찾기가 아니라 속도·데이터·정리 제안. 위에서부터 우선순위.

1. `screens/schedules/hooks/useScheduleCategories.ts:16-26` · `TripEditScreen.container.tsx:25-35` — **일정 한 줄의 '관광' 글자 하나를 위해 장소마다 `/places/:id` 상세를 통째로 받음**. 하루 8곳이면 요청 8개, 잠든 서버(30~60초)면 일정 탭 첫 화면에서 8개가 같이 기다림. 일정 편집의 `fillCoords`도 같은 상세를 따로 받고 캐시를 나눠 쓰지 않음. — 서버 `/trips/:id/full`의 schedules에 `place_category`(places 조인)를 붙이면 앱 요청이 0개. 서버를 못 바꾸면 `/places?ids=1,2,3&fields=id,category,latitude,longitude` 한 번에 받기 + 두 곳이 같은 모듈 캐시(`services/placeBrief.ts`)를 씀. — 효과 큼(일정 탭 요청 수·콜드스타트 체감) / 위험 작음(서버 응답에 칸 추가라 옛 앱도 그대로).
2. `screens/community/CommunityScreen.container.tsx:53-54` → `CommunityScreen.view.tsx:163-167` — **사진 탭 `posts`를 렌더마다 `raw.filter(...)`로 새 배열로 만들어서 view의 `useMemo([photo, posts, onPressPost])`가 매번 깨짐** → 사진 6장 덩어리(ExploreBlock)와 `onPress` 화살표가 렌더마다 전부 새로 만들어짐(새로고침 표시·더 보기 로딩 값만 바뀌어도). 주석 "사진 탭 덩어리(memo)가 다시 만들어지지 않게"(:71)의 의도가 실제로는 안 지켜짐. 같은 곳 `onLoadMore`·`onRetryMore`·`onPressAuthor`·`onPressBoard`·`onPressSearch`·`onPressWrite`·`onChangeTab`(:63, 85-94)도 렌더마다 새 함수. — `const posts = useMemo(() => tab === "photo" ? raw.filter(...) : raw, [tab, raw])`, 나머지는 `useCallback`. — 효과 중간(사진 탭 스크롤·더 보기 때 버벅임) / 위험 작음.
3. `screens/community/CommunityScreen.view.tsx:66, 190-196` · `BoardScreen.view.tsx:134` · `MyPostsScreen.view.tsx:268` — **글 한 줄 `FeedRow`가 memo가 아니고, 줄마다 `onPress={() => onPressPost(item.id)}` 새 함수**. 메인 피드는 `renderItem` 자체도 렌더마다 새로 만듦(사진 탭 `renderBlock`만 useCallback). 한 쪽을 더 받을 때마다 이미 그린 30~60줄이 전부 다시 그려지고, 줄 안에서 `place_reviews` 평균·`timeAgo`도 다시 계산. — `FeedRow = memo(({ post, onPressPost, showBoard }) => …)`로 id를 안에서 넘기고, 세 화면의 `renderItem`을 `useCallback`. 띠배너 자리(:194)는 `index`만 보므로 그대로 둬도 됨. — 효과 중간(글 목록 세 곳이 한 번에) / 위험 작음.
4. `screens/schedules/components/ScheduleMap.tsx:27-36, 74-75` — **지도가 뜰 때마다 위치 권한을 묻고 GPS를 한 번 켬**. 받은 `userLocation`은 `initialRegion`에서 '일정 없음 + 도시 없음'일 때만 쓰는데, 부르는 두 곳(ScheduleViews `TripMap`, PastTripScreen)은 늘 `city`를 넘겨서 사실상 안 쓰임. 마운트 때 한 번이지만 지난 여행을 열 때마다 GPS가 켜지고(배터리), 처음 쓰는 사람은 일정 탭에서 이유 없이 위치 권한 창을 봄. 파란 점은 `showsUserLocation`이 따로 처리. — effect와 `userLocation` 상태 삭제, 도시 없을 땐 바로 `cityRegion(DEFAULT_CITY)`. — 효과 중간(배터리·권한 창 한 번 줄임) / 위험 작음(권한을 다른 화면에서 먼저 받는지 확인 — 없으면 `showsUserLocation`이 권한 없이 조용히 점을 안 그림).
5. `screens/community/ProfileScreen.view.tsx:108-116` · `hooks/useProfile.ts:36` — **프로필 사진 칸이 최대 60장을 ScrollView + map으로 한꺼번에 그림**, `Image source={{ uri }}`라 다른 목록이 쓰는 `imgSrc`(캐시·헤더 처리)도 안 거침. 원본 크기 업로드 문제(12-23 절 2번)와 겹쳐 사진 많은 사람 프로필을 열면 수십 MB를 한 번에 받음. — 처음엔 12장(3×4)만 + "사진 더 보기"는 사진 피드처럼 `ExploreGrid`/`FlatList numColumns=3`로, `imgSrc` 사용, `onPress`는 id를 받는 함수 하나. — 효과 중간(데이터·메모리) / 위험 작음.
6. `screens/community/hooks/useMyPosts.ts:27-32` · `MyPostsScreen.container.tsx:22-31` — **'내 글'에 돌아올 때마다 100개씩 최대 10쪽을 차례로 다시 받음**(한 쪽 끝나야 다음 쪽). 글이 300개면 포커스마다 요청 3번이 줄지어, 잠든 서버면 그만큼 기다림. 이유는 "지우거나 고친 뒤 목록이 옛것"이었음. — 첫 쪽(30개) + `onEndReached` 더 보기로 바꾸고, 돌아올 땐 첫 쪽만 다시. 더 좋게는 글 상세의 지우기·고치기가 이미 CommunityContext에 알리므로(`removePost`·`markAllStale`) 내 글도 그걸 구독해 다시 받지 않음. '반응 많은 순'은 받은 것 안에서만 정렬한다고 한 줄 안내 또는 서버 정렬 파라미터. — 효과 중간 / 위험 중간(정렬 기준이 '전체'에서 '받은 것'으로 바뀜 — 사용자 결정 한 줄 필요).
7. `screens/community/redesign/TaviTalkPostDetailView.tsx:61-75, 80-86` · `screens/home/components/sections/shared.ts:88-99` · `components/express/index.tsx:28` — **'n분 전' 함수가 두 벌**(상세는 `formatRelativeDate`, 목록은 홈 폴더의 `timeAgo`). 차이는 '어제' 한 줄뿐이라 같은 글이 목록에선 "어제", 상세에선 "25.12.24"로 보임. 니루톡 목록(CommunityScreen.view:13)은 이걸 **홈 화면 폴더에서** import(화면끼리 의존). 아바타도 상세의 자체 `Avatar`(실패 시 회색 원)와 `express` `Avatar`(사람 아이콘) 두 벌. — `domain/timeAgo.ts`(parseServerTime 기반, 순수 함수 + 테스트)로 옮겨 두 곳이 같이 쓰고, 아바타는 express 하나에 `onError` 처리를 합침. — 효과 중간(표기 일관·화면 간 의존 제거) / 위험 작음.
8. `screens/schedules/components/ScheduleViews.tsx:71, 78-83, 76` — **Day 목록에서 줄마다 `findIndex`를 두 번**(핀 번호 `pinNumber`는 지도 핀마다 `list.findIndex`, 이동 구간 `seg`는 줄마다 `mapSchedules.findIndex`) → 줄 수의 제곱. `pinNumber`는 렌더마다 새 함수라 `ScheduleMap`에 넘기는 `numberOf`도 매번 바뀜, `ideas`(가볼 곳 8개 거르기, 정규식 `hasJapanese`)도 렌더마다. 지금 하루 10곳 안팎이라 체감은 작지만 Day 칩을 누를 때마다 전부 다시. — `useMemo`로 `id → 목록 번호`, `id → 지도 칸` Map을 한 번 만들고, `ideas`는 `useMemo([places])`. PastTripScreen의 `dayNumber`(:102-106)가 이미 이 방식이라 그걸 따라 하면 됨. — 효과 작음 / 위험 작음.
9. `screens/schedules/PastTripScreen.tsx:40-62` — **지난 여행 상세 `/trips/:id/full`을 맨 fetch + 헤더 직접**으로 받음. 같은 요청을 TripContext(`contexts/TripContext.tsx:195`, axios)도 들고 있고, 401 때 토큰 갱신·재시도가 없음(주석의 '시작 때 만료 토큰' 경쟁을 요청 번호로만 막음). 다른 니루톡 화면은 이미 `sessionFetch`/`authFetch`로 옮김. — `sessionFetch`로 바꾸고(요청 번호는 유지), 응답 → `groupSchedulesByDay`는 TripContext와 같은 `services/trips.ts` `getTripFull(id)` 하나로. — 효과 중간(인증 방식이 바뀌어도 한 곳) / 위험 작음.
10. `screens/schedules/PastTripScreen.tsx:86-93, 170, 210-256` · `TripHistoryScreen.container.tsx:24-27` — **'n박 n+1일' 계산이 두 곳에 복붙**(지난 여행은 "3박4일", 여행기록은 "3박 4일"로 띄어쓰기도 다름). 같은 화면 `getScheduleSubtitle(s)`를 줄마다 두 번 부름(:170), 스타일은 `fontSize: 14/12`·`fontWeight: "700"`·`gap: 12`·`height: 32` 숫자가 그대로(디자인 깎기 루프에서 빠진 옛 화면 — 번호 원도 일정 탭은 먹색인데 여기만 빨강 `colors.primary`). — `domain/tripPhase.ts`에 `nightsLabel(start, end)` 하나(띄어쓰기 하나로 통일), subtitle은 변수 하나, 스타일은 `type.t6/t7`·spacing 토큰으로. — 효과 작음 / 위험 작음(글자 모양이 조금 바뀜 → 스크린샷 확인).
11. 안 쓰는 import·스타일(지워도 되는 것만) — `screens/schedules/components/ScheduleMap.tsx:2-4` `View`·`Text`·`Marker`·`PROVIDER_GOOGLE`, 같은 파일 `styles.numDot`·`numDotText`(:107-119, 어디서도 안 씀, `fontSize: 11` 하드코딩 포함) / `MyPostsScreen.view.tsx:3,7` `Text`·`t` / `redesign/TaviTalkPostDetailContainer.tsx:2` `Alert` / `TripReviewComposeScreen.tsx:1` `useEffect` / `PastTripScreen.tsx:6` `Ionicons`. — 지움. — 효과 작음 / 위험 없음.
12. `screens/community/CommunityScreen.view.tsx:113-116` · `PostCreateScreen.view.tsx:12-13` · `hooks/useEventBoards.ts:19-35` — **게시판 순서 배열이 두 벌**(`ORDER_C`·`BOARD_ORDER`, 내용 같음)이고 메인 피드는 칩 줄을 그릴 때마다 `BOARDS.find` + `!` 단언. 이벤트 게시판은 모듈 캐시가 있는데도 니루톡 탭이 마운트될 때마다 다시 받음(캐시 시간 없음). — `utils/postSelectors.ts`에 `BOARDS_IN_ORDER` 하나(모듈에서 한 번 계산)를 두고 두 화면이 씀. 이벤트는 받은 시각을 같이 저장해 10분 안이면 다시 안 받음. — 효과 작음 / 위험 없음.

명백한 버그 메모(고치지 않음): 없음. `useEventBoards.ts:40` `eventUntil`·`eventDday`가 폰 시간대 기준인 것은 주석에 이미 적혀 있음.
문제없던 것: 인증이 필요한 니루톡 요청(글쓰기·댓글·좋아요·신고)은 모두 authFetch/sessionFetch. 일정 탭 하루 목록·여행기록·도시 고르기의 ScrollView + map은 개수가 작아 FlatList가 필요 없음(위 '서버 경로' 절과 같은 판단). usePlaceSearch는 0.3초 모으기·요청 번호로 늦은 결과를 버림. TimeWheelPicker는 이미 FlatList.

## 오늘·내 정보 최적화 제안 (2026-12-25 06:34 KST 회차)

범위: origin/master 2666d13의 `screens/home/**`(오늘 탭·번역·날씨·환율·여행 경보·리뷰 쓰기)·`screens/settings/**`(내 정보). 위 '홈(12-02)', '설정·번역·홈 상세 화면', '설정 하위·날씨·환율…', '12-23 이후 합친 코드', '디자인 깎기 합친 뒤', '서버 경로·컨텍스트', '니루톡·일정' 절에 이미 있는 것(getTripPhase 두 번, 시안 시절 `PlaceThumb`·`PLACE_CATEGORY_ICON`·`timeAgo` 위치, 환율 캐시, 업로드 세 벌 합치기·원본 크기, 서명 주소 캐시, TripContext·CommunityContext value 재렌더, `schedulesOfDay`, 안 쓰는 import 목록(504행), 번역 화면 고정 폭·Clipboard)은 뺐다. 코드만 읽음(node_modules 없어 tsc·eslint 안 돌림, 실기기 확인 없음). 버그 찾기가 아니라 속도·데이터·정리 제안. 위에서부터 우선순위.

1. `screens/home/HomeScreen.view.tsx:82-83` · `components/sections/shared.tsx:37-69, 71-85` — **view가 데이터 훅(`useTaviPick`·`useLatestTalk`)을 직접 부름**(container/view 규칙 위반). `useLatestTalk`가 CommunityContext를 구독하므로 니루톡 어느 게시판의 `loading`만 바뀌어도 오늘 화면 전체(주인공 사진·2×2 칸·가볼 곳 16칸)가 다시 그려지고, view를 `memo`로 감쌀 수도 없음. 장소 열기도 두 벌(`shared.tsx:56` `openPlace`와 `HomeScreen.container.tsx:91-93` `onPressPlace`, 내용 같음). — 두 훅을 container로 올려 `tiles`·`photos`·`onPressPlace` 하나를 props로 넘기고 view는 `React.memo`. 훅 파일은 `screens/home/hooks/`로(12-02 3번과 같이 하면 한 번에). — 효과 중간(니루톡 쪽 상태 변화에 오늘 화면이 따라 그려지지 않음) / 위험 작음(`__tests__/screens/HomeScreen.view.test.tsx:18`의 훅 목(mock)을 props로 바꿔야 함).
2. `screens/home/HomeScreen.view.tsx:84-95` · `hooks/useYoutuberPicks.ts:21-25` · `shared.tsx:41-43` — **"일본어 이름 빼기 + 사진 있는 곳 먼저 + 앞에서 n개" 거르기가 두 벌이고, 오늘 화면은 렌더마다 다시 함**. 가볼 곳은 `photoFirst`(사진 먼저 정렬)를 한 결과를 view에서 `photoUrl`로 또 정렬(비교마다 `photoUrl` 2번 + `hasJapanese` 정규식), `eats`·`sees`·`photos`도 렌더마다 새 배열. — `domain/placePick.ts`(또는 utils)에 `displayablePlaces(list, n)` 순수 함수 하나 두고 두 곳이 같이 씀(테스트 붙이기 쉬움). 1번처럼 container로 올리면서 `useMemo([places])`·`useMemo([posts])`. — 효과 중간(정렬 규칙 한 곳, 렌더 비용 감소) / 위험 작음.
3. `screens/home/HomeScreen.container.tsx:39-57, 64-93` — **렌더마다 `filledDays`를 `tripDays.filter(d => schedules.some(...))`(날 수 × 일정 수)로, 오늘 칸을 `find`로 다시 구하고, 핸들러 16개가 전부 인라인 화살표**. TripContext가 일정 한 칸만 바뀌어도(서버 경로 6번) 오늘 화면이 새 props를 받음. — `filledDays`는 `useMemo(() => new Set(schedules.map(s => s.trip_day_id)), [schedules])`로 집합 한 번, `todaySchedules`도 `useMemo([tripDays, schedules, todayStr])`, 핸들러는 `useCallback`(1번 memo와 같이 해야 효과). — 효과 작음~중간 / 위험 작음.
4. `screens/home/hooks/useWeather.ts:36-46` · `WeatherDetailScreen.container.tsx:13-16, 35-67` — **오늘 탭에서 날씨 칸을 눌러 들어가면 같은 도시 날씨를 서버 `/weather`에 또 물음**(캐시 없음). 환율은 모듈 캐시 + 받는 중 요청 같이 기다리기가 있는데(`useExchangeRate.ts:19-31`) 날씨는 없음 → 잠든 서버면 상세에서 30~60초를 다시 기다림. 도시도 홈은 TripCity 키, 상세는 한국어 이름(`CITY_COORDS`가 `label.ko` 키)으로 주고받아 이름 ↔ 키를 왕복 변환. — `utils/weatherApi.ts`에 (좌표+요청 칸) 키 30분 캐시 + inflight를 두고, 상세는 `current`가 이미 있으면 바로 그림. 이동 파라미터는 TripCity 키로. — 효과 중간(콜드스타트 때 체감) / 위험 작음.
5. `screens/settings/hooks/useProfileUpload.ts:11, 20-24` — **프로필 사진 업로드가 AsyncStorage 토큰을 직접 읽어 맨 fetch로 보냄**. 토큰 갱신·401 재시도가 없어 7일 지난 토큰이면 "업로드 URL 발급 실패: 401"로 끝남(서버가 인증을 필수로 바꾸는 날 바로 드러남, 주석 :17-18). 글쓰기·리뷰는 이미 authFetch/sessionFetch 쪽. — `send: sessionFetch`(또는 container에서 `refreshAccessToken`을 받아 `authFetch`)로 바꾸고 AsyncStorage 직접 읽기 삭제. — 효과 중간(서버 인증 필수 전환 준비) / 위험 작음.
6. `screens/home/translation/TextTranslationScreen.container.tsx:19-20, 55-66` · `ImageTranslationScreen.tsx:17-18, 79-81` · `VoiceTranslationScreen.tsx:42-43, 148-171` — **번역 요청 4곳이 `authHeader`를 손으로 만들고, 401이면 "앱을 다시 켜서 로그인" 안내만**(갱신 재시도 없음). 그런데 서버 `/translate`는 인증 미들웨어가 없어(`server.js:65`, `routes/translation.js:22`) 지금은 헤더가 의미 없고, 401 문구도 실제로는 나오지 않음. 오류 문구 고르기(401/429/기타)도 화면마다 따로. — `services/translate.ts`에 `translateText`·`translateImage`·`speechToText`(sessionFetch + 오류 문구 한 곳) 두고 세 화면이 씀. 서버에서 인증을 켤지(요청 제한용)는 따로 결정. — 효과 중간(번역 세 화면 규칙 한 곳) / 위험 작음.
7. `screens/home/hooks/useReviewWrite.ts:48-70` — **내 리뷰가 있는지 보려고 `/places/:id` 상세를 통째로 받음**(장소 행 전체 + 리뷰 전부 + 사진, 서버 경로 3번처럼 리뷰 개수 제한 없음). 맨 fetch라 토큰도 안 보냄. 리뷰 쓰기는 보통 장소 상세에서 들어오는데 그 화면이 이미 같은 데이터를 가지고 있음. — 상세에서 들어올 땐 `existingReview`(또는 "없음")를 항상 넘겨 요청 생략, 지난 여행에서 들어올 때만 서버 `GET /places/:id/reviews/mine`(작은 응답) 사용. — 효과 작음~중간(리뷰 많은 곳에서 응답 크기) / 위험 작음.
8. `screens/home/HomeScreen.view.tsx:32-35` · `homeShared.ts:63-66` — **"00:00이면 시간 없음" 규칙이 두 벌**(`hhmm`은 "" 반환, `scheduleTime`은 null 반환). 같은 화면 안에서 주인공 카드는 `scheduleTime`, 첫날 일정·첫 일정 알약은 `hhmm`을 씀. — `scheduleTime` 하나로(`?? ""`), 가능하면 `domain/schedule.ts`로 옮겨 일정 탭 시간 표시와 같이. — 효과 작음 / 위험 없음.
9. `screens/settings/NoticeScreen.tsx:57-83` · `NoticeDetailScreen.tsx:30-50` — **공지 목록은 화면을 떠난 뒤에도 상태를 바꾸고 토스트를 띄울 수 있음**(`reqId`는 겹친 요청만 막고 언마운트는 안 막음 → 당겨서 새로고침 후 바로 뒤로 가면 다른 화면 위에 "새로 불러오지 못했어요"). 상세는 열 때마다 `/notices/:id`를 다시 받음(목록 API가 `content`를 안 줘서 필요하지만 캐시 없음). — 언마운트 때 `reqId.current++`로 늦은 응답 버림, 상세 본문은 모듈 `Map<id, content>` 캐시. — 효과 작음 / 위험 없음.
10. `screens/settings/NotificationSettingsScreen.tsx:4, 7, 74-82, 89-96` — 같은 `@/components/kit`에서 `type`을 두 번(`type as kitType`, `type`) 가져와 한 화면에 두 이름이 섞임(NoticeDetailScreen.tsx:4도 `kitType`). `checkOs`의 의존성에 `refreshAccessToken`이 빠짐(안에서 씀), 저장값 읽기(`AsyncStorage.getItem().then(setSettings)`)는 떠난 뒤에도 setState. — `type` 하나로 통일, 의존성 추가(Auth의 함수가 안정되면 같이 해결 — 서버 경로 6번), 읽기에 alive. — 효과 작음 / 위험 없음.
11. 하드코딩 색·숫자(토큰 미사용) — `ReviewWriteScreen.tsx:101` `"#FFFFFF"`, `:147` `rgba(0,0,0,0.55)`·`borderRadius: 11`·`22`, `:50` `56 + insets.top`(SubTop 높이 토큰과 따로) / `VoiceTranslationScreen.tsx:267-268, 279, 310, 326-327` `fontSize 18·12·14`·`fontWeight` 직접(같은 스타일 두 줄 `titleLine1/2`가 똑같음) / `translation/components/LanguageBar.tsx:34, 44-47` `fontSize: 16`·`48` / `TravelAlertDetailScreen.tsx:141` `borderRadius: 24`(→ `corner.full`) / `HomeScreen.view.tsx:67` `outerStyle={{ flex: 1 }}` 인라인(칸 6개가 렌더마다 새 객체), `:337` `width: 48`, `:347` `width: 200`. 그리고 영사콜센터 번호가 `TravelAlertDetailScreen.tsx:24`와 EmergencyContactsScreen에 따로("같은 번호" 주석) → `constants/emergency.ts` 하나. — 색은 `colors.surface`·scrim 계열 토큰(0.55는 없어 추가 필요), 글자는 `type.t*`, 크기는 spacing/`iconSize`/`corner` 토큰으로. — 효과 작음 / 위험 작음(음성 번역·리뷰 쓰기 글자 모양이 조금 바뀜 → 스크린샷 확인).

명백한 버그 메모(고치지 않음): `useReviewWrite.ts:57` 7일 수정 기한을 `new Date(mine.created_at)`로 계산 — 서버 시각이 시간대 없는 UTC 문자열이면 한국 폰에서 9시간 어긋남(다른 곳은 `parseServerTime`). 실제 `place_reviews.created_at` 응답 모양 확인 필요.
문제없던 것: 내 정보 첫 화면 목록은 줄 7개라 ScrollView 그대로 괜찮음, 공지 목록은 이미 FlatList. 내 정보의 프로필 요청(`SettingsScreen.container.tsx:39-58`)은 sessionFetch + alive. 프로필 편집은 떠난 뒤 알림·goBack을 막음. 환율은 모듈 캐시·inflight·포커스 때 오래된 것만 다시 받음. 날씨 칸도 실패하거나 30분 지났을 때만 다시 받음.

## 둘러보기 최적화 제안 (2026-12-25 06:34 KST 회차)

범위: `screens/search/**`(허브·카테고리 지도+시트·애니 성지·편의점·코인락커·충전·저장한 곳·장소 상세)와 `contexts/FavoritesContext.tsx`, origin/master 93ab2a6. 버그 찾기가 아니라 속도·요청 수·중복을 봤다. 코드는 안 바꿈(design/web-density가 같은 화면을 고치는 중).
뺀 것: 위 절들에 이미 있는 것 — 유튜버 표 통째로 받기(지금은 10분 캐시 있음), 상세 첫 진입 2번 요청(고침), 카테고리 이름표 여러 벌·CATS 위치, 도시 좌표 하드코딩, 시트 카드 memo(고침)·핀마다 새 화살표, 애니 스팟 훅 따로(고침), 안 쓰는 스타일(`FacilityScreen.view` `round`, 애니 상세 `header/backBtn/headerTitle` — 아직 남아 있음), CityPager 16장·useExploreCity 쓰기, 핫페퍼 사진 새 객체, `isFavorite` 목록 훑기(지금은 Set으로 고쳐짐), usePlaceDetail에 useCachedQuery 없음.

1. `screens/search/hooks/usePlacesInBounds.ts:34-36, 54` — **지도 결과 캐시(`done`)에 상한이 없다**. 5분 TTL은 읽을 때만 보고 지우지 않아서, '이 지역 다시 찾기'·검색어(멈출 때마다 새 키)·칩을 바꿀 때마다 최대 150곳짜리 목록이 계속 쌓인다(앱을 끌 때까지). 같은 폴더 `useFacilities.ts:35-42`는 이미 60개 상한(오래된 것부터 버림)이 있다. — 같은 `remember()` 방식으로 30개 정도 상한, 꺼낼 때 TTL 지난 것도 지움. — 효과 작다~중간(오래 둘러보면 메모리) / 위험 작다(홈 미리 받기 4개 키가 밀려나지 않을 만큼 넉넉히).

2. `screens/search/CategoryScreen.container.tsx:229-235` · `usePlacesInBounds.ts:47-50, 114-116` — **검색어를 치는 동안 요청이 겹쳐 쌓이고 하나도 취소되지 않는다**. 0.35초 멈출 때마다 새 키로 `/places?keyword=` + 유튜버 거르기가 나가고, 화면은 `alive`로 옛 응답을 버리기만 한다. 잠든 서버(30~60초)에선 "오", "오사", "오사카 라" … 요청이 줄줄이 서버를 붙잡아 마지막 검색이 더 늦게 온다. 0곳이면 `:249-266`의 일본 전체 검색이 하나 더 나간다. — (a) 한글 조합 중 짧게 멈추는 걸 감안해 검색어 디바운스만 0.5초로, (b) `load()`에 `AbortController`를 달고 effect 정리 때 "이 키를 기다리는 곳이 화면 하나뿐이면" 취소(홈 미리 받기가 같은 약속을 쓰고 있으면 두기). — 효과 중간 / 위험 중간(같은 키를 여럿이 나눠 쓰는 `running` 때문에 취소 조건을 잘못 잡으면 미리 받기가 끊김).

3. `screens/search/CategoryScreen.view.tsx:259-269` — **시트 목록 FlatList가 기본값 그대로**(최대 150곳). `windowSize` 기본 21(화면 21장 분량을 그려 둠)이라 스크롤하면 사진 카드 대부분이 디코딩된 채 남고, `maxToRenderPerBatch`·`removeClippedSubviews`도 없다. 줄 높이가 사진 카드(88)·글자 줄로 달라 `getItemLayout`은 지금 못 쓴다. — `windowSize={7}`·`maxToRenderPerBatch={8}`·안드로이드만 `removeClippedSubviews`. 사진 없는 줄도 높이를 맞추면(최소 높이 고정) `getItemLayout`까지 가능. 저장한 곳·애니 상세 목록도 같은 설정. — 효과 중간(저사양 폰 메모리·스크롤) / 위험 작다(아주 빨리 넘기면 잠깐 빈칸).

4. `screens/search/FacilityScreen.container.tsx:22, 95-104` · `hooks/useFacilities.ts:54` — **지도를 조금만 확대·축소해도 다시 받고, 캐시도 거의 안 맞는다**. 반경이 `latitudeDelta`에서 미터 단위로 계산돼 손가락으로 살짝 줌만 해도 `radius`가 바뀌어 새 요청이 나가고, 캐시 키에 반경이 미터 그대로 들어가 같은 곳으로 돌아와도 안 맞는다(위경도는 소수 셋째 자리로 묶는데 반경만 안 묶음). — 반경을 단계로 묶기(예: 1.5·3·6·12·24·30km) + 요청에도 묶은 값·묶은 중심을 그대로 써서 키와 요청이 같게. — 효과 중간(코인락커 화면 요청 수) / 위험 작다(단계 경계에서 결과가 조금 넓게 옴, 핀은 묶이므로 괜찮음).

5. `screens/search/DetailScreen.container.tsx:41-56` — **장소 상세가 다시 보일 때마다 통째로 다시 받는다**. 주석은 "리뷰 작성 후 돌아왔을 때"인데 실제로는 모든 재포커스(다른 탭 갔다 오기, 상세에서 다른 상세·지도로 갔다 뒤로)에 `/places/:id`가 나간다. 서버 쪽은 장소 → 리뷰(개수 제한 없음) → 사진 3번 조회(위 '서버 경로' 절 3번)라 잠든 서버면 볼 때마다 30초. — 리뷰 쓰기에서 돌아올 때만(ReviewWrite가 `navigation.navigate("DetailScreen", { ..., reviewed: Date.now() })` 같은 표시를 넘기거나 리뷰 Context 이벤트) 또는 마지막으로 받은 지 1분 넘었을 때만 다시 받기. — 효과 중간 / 위험 작다(리뷰 삭제 뒤 새로고침은 `:147`이 따로 부름).

6. `contexts/FavoritesContext.tsx:226-229` — **하트 하나 누르면 `useFavorites`를 쓰는 모든 화면·부품이 다시 그려진다**. value에 `favorites` 배열이 들어 있어서 둘러보기 허브, 스택에 남은 카테고리 지도(시트 카드마다 `SaveButton`), 코인락커, 애니 목록·상세, 장소 상세가 한꺼번에 렌더. 게다가 `toggleFavorite`·`syncBulk`가 `accessToken`에 걸려 있어 토큰이 갱신될 때도 value가 새로 바뀐다. — (a) 동작용 Context(toggle·add·remove·reload, 토큰은 ref로 읽어 함수가 안 바뀌게)와 목록용 Context를 나누고, (b) 하트 부품은 `useSyncExternalStore`로 "이 id가 저장됐나"만 구독(해당 하트만 다시 그림). — 효과 중간(저장 많을 때·지도 화면 위에서 누를 때) / 위험 중간(쓰는 곳 10여 군데 import 바뀜).

7. `contexts/FavoritesContext.tsx:120-126` — **상태 업데이트 함수(`setFavorites(prev => …)`) 안에서 AsyncStorage에 쓴다**. 업데이트 함수는 순수해야 해서 StrictMode(개발)에선 두 번 불려 두 번 쓰고, 연달아 누르면 누를 때마다 목록 전체 JSON을 쓴다(애니 '다 저장'이면 수백 곳). 첫 GET(`:96-98`)도 `sharedAuthFetch`가 아닌 맨 fetch라 401이면 토큰 갱신 없이 '실패'로 남고, 토큰이 바뀌기를 기다린다(다른 요청과 방식이 다름). — `useEffect([favorites])`에서 0.5초 모아 한 번 저장(첫 받기 전 빈 목록은 저장 안 함), GET도 `authFetch`로. — 효과 작다 / 위험 작다(저장 시점이 0.5초 늦어짐 — 그 사이 앱이 죽으면 마지막 하트가 기기 사본에 없음, 서버엔 있음).

8. `screens/search/AnimePilgrimageDetailScreen.tsx:60-79` · `AnimePilgrimageListScreen.tsx:35-41` — **같은 계산을 두 번, 배열을 매번 새로 복사**. 상세는 스팟마다 `nearestCity`를 `centerKm`·`groups`에서 따로 한 번씩(도시 15개와 거리 계산) 부르고, 묶을 때 `m.set(k, [...(m.get(k) ?? []), sp])`로 스팟마다 배열 전체를 복사(스팟 수의 제곱). 목록의 `savedByTitle`도 저장한 곳 전체에 같은 복사 꼴이고, 하트 하나 누를 때마다 다시 돈다. — 한 번 훑어 `{city, km}`를 같이 구하고 `push`로. — 효과 작다(스팟 수백 개 작품에서 체감) / 위험 작다.

9. `screens/search/AnimePilgrimageListScreen.tsx:57` · `hooks/useAnimeSpots.ts:38-51` · `hooks/useCachedQuery.ts:6` — **'다 저장'은 캐시를 건너뛰고, 캐시는 끝없이 쌓인다**. 목록의 '다 저장'이 `fetchAnimeSpots`를 바로 불러 `anime-spots::id` 캐시를 안 써서, 상세를 봤던 작품이어도 다시 받고(반대로 '다 저장' 뒤 상세를 열어도 다시 받음). 공용 `useCachedQuery` 캐시는 상한이 없어 작품을 열 때마다 스팟 목록이 남는다. — useCachedQuery에 "캐시 먼저 보고 없으면 받아 넣는" `fetchCached(key, fn)`를 내보내 '다 저장'이 같이 쓰게, 캐시에 개수 상한(예: 50키). — 효과 작다 / 위험 작다(useCachedQuery는 홈·설정도 씀 — 상한이 작으면 자주 쓰는 키가 밀려 스켈레톤이 다시 보임).

10. `screens/search/AnimePilgrimageDetailScreen.tsx:17, 25` · `CategoryScreen.view.tsx:18` — **안 쓰는·겹친 import**. 애니 상세가 `@/components/kit`에서 같은 `type`을 `type`과 `type as kitType` 두 이름으로 두 줄에 나눠 들여와 섞어 씀(같은 화면에서 `type.t*`와 `kitType.t*`가 함께 보임). 카테고리 view의 `radius`(`@/styles/radius`)는 import만 있고 안 씀. — 한 줄·한 이름으로. — 효과 작다 / 위험 없음.

명백한 버그 메모(고치지 않음): 없음. (`usePlaces.ts:93` `fetchPlacesPage`가 `res.ok`를 안 봄 — 서버 오류 본문이 배열이 아니라 빈 목록으로 보일 뿐이라 해는 작고, 이제 홈 줄에서만 씀.)
문제없던 것: 지도 핀은 전부 `SettledMarker`(바뀔 때만 잠깐 `tracksViewChanges`)라 핀 다시 찍기 없음. 지도를 끌어도 장소 목록은 '이 지역 다시 찾기'를 눌러야만 받음(요청 폭주 없음), 코인락커는 0.3초 디바운스 + 떠나면 타이머 취소. 늦은 응답은 모두 `alive`·요청 번호로 버림(언마운트 뒤 setState 없음). 인증이 필요한 요청(하트·일괄 저장·리뷰 삭제·신고)은 authFetch/sessionFetch. keyExtractor는 다섯 목록 모두 id. 편의점은 정적 데이터라 요청 없음.

## 테스트 브랜치 한꺼번에 합치기 점검(2026-12-25 15:34 KST 회차)

- 대상: master f0836d7 위에 `autopilot/tests-screens-15`~`42`(28개, 2~14는 이미 master) 번호 순 merge.
- 충돌 7건, 전부 문서: `docs/HISTORY.md`(16·17·18·21·22), `docs/research/code-review.md` 끝 절(41·42) — 둘 다 살리면 됨. 테스트·앱 코드 충돌 없음.
- 합친 사본: `npx tsc --noEmit` 통과, `npm run test:ci` 167 스위트 2011개 통과(3회·`--runInBand`·TZ=UTC도 통과). 브랜치마다 단독으로도 통과.
- "모아 돌리면 1개 실패"의 원인: `tests-screens-16`은 테스트만이 아니라 `screens/schedules/hooks/useScheduleCategories.ts` 수정(다시 시도 3번을 장소 묶음마다)을 담고 있어서, 테스트 파일만 복사하면 `useScheduleCategories.test.tsx` 하나가 실패. git merge로 합치면 수정이 같이 들어와 통과. → 16 결재 때 앱 코드 변경이 있다는 점 확인. 16을 반려해도 다른 브랜치는 안 깨짐.
- 참고: TZ=America/Los_Angeles에선 날짜 표시 테스트 11개 실패(Notice 2개는 master에서도). `test:ci`가 TZ=Asia/Seoul 고정이라 CI 영향 없음.
