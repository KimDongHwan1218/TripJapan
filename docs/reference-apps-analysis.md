# 탭별 참고 앱 분석 ("믹스형")

조사일: 2026-11-05. 사용자 판단: 토스형은 잘 만들었지만 타비는 **정보 + 커뮤니티 앱**이고, 모든 화면이 같아 오히려 구분이 안 간다.
토스 분석은 [toss-design-analysis.md](toss-design-analysis.md).

## 결론: 한 앱을 전체에 입히지 않는다

탭마다 사용자가 하는 일이 다르다. 하는 일에 맞는 앱을 참고하고, **기초만 공유**한다.

| 사용자가 하는 일 | 화면 | 참고 | 얼굴 |
|---|---|---|---|
| 구경하고 고른다 | 홈, 검색, 카테고리, 장소 상세 | 에어비앤비 | 사진 카드, 알약 검색바, 카테고리 바 |
| 이야기한다 | 타비톡 | 당근 동네생활 | 아바타 피드, 구분선, 칩 필터, 글쓰기 버튼 |
| 계획한다 | 일정 | 지도 앱 + Wanderlog | 지도 전체 + 끌어올리는 시트 |
| 처리한다 | 여행 만들기, 설정, 번역 등 도구 | 토스 | 회색 + 카드 + 목록 |

**공유하는 기초**: Pretendard, 타비 레드, 글자 색, 누름 반응(`Press`), 문구 규칙(해요체, 군더더기 제거).
화면이 달라도 같은 앱으로 느끼게 하는 건 이 다섯 가지다.
값은 전부 `styles/foundation.ts` 한 곳에서 온다(색·글자 8단계·아이콘 4크기·모서리·그림자). 얼굴은 탭마다 달라도 값은 다르지 않다.

## 에어비앤비 (제3자 분석 — 공식 스펙 아님)
- 카드: 테두리·그림자 없이 둥근 사진(모서리 12~14)이 곧 카드. 사진 비율 1:1 또는 20:19.
- 저장 하트: 사진 오른쪽 위, 32 원형 터치 영역.
- 평점: "★ 4.87 · 리뷰 234" 한 줄.
- 카테고리 바: 아이콘 24 + 라벨 12, 선택은 2px 밑줄, 비선택 흐리게.
- 검색: 알약 모양 + 옅은 그림자.
- 상세: 사진 전면 → 시트 → 구분선으로 나눈 섹션 → 아래 고정 예약 바.
- 색 절제: 브랜드색은 주요 버튼과 저장에만. 나머지는 #222 잉크와 회색.

## 당근 SEED (공식 문서)
- 목록 구조: Prefix / Title / Detail / Suffix. 좌우 여백 16 이상. 제목이 두 줄이면 위 정렬.
- 아바타: 이미지 없으면 기본 도형, 권장 42·48·56.
- 칩: Solid / Outline Strong / Outline Weak. 필터 묶음은 가로 스크롤 허용.
- 탭: Line + Chip 2단 구조 권장(1차 Line, 2차 Chip).
- 글자: 11~48의 14단계, 굵기 400·500·700. 500은 안드로이드 한글에서 두껍게 보일 수 있음.
- 상태: 눌림 색을 토큰으로 따로 둠, 눌림 축소 규칙 있음.

## 지도 앱 + Wanderlog
- Wanderlog: 일정과 지도가 한 몸. 일정에 넣으면 지도에 바로 나오고, 날짜별로 지도를 본다(리뷰). 지도가 가장 강한 기능으로 꼽힘.
- 시트 패턴: 지도를 전체에 깔고 위로 끌어 올리는 시트. Apple 공식 문서는 본문을 받지 못해 수치 없음 — 타비에 맞게 2단(45%/85%)으로 정함.

## 국내 여행 앱 참고 (요즘IT 2023, 오래된 글)
- 트리플: 일정 + 포켓 가이드 중심, 여행기는 일정 중심.
- 마이리얼트립: 커뮤니티에 게시판 UI, 동행 찾기·질문하기.

## 타비의 제약: 사진
에어비앤비식은 사진이 있어야 산다. DB 장소 대부분 사진이 없거나 더미다.
- 지금: 사진 없는 카드는 얇은 테두리 + 색 아이콘(배경 칸은 칠하지 않음), 도시는 보유한 사진 15장 활용.
- 제대로 하려면: 구글 Place Photos 연동(유료) 또는 큐레이션 장소 사진 확보.

## 출처
- [SEED Foundations](https://seed-design.io/foundations/llms.txt), [SEED Components](https://seed-design.io/components/llms.txt), [SEED 브랜드 공개(디자인컴퍼스)](https://designcompass.org/en/2026/07/27/daangn-seed-design-system-rebranding/)
- 제3자: [Airbnb: Trust at Scale](https://blakecrosley.com/ko/guides/design/airbnb), [Design System Analysis of Airbnb](https://getdesign.md/design-md/airbnb/preview)
- [Wanderlog 리뷰(Digital Trends)](https://www.digitaltrends.com/go/28d4a160650a20ccee36b59bee6803b96d87bb5c/?p=2645597), [Wanderlog App Store](https://apps.apple.com/sg/app/id1476732439)
- [요즘IT 여행 슈퍼앱 전략](https://yozm.wishket.com/magazine/detail/2162/)
