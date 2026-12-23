# 장소 목록 순서(추천·정렬 알고리즘) 공부와 우리 앱 적용안

> 2026-12-23 사용자: "관광 맛집 카페 들어가도 지금은 도쿄가 디폴트인데 지도 기준으로 하는 것보단 추천 알고리즘을 다듬어야 할 필요가
> 있는 것 같아. 추천 알고리즘 내지는 배열 알고리즘에 대해서 공부할 필요가 있겠어"
>
> 이 문서: ① 지금 우리 앱이 장소를 어떤 순서로 보여 주는지 ② 여행·지도·쇼핑 서비스들이 어떻게 하는지(블로그·논문)
> ③ 핵심 개념을 쉬운 말로 ④ 우리 데이터에 맞춘 1·2·3단계 계획(공식·숫자 포함). 1단계는 서버 브랜치
> `autopilot/ranking-v1`에 구현해 둠(main에 안 올림, 결재 대기).

## 0. 세 줄 요약

1. 지금 순서는 "추천"이 아니라 사실상 **사진 주소 글자순**이다. 인기 숫자(trending_score, review_count)가 13만 곳 거의 전부 0이라서다.
2. 업계 공통 뼈대는 **관련성(맞는 종류·지역) × 품질(별점을 리뷰 수로 보정) × 인기(로그로 눌러서) × 거리·맥락 → 다양성 재정렬(같은 브랜드 반복 금지)** 이다. 처음부터 머신러닝(ML)이 아니라, 손으로 만든 점수 공식 → 기록(로그) 쌓기 → 학습 순서로 간다.
3. 우리에게 가장 큰 구멍은 공식이 아니라 **신호(데이터)가 비어 있는 것**이다. 2단계의 핵심은 OSM에서 버린 정보(브랜드·위키백과 연결·영업시간) 되살리기와, 앱에서 "본 것·누른 것·저장한 것" 기록 남기기다.

## 1. 지금 우리 앱은 어떻게 줄 세우나

| 화면 | 부르는 API | 지금 순서 |
|---|---|---|
| 검색 탭 → 관광·맛집·카페·쇼핑(지도+시트) | `GET /places?minLat…&category=` (앱 `usePlacesInBounds.ts`) | 지도 상자 안에서 '사진 주소순' 300곳 + '인기순' 300곳을 받아 `rankByPhoto`: 그 가게 사진 → 브랜드 사진(브랜드 번갈아) → 사진 없음 |
| 홈 타비PICK, 목록형 | `GET /places?region=&limit=30&offset=` (앱 `usePlaces.ts`) | DB 정렬 `thumbnail_url 내림차순 → source → trending_score → review_count → id` |
| 유튜버 추천 | 앱이 Supabase `youtuber_places`를 직접(67곳) | 앱이 목록 맨 앞에 붙임 |

- **"도쿄가 기본"인 이유**: 카테고리 지도는 `categoryStartRegion(city)`로 시작 화면을 정한다. 여행이 없거나 도시를 모르면 `DEFAULT_CITY`(도쿄) 중심 0.6도 상자다. 즉 "어디를 보여 줄지"는 지도 상자, "무슨 순서로"는 위 정렬이 정한다. 사용자의 말대로 **상자 안 순서**가 비어 있는 게 문제다.
- 순서에 쓸 수 있는 열(`places`): `review_count`, `view_count`, `booking_count`, `trending_score`, `local_pick_score`, `thumbnail_url`, `source`(curated 150 / osm 13.2만), `category`, 좌표, `extra`(시설 전용). 별점은 `place_reviews`에서 평균.
- 실제로는 OSM 13.2만 곳은 임포트 때 숫자를 전부 0으로 넣었다(`scripts/importOsmPlaces.js`). 사진도 빈 글자(''). **신호가 있는 곳은 curated 150곳과, 브랜드 대표 사진·핫페퍼 사진이 붙은 곳뿐**이다.
- 임포트 때 OSM 태그 중 `brand`, `brand:wikidata`, `wikipedia`/`wikidata`, `opening_hours`, `cuisine`, `amenity=fast_food`를 버렸다. 이것들이 2단계의 보물이다(아래 4절).

## 2. 다른 서비스들은 어떻게 하나

### 2-1. Airbnb (숙소 검색)
- 처음엔 손으로 만든 점수 → GBDT(결정 나무 묶음) → 신경망 순으로 바꿨다. GBDT로 크게 오른 뒤 정체돼 딥러닝으로 갔다고 직접 썼다. 교훈: **단순한 모델로 시작하고, 기록이 쌓인 뒤에 복잡하게** ([Applying Deep Learning To Airbnb Search, 2018](https://arxiv.org/pdf/1810.09591)).
- 다양성: 상위 결과가 가격·위치가 비슷한 숙소로만 차면, 그게 마음에 안 드는 손님은 다 놓친다. 휴리스틱(규칙)으로 시작해 "위에 이미 놓인 것들"을 보고 다음 칸을 고르는 모델로 갔다 ([Managing Diversity in Airbnb Search, KDD 2020](https://ar5iv.labs.arxiv.org/html/2004.02621), [Learning To Rank Diversely, 2022](https://ar5iv.labs.arxiv.org/html/2210.07774), [블로그](https://medium.com/airbnb-engineering/learning-to-rank-diversely-add6b1929621)). 핵심 문장: "각 항목을 따로 점수 매겨 줄 세우면 된다"는 가정이 틀렸다 — **한 칸의 가치는 위에 뭐가 있는지에 따라 달라진다.**
- 사진: 사진의 미적 점수와 방 종류 분류로 첫 사진을 고르고, 사진 품질은 순위 모델의 입력이다 ([When a Picture Is Worth More Than Words](https://medium.com/airbnb-engineering/when-a-picture-is-worth-more-than-words-17718860dcc2), [Categorizing Listing Photos](https://medium.com/airbnb-engineering/categorizing-listing-photos-at-airbnb-f9483f3ab7e3)). 연구에서도 **대표(첫) 사진의 효과가 나머지 사진보다 훨씬 크다** ([Management Science, 사진 배치 연구](https://pubsonline.informs.org/doi/fpi/10.1287/mnsc.2022.4616)).

### 2-2. Expedia·Booking·Tripadvisor (호텔)
- Expedia는 일부 검색(공개 데이터셋 기준 약 30%)을 **일부러 무작위 순서**로 보여 줘서 "위에 있어서 눌린 것"과 "좋아서 눌린 것"을 구분하는 학습 자료로 썼다. 매출이 줄어도 그 값을 치렀다 ([Ursu, Expedia 순위 연구](https://knowledge.uchicago.edu/record/1646/files/Ursu_uchicago_0330D_13283.pdf), [Expedia 2013 데이터셋을 쓴 위치 편향 연구](https://arxiv.org/pdf/2605.17238)).
- Tripadvisor 호텔 검색의 위치 편향 보정 연구 ([Handling Position Bias for Unbiased LTR in Hotels Search, 2020](https://arxiv.org/pdf/2002.12528)).
- Booking.com은 ML 150개를 A/B 시험으로 검증한 교훈을 정리했다: **모델 점수(오프라인)가 좋아져도 사업 지표가 안 오를 수 있다**, 응답 속도가 30% 늦어지면 전환율 약 0.5% 손해 ([150 Successful ML Models, KDD 2019 요약](https://blog.acolyer.org/2019/10/07/150-successful-machine-learning-models/)). 우리에게: 순서 계산 때문에 서버가 느려지면 안 된다.
- Tripadvisor 인기 순위(Popularity Index)는 **리뷰의 별점(품질)·최근성·수(양)** 세 가지로 만든다. 2016년엔 "최근 좋은 리뷰 몇 개로 갑자기 치고 올라오는 곳"을 막으려고 **양과 꾸준함**의 비중을 키웠다. 양은 그 자체보다 "점수를 얼마나 믿을지(신뢰도)"로 쓴다 ([Tripadvisor 사이트 작동 방식](https://www.tripadvisor.com/pages/service_en.html), [2016 개편 Q&A](https://www.hospitalitynet.org/opinion/4075902/2016-update-to-the-tripadvisor-popularity-index-algorithm-q-a), [해설](https://www.hospitalitynet.org/opinion/4120110/how-your-tripadvisor-ranking-is-calculated-and-how-to-improve-it)). → 이게 바로 아래 '베이즈 평균'이다.

### 2-3. Google 지도·Yelp (지도 검색)
- Google 지역 검색은 공식적으로 **관련성(Relevance)·거리(Distance)·유명도(Prominence)** 세 가지. 유명도엔 웹 언급·리뷰 수·별점이 들어간다 ([Google 비즈니스 프로필 도움말](https://support.google.com/business/answer/7091?hl=en)).
- Yelp도 신호를 **거리·품질·관련성** 세 묶음으로 나누고, 간단한 함수에서 학습 순위(LTR)로 옮겼다 ([Yelp: Learning to Rank for Business Matching](https://engineeringblog.yelp.com/2014/12/learning-to-rank-for-business-matching.html), [핵심 검색을 Elasticsearch로](https://engineeringblog.yelp.com/2017/06/moving-yelps-core-business-search-to-elasticsearch.html)). 외부 감사 연구는 리뷰 수·별점이 순위에 들어가고, 동네별 편향이 생길 수 있음을 보였다 ([Auditing Yelp's Business Ranking](https://arxiv.org/html/2308.02129v2)).
- 우리에게: "관련성"은 이미 카테고리·지도 상자로 거르고 있다. **남은 건 유명도(품질+인기)와 거리·맥락**이다.

### 2-4. 쿠팡·Amazon (쇼핑 목록)
- 쿠팡 검색은 후보 뽑기(리트리벌) → 랭킹 함수/ML로 순위, **중복 상품 줄이기**를 따로 다룬다 ([쿠팡 인덱싱 플랫폼 글](https://www.theteams.kr/teams/8226/post/73242), [중복 상품 벡터 모델 비교](https://yozm.wishket.com/magazine/detail/2242)). 한편 공정위는 랭킹을 인위적으로 조작해 자체 상품을 올린 것을 제재했다 ([정책브리핑](https://m.korea.kr/briefing/policyBriefingView.do?newsId=156635544)) — **순서 규칙에 '우리가 밀고 싶은 것'을 몰래 섞지 말 것**(광고·제휴는 표시).
- Amazon "이 상품을 본 사람이 본 상품"은 상품-상품 협업 필터링(item-to-item CF)이다. 사람 수가 늘어도 계산이 커지지 않는다 ([Linden et al., 2003](https://www.cs.umd.edu/%7Esamir/498/Amazon-Recommendations.pdf)). 우리에게: 여행 일정·즐겨찾기가 쌓이면 "이 장소를 일정에 넣은 사람이 함께 넣은 장소"를 만들 수 있다(3단계).

## 3. 핵심 개념 (쉬운 말)

### 3-1. 별점 vs 인기 — 리뷰 1개짜리 5점을 1등으로 두지 않기
- 평균 별점만으로 줄 세우면 리뷰 1개 5점짜리가 리뷰 500개 4.6점을 이긴다. 리뷰 수로 줄 세우면 오래된 체인이 늘 1등이다 ([Evan Miller, How Not To Sort By Average Rating](https://www.evanmiller.org/how-not-to-sort-by-average-rating.html)).
- **베이즈 평균(Bayesian average)**: 모든 가게에 "보통 별점 m짜리 가상 리뷰 C개"를 미리 깔아 둔다.
  `보정 별점 = (C·m + n·평균) / (C + n)` (n = 리뷰 수). 리뷰가 적으면 m 근처, 많으면 진짜 평균. IMDb Top 250이 쓰는 방식으로 알려져 있다 ([Evan Miller, Bayesian Average Ratings](https://evanmiller.org/bayesian-average-ratings.html)).
- **윌슨 하한(Wilson lower bound)**: "좋아요 비율의 95% 신뢰구간 아래쪽 끝"으로 줄 세운다. 좋아요/싫어요(2단) 평가에 맞고, 별 5단은 Miller가 따로 정리 ([Ranking Items With Star Ratings](https://www.evanmiller.org/ranking-items-with-star-ratings.html)). 리뷰 0개면 0이라 새 가게가 늘 꼴찌가 되는 단점([해설](https://medium.com/tech-that-works/wilson-lower-bound-score-and-bayesian-approximation-for-k-star-scale-rating-to-rate-products-c67ec6e30060)).
- 우리 선택: **베이즈 평균**. 별 5단이고, 리뷰가 거의 없는 지금은 "리뷰 0 = 보통"이 공정하다.
- 인기 숫자(조회·리뷰 수)는 **로그(log)로 눌러서** 더한다. 조회 1000은 10의 100배가 아니라 "조금 더 인기". 안 누르면 큰 가게 하나가 모든 걸 덮는다.

### 3-2. 최근성(시간 감쇠, time decay)
- Hacker News: `점수 = (추천-1) / (경과시간+2)^1.8` — 시간이 지나면 거듭제곱으로 가라앉는다 ([Righto: HN 공식 분석](https://www.righto.com/2009/06/how-does-newsyc-ranking-work.html), [amix 정리](https://gist.github.com/amix/5282957), [실제 운영은 벌점 등 더 있음](https://www.righto.com/2013/11/how-hacker-news-ranking-really-works.html)).
- Reddit "hot": `log10(추천) + 올린시각/45000초` — 추천 10배 = 12.5시간 늦게 올린 것과 같음 ([Salihefendic 정리](https://medium.com/hacking-and-gonzo/1d9b0cf2c08d)).
- 장소는 글처럼 빨리 낡지 않는다. 쓸 곳은 **"요즘 뜨는"(trending) 점수**: 최근 7~30일 조회·저장에 반감기(half-life) 14일 정도의 지수 감쇠 `w = 0.5^(경과일/14)`. 타비톡 인기글(`utils/hotPosts.js`)도 같은 계열.

### 3-3. 거리 감쇠(distance decay)
- 가까울수록 가점. 보통 `exp(-거리/d0)` 또는 `1/(1+거리/d0)`. 걷는 여행이면 d0 ≈ 1~1.5km, 도시 전체 목록이면 거리 항을 약하게. Google·Yelp 둘 다 거리를 세 기둥 중 하나로 둔다(2-3).
- 기준점이 중요: 지금 위치(여행 중) / 오늘 일정의 장소들(일정 경로) / 숙소 / 도시 중심. 여행 앱은 "**내 오늘 동선에서 몇 분**"이 가장 설득력 있다.

### 3-4. 다양성 재정렬(diversity re-ranking)
- **MMR(Maximal Marginal Relevance)**: 한 칸씩 고르되, `λ·점수 − (1−λ)·이미 고른 것과의 최대 유사도`가 큰 것을 고른다. λ=1이면 그냥 점수순, 0이면 최대한 다르게 ([Carbonell & Goldstein, SIGIR 1998](https://www.cs.cmu.edu/~jgc/publication/MMR_DiversityBased_Reranking_SIGIR_1998.pdf)).
- **주제 다양화**: 정확도는 조금 떨어져도 사용자 만족은 올랐고, **적당한 수준에서 만족이 최고**였다(너무 섞으면 오히려 별로) ([Ziegler et al., WWW 2005](https://archives.iw3c2.org/www2005/proceedings/docs/p22.pdf)).
- 실무형 규칙: ① **같은 브랜드는 앞 N칸에 1번**(체인 중복 제거) ② 카테고리 섞기(관광 목록이면 신사·전망대·박물관 번갈아) ③ 위치 흩기(한 골목에 몰리지 않게). 유사도를 "같은 브랜드면 1, 아니면 0"으로 두면 MMR이 곧 체인 벌점이다.

### 3-5. 사진 품질
- 여행·숙소에서 사진은 가장 강한 클릭 신호 중 하나다(2-1). 우리 사용자도 "목록은 사진 있는 곳 위주로"(2026-12-23)라고 했다.
- 단계: 있음/없음 → **그 가게만의 사진 > 브랜드 대표 사진 > 없음** → (나중) 해상도·밝기·흐림 같은 품질 점수.

### 3-6. 위치 편향(position bias)
- 사람은 위에 있어서 누른다. 눈동자 추적 실험에서 클릭은 "상대적으로는 쓸 만하지만 그대로 믿으면 편향"이었다 ([Joachims et al., SIGIR 2005](https://www.sigir.org/wp-content/uploads/2017/06/p003.pdf)).
- 그래서 클릭 수를 그대로 인기 점수에 넣으면 "1등이 계속 1등"인 되먹임이 생긴다. 대책: 칸별 노출 기록을 같이 남겨 **"노출 대비 클릭"** 으로 보기, 위 칸의 클릭은 할인(IPS 가중치), 소량 무작위 섞기(Expedia 방식).

### 3-7. 개인화·여행 맥락
- 여행 앱의 맥락: **여행 도시·날짜(계절, 요일), 일정 경로, 시간대(점심·저녁·밤), 영업 중인지, 이미 일정/즐겨찾기에 넣었는지, 같이 가는 사람**. POI 추천 연구도 지리·시간 영향이 품질을 올린다고 정리한다 ([Sánchez & Bellogín 조사](https://arxiv.org/pdf/2106.10069v2.pdf), [여행 중 추천 조사 Wang·Höpken·Jannach](https://arxiv.org/abs/2308.07426v2)).
- 쉬운 것부터: 11~14시·17~21시엔 맛집 상단에 "지금 영업 중" 가산, 이미 일정에 넣은 곳은 아래로(또는 표시), 여행 날짜가 벚꽃·단풍철이면 공원·정원 가산.

### 3-8. 콜드 스타트(cold start)와 탐색(exploration)
- 새 가게·새 사용자는 기록이 없다. 베이즈 평균의 m(보통)과 "편집자 추천(curated)", 외부 유명도(위키백과 연결, 미슐랭·타베로그 같은 외부 목록)로 메운다.
- 기록이 생기면 "잘 모르는 곳도 가끔 보여 줘야" 진짜 좋은지 알 수 있다. **엡실론-그리디(ε-greedy)**: 10칸 중 1칸(ε=0.1)은 덜 알려진 후보. **톰슨 샘플링(Thompson sampling)**: 가게마다 "클릭률의 믿음 분포(Beta(1+클릭, 1+미클릭))"에서 한 번씩 뽑아 줄 세움 — 덜 알려진 곳이 자연스럽게 가끔 올라온다 ([Russo et al., A Tutorial on Thompson Sampling](https://arxiv.org/pdf/1707.02038)).

### 3-9. 평가 — 바꾸면 좋아졌는지 어떻게 아나
- 오프라인: **NDCG@10**(좋은 것이 위에 있을수록 점수, 아래 칸일수록 log로 할인) ([Järvelin & Kekäläinen, 2002](https://www.fi.muni.cz/~xkohout7/Research/clanky_cizi/evaluation/p422-jarvelin.pdf)). 다양성은 **목록 안 유사도(ILS)**(낮을수록 다양)·"앞 10칸 서로 다른 브랜드 수".
- 온라인: **A/B 시험**. 사용자 반을 나눠 상세 진입률·일정 추가율·저장률을 본다. **가드레일(guardrail)**: 응답 시간, 빈 목록 비율, 이탈률이 나빠지면 중단, 그리고 반이 정말 반으로 나뉘었는지(SRM) 검사 ([Kohavi et al., Trustworthy Online Controlled Experiments, 21장](https://www.cambridge.org/core/books/trustworthy-online-controlled-experiments/metrics-for-experimentation-and-the-overall-evaluation-criterion/4EA73D169EC43B58991D6824717E8FD3)).
- 우리 규모(사용자 7명)에선 A/B가 통계적으로 의미가 없다. 당분간은 **"도시×카테고리 12장 스크린샷 점검표"**(앞 10칸에 같은 브랜드? 사진 비율? 유명한 곳이 보이나?)로 사람 눈 평가 + 기록만 쌓기.

## 4. 우리 데이터 지도

| 신호 | 어디 | 지금 상태 | 쓰는 단계 |
|---|---|---|---|
| 사진 | `places.thumbnail_url`, 핫페퍼 사진 | curated + 브랜드 대표 사진 + 핫페퍼(맛집·카페) | 1 |
| 브랜드(체인) | 같은 사진 주소, 지점명 뗀 이름 | 추정만 가능. OSM `brand` 태그는 버림 | 1(추정) → 2(태그) |
| 별점·리뷰 수 | `place_reviews`, `review_count` | 거의 0 | 1(베이즈로 안전하게) |
| 조회 수 | `view_count` | 상세 열람 시 올라감(중복 방지 있음) | 1 → 2(감쇠) |
| trending / local_pick / booking | `places` 열 | curated 일부만 값 | 1 |
| 편집자 추천 | `source='curated'` | 150곳 | 1 |
| 유튜버 추천 | `youtuber_places`(67곳, 앱이 직접) | 앱이 맨 앞에 붙임 | 2(서버로 합치기) |
| 즐겨찾기·일정 넣기 | `favorites`, `schedules` | 행 수 적음 | 2(인기 신호) → 3(함께 넣은 장소) |
| 외부 유명도 | OSM `wikipedia`/`wikidata` 태그 | 버림 | 2(관광 가산) |
| 영업시간 | OSM `opening_hours` | 버림 | 2(지금 영업 중) |
| 노출·클릭 기록 | 없음 | 없음 | 2(쌓기) → 3(학습) |

## 5. 단계 계획

### 1단계 — 지금 데이터만으로 (서버 브랜치 `autopilot/ranking-v1`, 구현·테스트 완료, main 반영은 결재 대기)

`utils/rankPlaces.js`(순수 함수):

```
보정별점 = (5·3.8 + n·평균) / (5 + n)                     ← 베이즈 평균, n = 리뷰 수
점수 = 1.0·(보정별점 − 3.8)
     + 0.6·ln(1+리뷰 수) + 0.3·ln(1+조회 수) + 0.4·ln(1+trending) + 0.3·ln(1+local_pick) + 0.2·ln(1+예약)
     + 사진(그 가게 사진·핫페퍼 2.0 / 브랜드 대표 사진 1.0 / 없음 0)
     + 직접 고른 곳(curated) 0.5
```

재정렬(MMR의 간단판): 한 칸씩 고를 때 `점수 − 1.5 × (그 브랜드가 이미 나온 횟수)`가 가장 큰 것. 단 **같은 브랜드는 앞 10칸 안에 한 번만**(다른 후보가 남아 있는 한). 브랜드 = 목록 안에서 같은 사진 주소를 2곳 이상이 쓰거나, 지점명("渋谷店", "시부야점")을 뗀 이름이 같은 곳.

| 숫자 | 값 | 뜻 / 고르는 이유 |
|---|---|---|
| m(보통 별점) | 3.8 | 일본 맛집 리뷰 평균대. 리뷰가 쌓이면 실제 평균으로 바꿈 |
| C(가상 리뷰 수) | 5 | 리뷰 1개 5점(3.97) < 리뷰 50개 4.6점(4.53) |
| 사진 2.0 | | 리뷰 30개 4.5점 가게(≈2.7)는 사진 없어도 사진만 있는 무명 가게(2.0)를 이김 |
| 체인 벌점 1.5 / 창 10칸 | | 앞 화면(시트 약 5~6칸 + 지도 핀)에 맥도날드가 두 번 안 보이게 |

적용 범위와 맞바꾼 것:
- **지도 영역 조회**(관광·맛집·카페·쇼핑 지도): 후보 최대 600곳을 받아 서버에서 통째로 점수·재정렬 → 효과가 가장 큼. 이 조회는 원래 offset을 안 써서 페이지 문제 없음.
- **목록 조회**(limit/offset): **받은 한 페이지 안에서만** 순서를 바꿈. 페이지 경계는 DB 정렬(…→ id)이 그대로 정하므로 중복·누락이 없다. 대신 2쪽의 좋은 가게가 1쪽으로 올라오지 못한다 → 2단계의 DB 점수 열로 해결.
- 서버 쪽 유튜버 가산은 못 넣었다(유튜버 추천은 앱이 Supabase에서 따로 받아 맨 앞에 붙임). 앱 쪽 순서는 그대로.
- DB 마이그레이션 없음, 응답 모양 그대로.

### 2단계 — 신호 되살리기 + 전체 순서를 DB에서 (1~2주)

1. **OSM 태그 되살리기**: `importOsmPlaces.js`가 버린 `brand`, `brand:wikidata`, `wikidata`, `wikipedia`, `opening_hours`, `cuisine`, `amenity`(fast_food 구분)를 `extra`에 넣어 다시 임포트(기존 행은 osm_id로 갱신만). 효과: 체인 판별이 추정 → 정확, 관광지는 "위키백과 문서 있음 = 유명" 가산(+1.0), 맛집은 fast_food 감점(−0.5), "지금 영업 중" 가산.
   → **구현(2026-12-23, 서버 autopilot/ranking-v2-tags 1618969, 결재 대기)**: 태그는 `extra.osm` 아래에 보존(extra 최상위는 시설 CSV 칸이라 앱 상세가 그대로 그림 — 상세 응답에선 extra.osm을 뗌). 다시 돌려도 안전(기존 행은 extra.osm만 합침, `--update-tags-only`는 새 행 없이 태그만), 옛 스크립트가 thumbnail_url·view/review_count를 덮던 문제도 고침. 브랜드 판별 순서 brand:wikidata → brand → 1단계 추정. 점수: 관광 wikidata/wikipedia +1.0, 맛집 fast_food −0.5, 지금(일본 시간) 영업 중 +0.3(utils/openingHours.js가 확실히 읽는 꼴만 — PH·sunrise 등은 모름=가산 없음). 태그 없으면 1단계와 같은 순서. 재임포트는 main 반영 뒤에만(사용자가 .env 있는 곳에서 실행). 아래 SQL의 `extra ? 'wikidata'`는 `(extra->'osm') ? 'wikidata' or (extra->'osm') ? 'wikipedia'`로.
2. **DB 점수 열**(사용자 할 일 — 아래 SQL을 Supabase SQL 편집기에서 실행, Claude는 실행 안 함):

```sql
-- 2단계 초안: 페이지 전체 순서를 점수로 (아직 실행하지 않음)
alter table places add column if not exists rank_score real not null default 0;
create index if not exists places_cat_rank_idx on places (category, rank_score desc, id);
-- 하루 한 번(관리자 스크립트) 다시 계산: 1단계 공식에서 '사진·리뷰·조회·curated·브랜드 감점'까지 SQL로
update places p set rank_score =
    0.6 * ln(1 + coalesce(review_count,0)) + 0.3 * ln(1 + coalesce(view_count,0))
  + 0.4 * ln(1 + greatest(coalesce(trending_score,0),0)) + 0.3 * ln(1 + greatest(coalesce(local_pick_score,0),0))
  + case when thumbnail_url like 'https://%' then 1.5 else 0 end
  + case when source = 'curated' then 0.5 else 0 end
  + case when extra ? 'wikidata' then 1.0 else 0 end;
```
   그 뒤 목록 정렬을 `rank_score desc, id`로 바꾸면 offset 페이지도 전체 순서가 맞는다(페이지 안 체인 재정렬은 1단계 그대로).
3. **유튜버 추천을 서버 순서 안으로**: `/places`가 `youtuber_places`를 같은 점수 체계로 합쳐(가산 +1.0) 내려 주고, 앱의 "맨 앞에 붙이기"는 제거.
4. **여행 맥락 가산**(요청에 tripCity·날짜·일정 좌표가 있을 때): `+1.0·exp(−오늘 일정 동선까지 거리/1.2km)`, 식사 시간대 맛집 영업 중 +0.5, 이미 일정·즐겨찾기에 있는 곳 −1.0(이미 앎).
5. **"요즘 뜨는" 점수**: 상세 열람·즐겨찾기·일정 추가를 날짜별로 세고 `Σ 가중치 × 0.5^(경과일/14)`(즐겨찾기 3, 일정 5, 열람 1)를 trending_score에 매일 덮어쓰기.
6. **기록 쌓기**: 목록 응답마다 "요청 id, 칸 번호, 장소 id"를 남기고(노출), 상세 진입·저장·일정 추가 때 요청 id를 같이 보냄(클릭). 이게 있어야 3단계가 가능. 개인정보처리방침 갱신 필요(docs/research/data-flow.md).

### 3단계 — 배우는 순서 (사용자·기록이 충분해진 뒤)

- 기록으로 **"노출 대비 진입·저장률"** 을 칸 위치 보정(IPS)해서 계산, 1·2단계 가중치를 로지스틱 회귀/GBDT(LightGBM의 LambdaMART)로 학습. Airbnb처럼 단순 모델 → 복잡 모델.
- **탐색**: 앞 10칸 중 1칸은 톰슨 샘플링으로 덜 알려진 후보(새 가게가 영원히 묻히지 않게).
- **함께 넣은 장소**: 일정에서 같은 날 자주 같이 들어간 장소 쌍 → 상세 화면 "이 장소와 같이 가는 곳", 일정 화면 추천(Amazon 상품-상품 방식).
- **평가**: NDCG@10(저장·일정 추가를 정답으로), 앞 10칸 서로 다른 브랜드 수, A/B(상세 진입률·일정 추가율, 가드레일: 응답 시간·빈 목록·이탈).

## 6. 사용자에게 물어볼 것 / 할 일

- [ ] 1단계 서버 브랜치(`autopilot/ranking-v1`)를 main에 합쳐 배포할지(합치면 Render 자동 배포). 합친 뒤 도시×카테고리 스크린샷으로 확인.
- [ ] "같은 브랜드는 앞 10칸에 한 번" — 적당한지(5칸·20칸?). 사진 없는 가게가 체인 둘째 매장보다 먼저 나오는 게 괜찮은지.
- [ ] 2단계 1번(OSM 재임포트, Overpass를 도시별로 다시 부름)과 2번 SQL 실행 시점.
- [ ] 노출·클릭 기록을 남겨도 되는지(개인정보처리방침에 한 줄 추가).

## 7. 출처 모음

- Airbnb: [Applying Deep Learning To Airbnb Search](https://arxiv.org/pdf/1810.09591) · [Managing Diversity in Airbnb Search](https://ar5iv.labs.arxiv.org/html/2004.02621) · [Learning To Rank Diversely](https://ar5iv.labs.arxiv.org/html/2210.07774) · [블로그](https://medium.com/airbnb-engineering/learning-to-rank-diversely-add6b1929621) · [사진 미적 점수](https://medium.com/airbnb-engineering/when-a-picture-is-worth-more-than-words-17718860dcc2) · [사진 분류](https://medium.com/airbnb-engineering/categorizing-listing-photos-at-airbnb-f9483f3ab7e3) · [사진 배치 연구](https://pubsonline.informs.org/doi/fpi/10.1287/mnsc.2022.4616)
- 호텔: [Ursu(Expedia)](https://knowledge.uchicago.edu/record/1646/files/Ursu_uchicago_0330D_13283.pdf) · [호텔 검색 위치 편향](https://arxiv.org/pdf/2002.12528) · [Booking.com 150개 모델](https://blog.acolyer.org/2019/10/07/150-successful-machine-learning-models/) · [Tripadvisor 작동 방식](https://www.tripadvisor.com/pages/service_en.html) · [Tripadvisor 2016 개편](https://www.hospitalitynet.org/opinion/4075902/2016-update-to-the-tripadvisor-popularity-index-algorithm-q-a)
- 지도: [Google 지역 순위](https://support.google.com/business/answer/7091?hl=en) · [Yelp LTR](https://engineeringblog.yelp.com/2014/12/learning-to-rank-for-business-matching.html) · [Yelp 검색](https://engineeringblog.yelp.com/2017/06/moving-yelps-core-business-search-to-elasticsearch.html) · [Yelp 감사 연구](https://arxiv.org/html/2308.02129v2)
- 쇼핑: [쿠팡 검색 인덱싱](https://www.theteams.kr/teams/8226/post/73242) · [쿠팡 중복 상품](https://yozm.wishket.com/magazine/detail/2242) · [공정위 쿠팡 제재](https://m.korea.kr/briefing/policyBriefingView.do?newsId=156635544) · [Amazon item-to-item](https://www.cs.umd.edu/%7Esamir/498/Amazon-Recommendations.pdf)
- 개념: [평균 별점으로 정렬하지 말 것](https://www.evanmiller.org/how-not-to-sort-by-average-rating.html) · [베이즈 평균](https://evanmiller.org/bayesian-average-ratings.html) · [별점 순위](https://www.evanmiller.org/ranking-items-with-star-ratings.html) · [HN 공식](https://www.righto.com/2009/06/how-does-newsyc-ranking-work.html) · [Reddit hot](https://medium.com/hacking-and-gonzo/1d9b0cf2c08d) · [MMR](https://www.cs.cmu.edu/~jgc/publication/MMR_DiversityBased_Reranking_SIGIR_1998.pdf) · [주제 다양화](https://archives.iw3c2.org/www2005/proceedings/docs/p22.pdf) · [클릭 편향](https://www.sigir.org/wp-content/uploads/2017/06/p003.pdf) · [톰슨 샘플링](https://arxiv.org/pdf/1707.02038) · [NDCG](https://www.fi.muni.cz/~xkohout7/Research/clanky_cizi/evaluation/p422-jarvelin.pdf) · [A/B 가드레일](https://www.cambridge.org/core/books/trustworthy-online-controlled-experiments/metrics-for-experimentation-and-the-overall-evaluation-criterion/4EA73D169EC43B58991D6824717E8FD3) · [POI 추천 조사](https://arxiv.org/pdf/2106.10069v2.pdf) · [여행 중 POI 추천 조사](https://arxiv.org/abs/2308.07426v2)

참고: 이 환경에서 arxiv.org·medium.com 본문은 직접 열 수 없어(네트워크 설정), 논문·블로그 내용은 검색 요약과 초록 기준이다. 숫자를 인용할 땐 원문 확인 권장.
