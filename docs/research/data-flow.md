# 데이터 흐름 정리표 — 개인정보처리방침·Play 데이터 보안용

> 2026-12-21 오토파일럿 조사(코드·설정 읽기만, 코드 수정 없음). 앱 `origin/master` fb764fb, 서버 `main` cc2cacc 기준.
> 근거는 `파일:줄`. 앱 경로는 이 저장소, 서버 경로는 `server/`(= `../TripJapan_Server`)로 적는다.
> **확인 못 함** = 코드로 알 수 없음, **사용자 확인 필요** = 대시보드(Render·Supabase·Google Cloud) 설정을 봐야 함.

## 1. 안드로이드 권한(최종 빌드에 들어가는 것)

`app.config.js`에 `android.permissions`가 없어서 라이브러리·Expo 기본값이 그대로 들어간다.
앱 매니페스트는 `npx expo config --type introspect`로 뽑았고, 라이브러리 매니페스트는 gradle 병합 때 더해진다(`node_modules/*/android/src/main/AndroidManifest.xml`).

| 권한 | 넣는 곳 | 쓰는 기능(근거) | 비고 |
|---|---|---|---|
| ACCESS_FINE_LOCATION / ACCESS_COARSE_LOCATION | expo-location | 검색 목록·상세 거리·도보 경로 `hooks/useMyLocation.ts:13-19`(CategoryScreen.container.tsx:30, DetailScreen.container.tsx:70), 일정 지도 첫 위치 `screens/schedules/components/ScheduleMap.tsx:33`, 편의시설 지도 `screens/search/FacilityScreen.container.tsx:53-59` | 포그라운드만. 백그라운드 위치(ACCESS_BACKGROUND_LOCATION) 없음 |
| RECORD_AUDIO, MODIFY_AUDIO_SETTINGS | expo-av(Expo 내장 플러그인) | 음성 번역 녹음 `screens/home/translation/VoiceTranslationScreen.tsx:82,93` | |
| CAMERA | expo-image-picker | 사진 번역 '사진 찍기' `screens/home/translation/ImageTranslationScreen.tsx:52` | |
| READ_EXTERNAL_STORAGE / WRITE_EXTERNAL_STORAGE | Expo 템플릿 + expo-image-picker | 사진 고르기(번역·글·리뷰·프로필) `ImageTranslationScreen.tsx:52`, `screens/community/hooks/usePostCreate.ts:23`, `screens/home/hooks/useReviewWrite.ts:29`, `screens/settings/ProfileEditScreen.container.tsx:28` | Android 13+는 사진 선택기라 사실상 불필요. maxSdk 제한 여부 확인 못 함 |
| POST_NOTIFICATIONS, RECEIVE_BOOT_COMPLETED | expo-notifications | 푸시 알림 `services/notifications.ts:28,57`, 알림 설정 `screens/settings/NotificationSettingsScreen.tsx:121` | |
| SYSTEM_ALERT_WINDOW | Expo 템플릿 기본값 | 앱 기능에서 안 씀(개발용) | 출시 빌드에서 빼는 게 좋음(아래 위험 목록) |
| INTERNET, VIBRATE | Expo 기본 | 네트워크, 알림 진동 | 런타임 권한 아님 |

마이크·카메라·사진·위치는 모두 해당 기능을 누를 때 요청한다(시작 시 일괄 요청 없음). 권한 안내 화면: `screens/auth/PermissionNoticeScreen.container.tsx`.

## 2. 데이터 종류 → 어디로 가나

| 데이터 | 언제 | 보내는 곳 | 보내는 값 | 저장 | 근거 |
|---|---|---|---|---|---|
| 소셜 로그인 정보 | 로그인 | 카카오(kapi.kakao.com) / 구글(oauth2·googleapis userinfo) → **우리 서버** → Supabase | 이름(카카오 닉네임·구글 name), 이메일(제공·인증된 경우만), 제공자 사용자 ID, **제공자 access_token** | `users`(email, name), `profiles`(nickname 자동 생성, profile_image), `auth_providers`(provider_user_id, access_token, refresh_token 칸) | `server/routes/auth.js:35-85,215-223,323,357-365,418-430`, `server/docs/DB.schema.md`(auth_providers·users) |
| 우리 서비스 토큰 | 로그인 후 | 기기 AsyncStorage | accessToken(7일)·refresh | 기기 | CLAUDE.md 인증 항목 |
| 전화번호 | 프로필 수정 API로 보낼 때만 | 우리 서버 → Supabase `users.phone` | phone | 저장 | `contexts/AuthContext.tsx:195`, `server/routes/users.js:61-68`. 앱 화면에서 입력받는 곳 없음(12-22 screens·components·hooks 전체 검색 — 타입·API 칸만 있음) → 칸·API를 빼거나 방침에서 제외 제안 |
| 프로필(닉네임·소개·사진) | 프로필 편집 | 우리 서버(서명 업로드 URL) → Supabase Storage `profile-images`(**공개 버킷**) | 닉네임, bio, 이미지 | 저장 | `server/routes/profiles.js:11`, DB.schema.md 버킷 목록 |
| 여행·일정 | 일정 탭 | 우리 서버 → Supabase | 도시, 날짜, 장소명·좌표·메모 | `trips`, `schedules`(latitude/longitude, notes) | DB.schema.md |
| 커뮤니티 글·댓글·좋아요·신고 | 니루톡 | 우리 서버 → Supabase, 사진은 `post-images`(**공개**) | 제목·본문·사진·(선택)여행 일정 공개 | 저장. 탈퇴해도 글·댓글은 남고 작성자명만 '탈퇴한 사용자' | `server/routes/community.js:82,244,471,548,615`, `server/utils/withdrawUser.js:1-16` |
| 장소 리뷰 | 상세 화면 | 우리 서버 → Supabase, 사진은 `review-images`(비공개) | 별점·본문·사진 | 저장 | `server/routes/places.js:494` |
| 즐겨찾기 | 검색 | 우리 서버 → Supabase `favorites` | 장소 ID | 저장 | `server/utils/withdrawUser.js:16` |
| **기기 현재 위치** | 상세 화면 도보 경로 | **Google Directions API(앱에서 직접)** | origin=내 좌표(소수 넷째 자리 ≈10m 반올림), destination=장소 좌표, API 키 | 우리 쪽 저장 없음(Google 약관 따름) | `hooks/useMyLocation.ts:18-19`, `screens/search/DetailScreen.container.tsx:74`, `hooks/useRouteInfo.ts:92-99` |
| 기기 현재 위치 | 검색 목록·편의시설·일정 지도 | 기기 안에서만(거리 계산·지도 이동) | — | 없음 | `screens/search/DetailScreen.container.tsx:72`, `FacilityScreen.container.tsx:56-60`, `ScheduleMap.tsx:33-75` |
| 지도 중심 좌표(내 위치 아님) | 편의시설 목록·일정 장소 찾기 | 우리 서버 `/places/facilities`, `/places/nearest`, Google Geocode·Nearby | 지도 중심/누른 지점 lat·lng | 우리 쪽 저장 없음 | `screens/search/hooks/useFacilities.ts:66`, `screens/schedules/hooks/usePlaceSearch.ts:196,221,236`, `TripEditScreen.container.tsx:260` |
| 장소 검색어 | 일정에 장소 추가 | Google Places Autocomplete/Details(앱에서 직접) | 검색어, 세션 토큰 | 없음 | `screens/schedules/hooks/usePlaceSearch.ts:67,137,169` |
| 지도 표시 | 지도 화면 | Google Maps SDK(react-native-maps) | SDK가 보내는 기기·사용 정보 | Google | `app.config.js` android.config.googleMaps |
| 번역할 글 | 텍스트 번역 | 우리 서버 → Google Cloud Translation v2 | 입력 글(≤2000자) | **사용자 글은 저장 안 함**(장소명 일괄 번역만 `translations` 표에 저장) | `screens/home/translation/TextTranslationScreen.tsx:53`, `server/routes/translation.js:21-37`, `server/utils/translationCache.js:39` |
| **음성(녹음)** | 음성 번역 | 우리 서버 → Google Speech-to-Text v1 → 결과 글은 Translation | 오디오(base64) | 서버 저장 안 함(메모리로 전달) | `VoiceTranslationScreen.tsx:137,151`, `server/routes/translation.js:63,94` |
| **사진** | 사진 번역 | 우리 서버(임시파일 `uploads/`, 처리 후 삭제) → Google Cloud Vision | 이미지(≤10MB) | 서버 디스크에서 바로 지움 | `ImageTranslationScreen.tsx:79`, `server/routes/translation.js:9,105-142`(unlink) |
| 푸시 토큰 | 로그인·알림 켬 | Expo 푸시 서비스에서 토큰 발급 → 우리 서버 → Supabase `push_tokens` | Expo push token, platform, last_seen_at, user_id | 저장. 알림 끔·로그아웃·탈퇴 시 삭제, 죽은 토큰 자동 삭제 | `services/notifications.ts:57-66`, `server/routes/push.js:18-43,119`, `server/utils/expoPush.js` |
| 공개 장소 데이터 | 검색 | Supabase 직접(anon 키, `youtuber_places`) | 요청만(개인정보 없음) | — | `screens/search/hooks/usePlaces.ts:39` |
| 날씨·환율·여행경보 | 홈 | 우리 서버 | 도시(개인정보 없음) | — | `server/routes/weather.js`, `travelAlerts.js` |

모든 통신은 HTTPS(`config/env.ts`의 `https://tavi-server.onrender.com`, googleapis, Supabase).

## 3. 광고·분석·크래시·푸시 SDK

| 항목 | 설치 | 초기화·사용 | 결론 |
|---|---|---|---|
| 광고(AdMob 등) | 없음(package.json dependencies) | — | **광고 없음** → Play "광고 포함" 아니요 |
| 분석(Firebase Analytics, Amplitude 등) | 없음 | — | 없음 |
| 크래시(Sentry, Crashlytics) | 없음 | — | 없음 |
| 푸시 | expo-notifications 설치, 플러그인 등록 | 토큰 발급·서버 등록 `services/notifications.ts`, 서버 발송 `server/utils/expoPush.js`·`server/routes/push.js:84`(관리자 발송) | **있음·동작 코드 있음**. FCM 자격증명(google-services/EAS 설정)은 확인 못 함 → 사용자 확인 필요 |
| 카카오·구글 네이티브 SDK | 주석 처리(`app.config.js` plugins) | 로그인은 서버 프록시 + 브라우저(expo-web-browser) | 앱에 SDK 없음 |

## 4. 서버 지역·로그·백업

| 항목 | 내용 | 근거/상태 |
|---|---|---|
| Render 지역 | `render.yaml` 없음 → 대시보드에서 정함 | **사용자 확인 필요** |
| Supabase 지역·백업 | 문서에 없음. 무료 플랜이면 PITR 없음 | **사용자 확인 필요** |
| 요청 로그 | 요청마다 남기는 미들웨어(morgan 등) 없음. Render 자체 접근 로그(IP·경로)는 Render가 남김 | `server/server.js:42-80` |
| 오류 로그 | 대부분 상태코드·메시지만. 전화번호·프로필 row를 찍던 로그는 2026-12-18 삭제됨 | `server/routes/users.js:63`, `profiles.js:44`, `translation.js:36-138`, `auth.js:258,400` |
| 전체 오류 객체 로그 | `console.error('❌ ERROR:', err)` — 오류 객체 통째. DB 오류 detail에 입력값이 섞일 수 있음 | `server/middlewares/errorHandler.js:7` |
| 로그 보관 | Render 플랜 기본값(확인 못 함) | 사용자 확인 필요 |
| 탈퇴 | 개인 표(likes·favorites·push_tokens·bookings·trips·auth_providers) 삭제, users의 email·name·phone, profiles의 닉네임·사진·소개 비움, 임시저장 글 삭제. 올린 글·댓글·리뷰는 익명으로 남음 | `server/utils/withdrawUser.js`. 웹 탈퇴 안내 `server.js:50`(/delete-account) |
| 업로드 사진 정리 | 지금 main: 프로필 사진은 주소만 비우고 **파일은 Storage에 남음**(옛 공개 주소로 열림). 서버 autopilot/withdraw-files(결재 대기)가 탈퇴 때 프로필·임시저장 글 사진 파일을 지움. 올린 글·리뷰 사진은 글과 함께 남김 | `server/utils/accountDeletion.js`, `server/routes/users.js` |

## 5. Play 데이터 보안 답변 초안

"공유"는 Play 정의상 **제3자에게 넘기는 것**이고, 우리 대신 처리하는 서비스 제공자(Google Cloud·Supabase·Render·Expo)로 보내는 건 공유가 아님. 단 Google Directions에 기기 좌표를 직접 보내는 것도 서비스 제공자 처리로 본다(판단은 사용자 확인).

| Play 분류 | 항목 | 수집 | 공유 | 필수/선택 | 목적 |
|---|---|---|---|---|---|
| 위치 | 정확한 위치 | 예(Directions로 전송, 저장 안 함 → "일시적 처리" 체크 가능) | 아니요 | 선택(권한 거부해도 사용 가능) | 앱 기능 |
| 위치 | 대략적 위치 | 예(같은 이유) | 아니요 | 선택 | 앱 기능 |
| 개인 정보 | 이름 | 예 | 아니요 | 필수(로그인) | 계정 관리 |
| 개인 정보 | 이메일 주소 | 예(제공자가 준 경우) | 아니요 | 필수(로그인 시 자동) | 계정 관리 |
| 개인 정보 | 사용자 ID | 예(내부 ID·소셜 ID) | 아니요 | 필수 | 계정 관리 |
| 개인 정보 | 전화번호 | 수집 안 함(입력 화면 없음, 12-22 확인) | 아니요 | 선택 | 계정 관리 |
| 사진·동영상 | 사진 | 예(번역은 일시 처리, 글·리뷰·프로필은 저장) | 아니요 | 선택 | 앱 기능 |
| 오디오 | 음성 녹음 | 예(일시 처리, 저장 안 함) | 아니요 | 선택 | 앱 기능 |
| 앱 활동 | 기타 사용자 생성 콘텐츠(글·댓글·리뷰·일정) | 예 | 아니요(공개 게시는 사용자 본인 행위) | 선택 | 앱 기능 |
| 앱 활동 | 앱 상호작용(좋아요·즐겨찾기) | 예 | 아니요 | 선택 | 앱 기능 |
| 앱 활동 | 인앱 검색 기록 | 아니요(검색어 저장 안 함, Google Places로만 일시 전송) | 아니요 | — | — |
| 기기 ID | 기기 또는 기타 ID | 예(Expo 푸시 토큰) | 아니요 | 선택(알림) | 앱 기능(알림) |
| 앱 정보·성능 | 크래시·진단 | 아니요(SDK 없음) | — | — | — |
| 금융·건강·연락처·메시지·캘린더·파일 | — | 아니요 | — | — | — |

공통 답변: 전송 중 암호화 **예**(HTTPS). 삭제 요청 방법 **예**(앱 탈퇴 + 웹 `/delete-account`). 광고 **없음**.
웹 `/delete-account` 안내 페이지(앱에서 탈퇴하는 법·메일 요청·지우는 것/남는 것)와 관리자 사이트 회원 탭(닉네임·번호로 찾아 탈퇴 처리, 앱 탈퇴와 같은 `utils/deleteAccount.js`)은 서버 autopilot/release-rest(2026-12-24, 결재 대기). 12-21엔 404였음.

## 6. 위험·정리할 것

- **`auth_providers.access_token`에 카카오·구글 access_token을 평문 저장**(`server/routes/auth.js:79-83`). 탈퇴 때 연결 해제에 쓰는 용도지만, 방침에 적거나 암호화·만료 후 삭제를 검토.
- **번역 API에 로그인 검사 없음**: 앱은 토큰을 붙이지만(`TextTranslationScreen.tsx:24`) 서버 `/translate`, `/translate/stt`, `/translate/image`에 requireAuth가 없음(`server/routes/translation.js:1-21`). 개인정보 문제는 아니고 비용 남용 문제. 서버 `autopilot/translate-login`(IP·사람당 제한 + 로그인만 허용 스위치, 91611c0)은 12-22 기준 main에 없음 — 반려 #37 커밋이 아래에 쌓여 고르기 #155 뒤로 미뤄진 것.
- **전체 오류 객체 로그** `server/middlewares/errorHandler.js:7` — DB 오류 detail에 이메일 등 입력값이 섞여 Render 로그에 남을 수 있음. → 서버 autopilot/error-log-trim(055d05c, 결재 대기): 상태·경로(쿼리 뺌)·code·message만, 따옴표·괄호 안 값은 가림.
- **SYSTEM_ALERT_WINDOW·READ/WRITE_EXTERNAL_STORAGE** 가 출시 빌드에 들어감 — Play 검토에서 사유를 묻거나 경고가 뜰 수 있음. `app.config.js` `android.blockedPermissions`로 빼는 걸 제안(사진은 Android 13+ 사진 선택기로 동작). 12-22 기준 app.config.js에 blockedPermissions 없음 — master 동결(#150)이라 코드 재개 때.
- **공개 버킷**: `profile-images`, `post-images`는 URL만 알면 누구나 봄. 커뮤니티 성격상 의도된 것이나 방침에 "게시물·프로필 사진은 공개" 명시.
- **업로드 사진 EXIF(GPS)**: 앱이 서명 URL로 Supabase에 바로 올림. image-picker 재압축으로 EXIF가 빠지는지, 서버 `utils/shrinkImages.js`는 작은 사진을 건너뛰어 EXIF가 남을 수 있었음 → 서버 autopilot/photo-exif(51a482b, #309 결재 대기)가 EXIF 있으면 크기와 상관없이 다시 인코딩. 남은 틈은 docs/research/photo-access.md.
- **Directions에 기기 좌표 직접 전송** — 저장은 없지만 개인정보처리방침의 "처리 위탁/국외 이전(Google, 미국)"에 적어야 함. Google Cloud·Supabase·Render·Expo 모두 국외 이전 항목 대상.
- 장소 검색어·번역 글·음성·사진은 Google로 넘어감 → 방침에 Google Cloud(Translation·Speech-to-Text·Vision·Maps Platform) 명시.

## 7. 사용자 확인 필요

1. Render 서비스 지역, 로그 보관 기간.
2. Supabase 프로젝트 지역, 플랜·백업(PITR) 여부와 보관 기간.
3. ~~전화번호 입력 화면~~ — 없음 확인(12-22). 방침에서 빼면 됨(칸·API 삭제는 코드 재개 때).
4. 출시 빌드의 FCM 설정(EAS 자격증명) — 푸시가 실제 빌드에서 오는지.
5. 카카오 동의 항목(닉네임·이메일)과 구글 scope(`openid profile email`, `server/routes/auth.js:323`)가 방침의 수집 항목과 맞는지.
6. Google Directions 좌표 전송을 Play에서 "일시적 처리"로 답할지.
