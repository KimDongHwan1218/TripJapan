# 사진 접근 점검 — 공개 주소 → 비공개 버킷 이전 계획

2026-12-21 오토파일럿 점검(안드로이드 출시 준비). 코드 수정 전 계획서. 실제 사용자 데이터·키는 적지 않는다.
줄 번호는 앱 master `origin/master`, 서버 `origin/main` 기준(이 문서를 쓴 시점).

## 1. 현재 상태(사진의 일생)

### 올리기 — 서버가 서명 업로드 주소를 내주고, 앱이 Supabase에 직접 PUT
| 무엇 | 앱 | 서버 | 버킷/경로 |
|---|---|---|---|
| 니루톡 글 사진 | `screens/community/hooks/usePostCreate.ts:39-64` | `routes/community.js:82-94` (`requireAuth`, `createSignedUploadUrl`) | `post-images/<이름>_<무작위>.jpg` |
| 장소 리뷰 사진 | `screens/home/hooks/useReviewWrite.ts:44-58` | 같은 `/community/upload-url` | `post-images/review_...jpg` |
| 프로필 사진 | `screens/settings/hooks/useProfileUpload.ts:6-26`, `ProfileEditScreen.container.tsx:28-39` | `routes/profiles.js:11-29` (**인증 없음**, 깔린 앱 호환 때문) | `profile-images/profiles/...jpg` |
| 장소 사진(관리자) | 관리자 사이트 | `routes/admin.js:262-268` | `post-images/place_<장소>_...jpg` (루트) |
| 장소 사진 출처 대장 | — | `utils/imageSources.js:44`(`stored_path`는 `post-images/places/...`) | `post-images/places/...` |

- 앱은 anon 키로 Storage에 직접 쓰지 않는다. 다만 **주소는 앱이 직접 조립**한다: `.../storage/v1/object/public/<버킷>/<path>` (usePostCreate.ts:63, useReviewWrite.ts:58, useProfileUpload.ts:26 — 프로젝트 주소 하드코딩).
- 버킷은 둘 다 공개(서버 `docs/DB.schema.md` 스토리지 버킷 절, `docs/DB.md:98`). 장소 사진과 사용자 사진이 **같은 `post-images` 버킷**에 섞여 있다(장소는 `place_` 접두어 또는 `places/` 폴더).

### 저장 — DB에 공개 주소(전체 URL) 그대로
- `posts.image_urls` jsonb(임시 저장 글 포함), `place_reviews.image_urls` text[], `profiles.profile_image` text.
- 장소: `place_images.image_url`, `places.thumbnail_url`, `image_sources.stored_path/display_url`(공개 유지 대상).

### 읽기 — 누구나, 로그인 없이
- 앱: 주소를 그대로 `<Image source={{uri}}>`에 넣음 — `CommunityScreen.view.tsx`, `BoardScreen.view.tsx`, `redesign/TaviTalkPostDetailView.tsx`, `ProfileScreen.view.tsx`, `search/components/ReviewCard.tsx`, `home/HomeScreen.view.tsx`, `settings/SettingsScreen.tsx`, `contexts/CommunityContext.tsx` 등.
- 관리자 사이트: `public/admin/index.html:612`(장소 사진 `<img src=image_url>`), 글·리뷰 관리 목록.
- 서버: `utils/shrinkImages.js:46-66`이 service role로 내려받아 줄인 뒤 같은 경로에 덮어씀.

### 지우기 — DB 행만 지우고 파일은 남음
| 경우 | 위치 | Storage 파일 |
|---|---|---|
| 내 글 삭제 | `routes/community.js:344-358` | 안 지움 |
| 임시 저장 덮어쓰기 | `routes/community.js:362-370` | 안 지움(이전 임시 글 사진 고아) |
| 내 리뷰 삭제 | `routes/places.js:600-620` | 안 지움 |
| 관리자 글/리뷰 삭제 | `routes/admin.js:104-112`, `:373-385` | 안 지움 |
| 관리자 리뷰 숨김(`is_hidden`) | admin.js | 주소는 계속 열림 |
| 글 수정에서 사진 빼기 | `routes/community.js` PATCH | 안 지움 |
| 회원 탈퇴 `DELETE /users/:userId` | `routes/users.js:98-103`, `utils/withdrawUser.js:25` | **안 지움** — 글·리뷰를 남기는 결정(#202 '가')이라 사진도 남고, 프로필은 주소만 비움(파일은 그대로) |
| 장소 사진 출처 내리기 | `routes/imageSources.js:73-77` | **지움**(유일하게 `storage.remove` 사용) |

- `utils/accountDeletion.js`(`collectStorageObjects`)는 협업자 커밋에서 온 주소→경로 파서인데 **어디서도 안 쓰임**(시험만 있음). 이전 때 재사용 가능.

### EXIF(GPS 위치)
- 앱: 고르기만 함(`expo-image-picker`, `quality: 0.8`). `expo-image-manipulator` 같은 재인코딩 라이브러리가 **없음** — 새 네이티브 의존성은 빌드가 필요해 이번엔 안 넣음.
  - 안드로이드 10+는 `ACCESS_MEDIA_LOCATION` 권한이 없는 앱이 읽는 사진의 위치를 OS가 가린다(우리 `app.config.js`에 그 권한 없음). quality<1 재압축으로도 빠질 수 있으나 **실기기로 확인 안 함**(추정).
- 서버: `utils/shrinkImages.js`의 `shrinkBuffer`가 sharp로 다시 인코딩(withMetadata 안 씀 → 메타데이터 없음). 하지만 **300KB 미만·안 줄어드는 파일은 건너뛰어** 원본 EXIF가 남았음.
  → 2026-12-21 서버 브랜치 `autopilot/photo-exif`에서 고침: EXIF·XMP·IPTC가 있으면 크기 상관없이 다시 인코딩(시험 추가).
- 남은 틈: ① 서버 재시작으로 발급 목록(`issued`, 메모리)이 비면 그 사이 사진은 안 줄임 ② HEIC 등 JPEG·PNG·WebP 아닌 형식은 안 풂 ③ 업로드~글 저장 사이 몇 초는 원본 공개 ④ 이미 올라온 옛 사진 → `POST /autopilot/shrink-images`로 일괄 처리 가능(이제 작은 사진도 EXIF 있으면 다시 인코딩됨).

## 2. 위험
1. **주소만 알면 누구나 원본을 연다** — 로그인·차단·글 삭제와 무관. 주소는 글 목록 API 응답·앱 캐시·공유 캡처로 쉽게 퍼진다.
2. **삭제·탈퇴해도 파일이 영원히 남음** — 개인정보처리방침의 "탈퇴 시 삭제"와 어긋날 수 있음(프로필 사진은 탈퇴 때 지우는 게 기본 기대).
3. 공개 버킷 목록 조회가 열려 있으면 경로를 몰라도 전부 긁힘(아래 5절 시험으로 확인).
4. 위치 EXIF가 남은 사진 = 집·숙소 위치 노출.
5. 프로필 업로드 주소 발급이 무인증 — 아무나 공개 버킷에 jpg를 올릴 수 있음(용량·불법 이미지 호스팅).

## 3. 목표
- 사용자 사진은 **비공개 버킷**(`user-photos`, 가칭). DB엔 **경로만**(`posts/<글>/<파일>.jpg`처럼) 저장.
- 서버가 읽기 API에서 권한(글 공개 여부·삭제·숨김·차단·탈퇴)을 확인한 뒤 **짧은 서명 주소**(예: 10~60분, `createSignedUrls` 일괄)로 바꿔 내려줌.
  → 공개 철회·숨김·차단·삭제·탈퇴 뒤엔 새 주소가 안 나오고, 옛 주소는 만료로 무효.
- 글·리뷰 삭제, 사진 빼기, 탈퇴(프로필 사진, 그리고 결정에 따라 글 사진)는 **Storage API `remove`로 파일 삭제**.
- 업로드 때 EXIF 위치 제거: 단기 = 서버 재인코딩(완료), 다음 빌드 = 앱에서 올리기 전 재인코딩(`expo-image-manipulator`, 새 네이티브 의존성이라 빌드 때).
- 장소 사진(`places/`, `place_*`)은 **공개 버킷 유지**(CDN 캐시, 로그인 없이 보이는 게 맞음) — 버킷을 분리해 섞이지 않게.

## 4. 단계별 이전 계획
1. **새 버킷**: `user-photos`(비공개) 생성. 업로드 주소 발급(`/community/upload-url`, `/profiles/upload-url`)을 새 버킷 + 경로에 사용자 번호(`u<id>/...`)로. 응답에 `path`만 쓰도록 앱 수정(주소 조립 3곳 삭제). 프로필 발급에 `requireAuth` 붙임.
2. **이중 읽기 기간**(깔린 앱 호환): 서버 응답 변환 함수 하나(`signPhotos(rows)`)가
   - 값이 경로면 → 서명 주소로,
   - 옛 공개 주소면 → 그대로(이동 끝나기 전) 또는 이동된 경로로 서명.
   앱은 받은 주소를 그대로 그리므로 옛 앱도 동작. 쓰기는 경로·옛 주소 둘 다 받음(옛 앱이 주소를 보냄 → 서버가 `parseOwnedStorageUrl`로 경로로 바꿔 저장).
3. **기존 파일 이동 스크립트**(서버 `scripts/`, service role, `--dry-run` 기본): `post-images`에서 `place_*`·`places/` 를 뺀 파일과 `profile-images` 전부를 DB에서 참조 찾아 `user-photos/<종류>/...`로 `download`→(EXIF 제거 재인코딩)→`upload`, 성공 후 기록. 참조 없는 고아 파일은 목록만 뽑아 사용자 확인 뒤 삭제.
4. **URL→경로 마이그레이션 SQL 초안**(스크립트 이동 성공 뒤, 백업 후):
   ```sql
   -- 공개 주소 접두어를 떼고 경로만 남김(장소 사진 테이블은 손대지 않음)
   update profiles
     set profile_image = regexp_replace(profile_image, '^https://[^/]+/storage/v1/object/public/profile-images/', 'profile/')
     where profile_image like '%/storage/v1/object/public/profile-images/%';
   update place_reviews
     set image_urls = array(select regexp_replace(u, '^https://[^/]+/storage/v1/object/public/post-images/', 'review/') from unnest(image_urls) u)
     where array_to_string(image_urls, ',') like '%/object/public/post-images/%';
   update posts
     set image_urls = (select jsonb_agg(regexp_replace(e, '^https://[^/]+/storage/v1/object/public/post-images/', 'post/'))
                       from jsonb_array_elements_text(image_urls) e)
     where image_urls::text like '%/object/public/post-images/%';
   ```
   (접두어 `profile/·review/·post/`는 3단계에서 실제로 옮긴 경로와 맞춘다.)
5. **옛 공개 파일 정리**: 이동·검증 끝나면 `post-images`의 사용자 사진 삭제, `profile-images` 비공개 전환 또는 삭제. `post-images`는 장소 사진 전용 공개 버킷으로 남김(이름 변경은 선택).
6. **삭제 연결**: 글·리뷰 삭제, 수정 때 빠진 사진, 임시 저장 덮어쓰기, 탈퇴(withdrawUser)에 `storage.remove` 추가. 실패해도 본 동작은 성공으로 두고 로그 + 다음 정리 배치.
7. 앱 다음 빌드: 올리기 전 재인코딩(EXIF 제거·긴 변 1600), 주소 조립 제거. 옛 앱 비율이 충분히 줄면 2단계의 옛 주소 처리 삭제.

## 5. 사용자 결정이 필요한 것
1. **로그인 회원만 사진을 볼 수 있게 할지**(서명 주소를 로그인 요청에만) vs 비로그인 둘러보기도 허용(공개 글이면 서명 주소 발급). 출시 전 둘러보기 화면 유무와 연결됨.
2. **탈퇴 때 글·리뷰 사진도 지울지**: 지금 결정(#202 '가')은 글을 남김. 프로필 사진 파일은 지우는 게 맞다고 봄 — 글 사진까지 지울지 결정 필요.
3. 서명 주소 유효 시간(짧을수록 안전, 길수록 이미지 캐시 효율). 제안: 1시간.
4. 이전 시점: 다음 앱 빌드 전에 서버 이중 읽기부터 할지(권장), 빌드와 한 번에 할지.
5. 서버 EXIF 수정 브랜치 `autopilot/photo-exif` main 배포 승인.

## 6. 사용자가 PC에서 직접 할 노출 시험
로그인 안 한 브라우저(시크릿 창)에서:
1. 앱 니루톡 글 하나의 사진 주소(관리자 사이트 글 목록이나 앱 응답에서 복사, `.../object/public/post-images/...`)를 열기 → 열리면 원본 공개 확인.
2. 프로필 사진 주소(`.../object/public/profile-images/profiles/...`)도 같은 식으로.
3. 썸네일·변환 주소: 위 주소의 `/object/public/`을 `/render/image/public/`로 바꾸고 `?width=200` 붙여 열기(이미지 변환이 켜져 있으면 열림).
4. 버킷 목록 조회: Supabase 대시보드 → Storage → 정책(Policies)에서 `storage.objects`에 anon/`public` 역할의 SELECT 정책이 있는지 확인. 있으면 anon 키(앱에 들어 있어 공개된 값)로 `list`가 되어 경로를 몰라도 전부 보임. 정책이 없으면 목록은 막히고 "주소를 알면 열림"만 남음.
5. 위치 정보: 휴대폰으로 찍은 사진(위치 켬)을 테스트 글로 올린 뒤 그 주소를 내려받아 PC에서 속성 → 자세히(또는 EXIF 보기 사이트 대신 오프라인 도구)로 GPS 항목이 있는지 확인. 서버 수정 배포 전/후 비교.

## 7. 막는 순서(2026-12-23, 사용자 #243 노출 시험 뒤 — 결재 #329)
노출 시험 결과: 목록 조회는 막힘(anon SELECT 정책 없음으로 판단), 썸네일 변환 경로는 403, **원본 공개 주소는 비회원도 200** → 회의록 기준 '회원 한정 공개' 미충족. 5절 1번은 '회원만'으로 정해진 것으로 봄.
1단계(이중 읽기, #325)는 12-23 서버 main 배포(9d34c58). 남은 순서: ① 새 비공개 버킷 업로드(+프로필 발급 requireAuth) → ② 로그인 요청에만 서명 주소(1시간), 비로그인·차단·숨김·삭제는 사진 칸 비움 → ③ 앱 다음 빌드에서 path 저장 → ④ 기존 파일 이전 스크립트(--dry-run 먼저) → ⑤ 사용자 SQL(4절 초안) → ⑥ 옛 원본 삭제·profile-images 비공개 → ⑦ 삭제 연결. ①+②를 한 서버 브랜치로.

### ③ 앱 path 저장(2026-12-23, 앱 브랜치 autopilot/photo-path-app, 실기기 미확인)
- 업로드 주소 응답에 `bucket`이 있으면(새 서버) `path`만 저장, 없으면 예전처럼 공개 주소 조립(`utils/uploadedPhoto.ts`). 글쓰기·리뷰 쓰기·프로필 편집 3곳. 글쓰기는 body에 `kind`도 보냄.
- 경로는 화면에 못 그리므로: 프로필 편집 미리보기는 고른 사진(로컬 uri), 저장 뒤 로컬 user엔 서버 응답의 서명 주소, 내 정보 아바타는 프로필 API 값 우선. `realProfileImage`는 경로면 기본 그림. 글쓰기 일부 실패 재시도는 리뷰처럼 "로컬 uri → 올린 값" 지도로(예전엔 images를 주소로 바꿔 두고 http로 판단).
- 읽기에 토큰: 글 목록(전체·게시판·인기·검색·내 글·남의 프로필 사진), 글 상세·댓글, 장소 상세, 프로필(`utils/sessionFetch.ts`, 저장된 토큰을 그대로 — optionalAuth는 무효 토큰도 401 아님). 좋아요 수·조회수·일정 화면의 장소 이름 조회는 사진이 없어 그대로.
- 서버(autopilot/photo-migrate): 수정·편집이 받은 서명 주소를 그대로 돌려보내면 1시간 뒤 깨지므로 쓰기 라우트에서 user-photos 서명 주소를 경로로 되돌림(`unsignPhotoBody`).

### ④ 기존 파일 이전 스크립트(서버 브랜치 autopilot/photo-migrate, 실제 데이터로 미실행)
- `node scripts/migrate-user-photos.mjs`(기본 --dry-run: 개수만) → `--apply`(복사). DB가 가리키는 파일만: 글·리뷰의 post-images(장소 사진 `place_*`·`places/` 제외), 프로필의 profile-images. 새 경로 `u<회원>/<종류>/m<옛 위치 해시>.jpg`, EXIF 지우고 재인코딩(HEIC 등 못 읽는 형식은 복사 안 하고 실패 목록에). 옛 파일·DB는 안 건드림.
- 출력: `scripts/out/photo-map-<시각>.json`(옛 공개 주소 → 새 경로, 복사 성공분만), 같은 이름 `.sql`(아래 SQL에 매핑 값이 채워진 것), `photo-failed-<시각>.json`. 참조 없는 고아 파일은 다루지 않음(6단계에서 버킷 목록과 대조).
- 옛 preview APK는 프로필을 토큰 없이 올려 profile-images에 계속 쌓이므로 6단계 직전에 다시 돌린다(같은 파일은 같은 경로라 중복 없음).

### ⑤ 사용자 SQL(백업 뒤 Supabase SQL 편집기에서. 4절 초안의 정규식 접두어 치환은 실제 새 경로와 안 맞아 폐기)
스크립트가 만든 `.sql`을 그대로 실행하면 된다. 본문은 아래와 같다(`insert` 줄의 값만 스크립트가 채움).
```sql
begin;

create temp table photo_map (old_url text primary key, new_path text not null) on commit drop;
insert into photo_map (old_url, new_path) values
  ('https://wwmdmngncknalzfcpejn.supabase.co/storage/v1/object/public/post-images/post_1700000000000_ab12.jpg', 'u12/post/m0123456789abcdef01234567.jpg');
  -- … 스크립트 출력 매핑 전부

-- 1) 프로필 사진
update profiles p
   set profile_image = m.new_path
  from photo_map m
 where p.profile_image = m.old_url;

-- 2) 장소 리뷰 사진(text[]) — 순서 유지, 매핑에 없는 값(장소 사진·이미 경로)은 그대로
update place_reviews r
   set image_urls = array(
         select coalesce(m.new_path, t.u)
           from unnest(r.image_urls) with ordinality as t(u, i)
           left join photo_map m on m.old_url = t.u
          order by t.i)
 where r.image_urls && array(select old_url from photo_map);

-- 3) 글 사진(jsonb 배열)
update posts p
   set image_urls = (
         select jsonb_agg(coalesce(to_jsonb(m.new_path), t.e) order by t.i)
           from jsonb_array_elements(p.image_urls) with ordinality as t(e, i)
           left join photo_map m on m.old_url = t.e #>> '{}')
 where jsonb_typeof(p.image_urls) = 'array'
   and exists (select 1 from jsonb_array_elements_text(p.image_urls) x join photo_map m on m.old_url = x);

-- 확인: 남은 옛 공개 주소(0이어야 함. 장소 사진 place_*·places/는 남는 게 정상이라 뺌)
select 'profiles' as t, count(*) from profiles
 where profile_image like '%/storage/v1/object/public/profile-images/%' or profile_image like '%/storage/v1/object/public/post-images/%'
union all
select 'place_reviews', count(*) from place_reviews r, unnest(r.image_urls) u
 where u like '%/storage/v1/object/public/post-images/%' and u !~ '/post-images/(place_|places/)'
union all
select 'posts', count(*) from posts p, jsonb_array_elements_text(case when jsonb_typeof(p.image_urls) = 'array' then p.image_urls else '[]'::jsonb end) u
 where u like '%/storage/v1/object/public/post-images/%' and u !~ '/post-images/(place_|places/)';

commit;
```
- 확인 숫자가 0이 아니면(복사 실패분·스크립트 뒤에 새로 올라온 옛 주소) `commit` 대신 `rollback` 하고 실패 목록을 본다 — 남아도 옛 주소는 6단계 전까진 그대로 보이므로 그냥 commit해도 사진이 깨지진 않음.
- 되돌리기: 매핑 JSON을 거꾸로(new_path → old_url) 넣고 같은 SQL. 옛 파일은 6단계 전까지 남아 있다.
