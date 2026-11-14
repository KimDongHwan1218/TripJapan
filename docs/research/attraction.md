# "이끌림" 조사 — 정보앱을 넘어 커뮤니티·유사 SNS로

2026-11-14 사용자: "토스 시스템은 좋은데 MZ하지 않다. 인스타가 가독성이 좋아서 힙한 게 아니다. 정보앱+커뮤니티+유사 SNS가 희망인데 가독성만 좋고 이끌림이 부족하다."
디자인 시스템은 아직 바꾸지 않는다. 이 문서는 방향 결정용.

## 결론 먼저

**가독성은 "쓸 수 있게" 만들고, 이끌림은 "다시 열게" 만든다. 둘은 다른 층이다.**
지금 타비는 토스식 정보 층만 있고, 사람·사진·반응이 보이는 표현 층이 없다. 토스는 금융이라 신뢰가 최우선인 앱이고, 인스타·샤오홍슈·오늘의집·Beli가 끄는 힘은 시스템의 정갈함이 아니라 아래 다섯 가지에서 나온다.

1. **사람이 만든 사진이 화면의 주인공** — 샤오홍슈 콘텐츠의 약 90%가 사용자 제작, 오늘의집 집들이 사진은 전부 일반인. "평범한 사람의 예쁜 것"이 전문가 사진보다 공감을 끈다.
2. **다음에 뭐가 나올지 모름(가변 보상)** — 피드는 끝없이 바뀌는 사용자 콘텐츠라 질리지 않는다(Hook 모델의 "사냥 보상"). 고정 메뉴·목록은 금방 예측된다.
3. **내가 남긴 것이 쌓이고 반응이 온다(투자 + 부족 보상)** — 좋아요·댓글·랭킹·뱃지. Beli는 별점 대신 "이전 가게보다 좋았나?" 비교 랭킹과 친구 피드, 기록 수 순위로 Gen Z(사용자 80%가 35세 미만)를 잡았다. Polarsteps는 여행이 자동으로 지도와 "여행책"이 된다.
4. **만지는 맛(촉감·움직임)** — 2025~26 흐름은 "기능적 맥시멀리즘": 탭하면 튀는 체크, 햅틱, 에어비앤비의 움직이는 3D 아이콘(Lava). 단 300ms 이하로 짧고 의미 있게.
5. **말투와 정체성** — 무신사 분석: MZ는 상품력보다 "이미지와 소통, 제작 스토리"를 본다. 앱이 친구처럼 말하고, 내 취향·여행 이력이 프로필이 된다.

미학-사용성 효과(예쁜 화면을 더 쓰기 쉽다고 느낌)와 노먼의 세 층(본능·행동·성찰)으로 보면, 타비는 **행동 층(쓰기 쉬움)은 좋고 본능 층(첫눈에 끌림)과 성찰 층(내 것이라는 느낌)이 비어 있다.**

## 참고 앱에서 가져올 것

| 앱 | 끄는 힘 | 타비에 맞게 |
|---|---|---|
| 샤오홍슈·Lemon8 | 2열 피드, **표지 사진 + 큰 제목 글자**가 클릭을 부름. 검색 엔진처럼 씀(여행 전 조사) | 타비톡 사진 글을 2열 표지 피드로. 장소·도시 검색 결과에 "사람들의 후기 표지" |
| 오늘의집 | 사진 탭은 인스타처럼 가볍게 올림, 사진 속 상품 태그 → 구매, 매달 기록 챌린지 | 사진 속 **장소 태그** → 장소 상세·일정 추가. 이벤트 게시판(이미 만듦)을 월간 챌린지로 |
| Beli | 비교 랭킹(게임), 친구 피드, 기록 수 순위 | "다녀온 곳" 기록 → 내 도시별 순위·뱃지. 리뷰를 별점 대신 짧은 반응으로 |
| Polarsteps | 여행이 자동으로 지도 경로 + 여행책 | 여행기록을 지도 경로 + 사진 앨범 카드로, 공유하기 좋은 한 장 |
| 에어비앤비 2025 | 정갈한 바탕 위 일부 요소만 입체·움직임 | 홈 도구·카테고리 아이콘만 입체/움직임, 나머지는 지금처럼 |
| 인스타그램 | 사람·얼굴·프로필이 먼저, 하트 터지는 반응 | 글쓴이 프로필 사진·닉네임을 크게, 좋아요 애니메이션 |

## 제안 — "두 겹 시스템"

지금 시스템을 버리지 않는다. **정보 층(토스)** 은 일정·번역·환율·설정·상세 정보에 그대로 두고, **표현 층** 을 새로 정의해 홈 상단·타비톡·여행기록·프로필에만 쓴다.

| 표현 층 요소 | 규칙(초안) |
|---|---|
| 표지 카드 | 사진 4:5, 아래 3분의 1에 큰 제목(흰 글자 + 그라데이션), 작성자 아바타·닉네임 |
| 2열 피드 | 높이가 다른 카드(메이슨리), 타비톡 사진 글·후기·이벤트 |
| 반응 | 좋아요 하트 팝(햅틱 + 200ms 스케일), 저장 토스트, 연속 기록 |
| 정체성 | 프로필 = 다녀온 도시 지도 + 뱃지 + 내 사진 그리드 |
| 브랜드 말투 | 친근한 반말 섞인 짧은 문구는 표현 층에서만(정보 층은 지금처럼 정중) |
| 색 | 정보 층은 무채색 + 레드. 표현 층은 사진이 색을 담당 — 새 색을 늘리지 않음 |
| 움직임 | motion에 `pop`(반응) 추가 후보. 300ms 이하 |

주의: 화려함은 마디아 연구(madia.md)의 "가독성 1순위·절제"와 충돌하지 않게 — 표현은 **사진과 반응**에서 나오고, 글자·색 규칙은 그대로 지킨다.

## 먼저 할 일 후보(사용자 결정)

1. **타비톡 사진 피드**(2열 표지) — 지금 타비톡은 글자 게시판이라(2026-11-07 사용자가 글자형으로 정함) 이끌림이 가장 약한 곳. 게시판 목록은 글자 유지, "사진" 탭만 추가하는 안도 가능.
2. **좋아요·저장 반응 애니메이션 + 햅틱** — 작고 전 화면에 효과.
3. **여행기록을 여행책으로** — 지도 경로 + 사진 + 공유 카드.
4. **프로필을 내 여행 정체성으로** — 다녀온 도시·뱃지.

## 출처

- 트렌드: [Tactile Maximalism (aufaitux)](https://www.aufaitux.com/blog/tactile-maximalism-gen-z-ui/), [Mobile UI/UX trends 2026](https://www.designstudiouiux.com/blog/mobile-app-ui-ux-design-trends/), [Gen Z design trends (boundev)](https://www.boundev.ai/blog/gen-z-design-trends-branding) — 업체 블로그라 의견으로 볼 것
- 에어비앤비: [Bloomberg](https://www.bloomberg.com/news/articles/2025-06-13/apple-airbnb-ditch-flat-app-icons-for-new-3d-ui-design), [Overmatter](https://www.overmatter.design/blog/the-airbnb-update-when-ui-design-doubles-as-brand-and-business-strategy)
- 샤오홍슈: [WalktheChat](https://walkthechat.com/xiaohongshu-little-red-book-fostering-e-commerce-via-word-mouth/), [Influchina 여행](https://influchina.com/xiaohongshu-marketing-strategies-for-the-travel-industry/)
- Lemon8: [David Vasquez](https://thisisdavidvasquez.substack.com/p/a-deep-dive-on-lemon8-bytedances), [Hootsuite](https://blog.hootsuite.com/what-is-lemon8/)
- Beli: [Wikipedia](https://en.wikipedia.org/wiki/Beli_(app)), [YPulse](https://www.ypulse.com/newsfeed/2025/09/23/beli-is-gen-z-and-millennial-foodies-new-yelp/), [Taste](https://tastecooking.com/beli-invites-the-loneliest-generation-to-dine-out/)
- Polarsteps: [Polarsteps News](https://www.polarsteps.com/news/20-million-travelers-and-counting-tech-success-story-polarsteps-celebrates-its-fast-growing-community)
- 오늘의집: [오픈애즈](https://www.openads.co.kr/content/contentDetail?contsId=16005), [브런치 thesmc](https://brunch.co.kr/@thesmc/64)
- MZ 패션앱: [오픈서베이 2026](https://blog.opensurvey.co.kr/trendreport/mz-fashion-2026/)
- 이론: [Emotional design (Wikipedia)](https://Www.Wikipedia.org/wiki/Emotional_design), [Hook model (Amplitude)](https://amplitude.com/blog/the-hook-model)
