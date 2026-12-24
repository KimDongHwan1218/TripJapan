# 띠배너 정책(2026-12-24, 사용자 #284)

사용자: "외국 앱을 번역한 것 같다" — 국내 앱(토스·배민·여기어때·마이리얼트립·NOL·당근)은 구역 사이에 얇은 가로 띠배너를 둔다. 그 모양을 공용 부품으로 만들고 우리 콘텐츠부터 채운다.

## 부품과 데이터

- 부품: `components/StripBanner` — `StripBanner`(순수 UI: items·onPressItem) / `StripBannerSlot`(자리 이름만 받아 데이터·규칙·이동 처리, 화면에 한 줄로 끼움).
- 모양: 높이 72, 둥근 모서리, 본문 폭 전체. 왼쪽 사진(48)·아이콘 | 제목 t6 굵게 / 설명 t7 한 줄. 오른쪽 아래 쪽 번호 "1/N"(한 장이면 숨김). 값은 `styles/foundation.ts`의 `stripBanner`.
- 움직임: 4초마다 다음 장, 손가락이 닿아 있거나 끄는 동안 멈춤, 끝에서 처음으로.
- 데이터: `constants/stripBanners.ts`(부품과 분리). 도시 사진은 `CITY_META`, 계절 문구는 `domain/seasonalCities`.

## 어디에 나오나

| 자리 | 위치 | 항목 순서 |
|---|---|---|
| 오늘(home) | 작은 칸 2×2 아래, 표현 층(여행자 사진) 위 | 이맘때 도시 → 애니 특집 → 여행 경보 → 공지 |
| 둘러보기(explore) | 종류 칸 아래, 저장한 곳 위 | 애니 특집 → 이맘때 도시 → 환율 → 여행 경보 |
| 니루톡(talk) | 글 목록 다섯 번째 글 뒤(글이 적으면 마지막 글 뒤), 한 번만 | 공지 → 이맘때 도시 → 애니 특집 → 환율 |

화면당 한 줄만. 홈에서는 이미 칸이 있는 환율은 뺐다.

## 항목 모양

`StripBannerItem`: `id`, `kind`(`content` 우리 콘텐츠 / `notice` 공지 / `event` 행사 / `ad` 유료 광고), `title`, `subtitle?`, `image?`, `icon?`, `tone?`(styles/tones), `adCategory?`, `target`.
`target`은 `{ tab, screen?, params? }`(MainTabParamList 탭 이름 + 그 스택의 라우트 이름) 또는 `{ url }`(바깥 주소, 광고 랜딩).

## 광고를 넣을 때

- 같은 `StripBannerItem`에 `kind: "ad"` + `adCategory` + `target: { url }`로 넣으면 된다. 부품이 제목 앞에 "광고" 딱지를 붙이고 읽기 이름도 "광고, …"(표시광고법 — 우리 콘텐츠와 구분).
- 광고는 띠 안의 한 장으로만 섞는다. 띠를 두 줄로 늘리거나 화면 전체 광고는 하지 않는다.
- **핫페퍼(Hot Pepper) 사진이 나오는 화면 바로 옆에는 음식점 유료 광고를 넣지 않는다(핫페퍼 API 약관).** 구현: `filterStripBanners(items, { nearHotpepper })`가 `kind === "ad"`이고 `adCategory`가 restaurant·cafe인 항목을 뺀다. 자리별 여부는 `HOTPEPPER_PLACEMENTS`(지금 `home` — 가볼 곳 사진이 `useHotpepperPhotos`). 맛집·카페 목록(`CategoryScreen`)과 장소 상세(`DetailScreen`)도 핫페퍼 사진을 쓰므로, 나중에 그 화면에 띠를 넣으면 자리를 만들고 `HOTPEPPER_PLACEMENTS`에 넣을 것.

## 다음 단계

- **관리자 사이트에서 띠 항목 관리 — 만듦, 합치기 전**(2026-12-24): 서버 `autopilot/strip-banner-admin` — 표 `strip_banners`(마이그레이션 `20261224000000_strip_banners.sql`, 사용자가 Supabase에서 실행해야 함), 공개 `GET /strip-banners?placement=home|explore|talk`(켜짐·기간 안·sort 순, 표가 없거나 오류면 200 `[]`), 관리자 '띠배너' 탭(추가·수정·켜기/끄기·↑↓ 순서·삭제). 앱 `autopilot/strip-banner-remote` — `services/stripBanners.ts`가 받아 항목 모양으로 바꾸고(모양 틀린 항목·분류 없는 광고는 버림) `StripBannerSlot`이 `useCachedQuery`로 씀. **비었거나 실패·로딩 중이면 지금 상수**, 핫페퍼 거르기는 서버 항목에도.
  - 순서: SQL 실행 → 서버 main 합치기(배포) → 관리자에서 띠 넣기 → 앱 master 합치기. 서버에 한 장이라도 있으면 그 자리는 상수 대신 서버 것만 보인다(섞지 않음).
  - target의 탭 이름은 앱 라우트 이름(홈·일정·타비톡·검색·설정), screen은 그 스택의 라우트 이름 — 틀리면 누를 때 아무 일도 없음(관리자 폼에서 검사 안 함).
- 광고 노출·클릭 집계(광고주에게 보여 줄 숫자) — 광고를 실제로 받을 때.
- 실기기에서 자동 넘김·손가락 멈춤 확인(지금은 웹 미리보기와 테스트만).
