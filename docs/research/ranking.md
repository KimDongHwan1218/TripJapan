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
| 조회 수 | `places.view_count` | **올리는 코드 없음**(12-24 확인: 서버 `GET /places/:id`는 읽기만, `increment_views`는 니루톡 `posts.views`용). 사실상 0 | 2-관심사(`place_views`로 새로 기록) |
| trending / local_pick / booking | `places` 열 | curated 일부만 값 | 1 |
| 편집자 추천 | `source='curated'` | 150곳 | 1 |
| 유튜버 추천 | `youtuber_places`(67곳, 앱이 직접) | 앱이 맨 앞에 붙임 | 2(서버로 합치기) |
| 즐겨찾기·일정 넣기 | `favorites`, `schedules` | 행 수 적음 | 2-관심사(인기·개인 신호) → 3(함께 넣은 장소) |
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
5. **"요즘 뜨는" 점수** → 아래 **2단계-관심사**로 구체화(trending_score를 덮어쓰지 않고 별도 열 `popularity`, k-익명·사람당 상한 추가).
6. **기록 쌓기**: 목록 응답마다 "요청 id, 칸 번호, 장소 id"를 남기고(노출), 상세 진입·저장·일정 추가 때 요청 id를 같이 보냄(클릭). 이게 있어야 3단계가 가능. 관심사 기록(아래)과는 별개 — 노출 기록은 3단계 직전에. 개인정보처리방침은 [data-flow.md 8절](data-flow.md#8-추천용-앱-이용-기록2단계-관심사--처리방침-문구-초안play-답변-변화)에 같이 넣을 것.

### 2단계-관심사 — 외부 데이터 없이 우리 앱 데이터로 (2026-12-24 사용자 지시)

> 사용자: 관심사 데이터는 외부(네이버 검색 API — 약관상 저장·AI 입력 금지, 디시 크롤링 — robots가 AI 크롤러 차단)를 쓰지 않고
> **우리 앱 데이터**(검색어, 저장/즐겨찾기, 일정에 넣은 장소, 니루톡 글·좋아요, 리뷰)로 간다. 이 절은 설계(코드 수정 없음).
> 근거는 서버 main e719c2d 기준 코드·마이그레이션, 스키마는 `../TripJapan_Server/docs/DB.schema.md`(11-15 생성).

#### ① 신호별 현황 — 이미 있는 것 / 새로 기록할 것

| 신호 | 지금 있나(테이블·라우트) | 시각 정보 | 없거나 모자란 것 → 새로 기록 |
|---|---|---|---|
| 즐겨찾기 | **있음** `favorites`(user_id, place_id, created_at), 서버 `routes/favorites.js`(GET·POST·bulk·DELETE, requireAuth) | created_at 있음 | 지우면 행이 사라져 기록 없음 → 그대로 둠("지금 저장한 사람"만 세는 게 맞음) |
| 일정에 넣은 장소 | **있음** `schedules.place_id`(trip_days → trips.user_id·city·날짜), `routes/schedules.js` POST | **없음**(schedules에 created_at 없음) | `schedules.created_at` 추가. place_id는 null 가능(Google에서 고른 곳은 이름·좌표만) → 그런 곳은 신호에서 빠짐 |
| 리뷰 | **있음** `place_reviews`(place_id, user_id, rating, created_at, is_hidden), `POST /places/:id/reviews`, `utils/reviewCount.js` | 있음 | 없음(1단계에서 이미 별점·수로 씀). 관심사로는 "이 사람이 리뷰를 쓴 종류"로 추가 이용 |
| 니루톡 좋아요 | **있음** `likes`(post_id, user_id, created_at), `POST /community/posts/:id/like-toggle` | 있음 | 글↔장소 연결은 **여행후기 글의 `posts.trip_id` → 그 여행의 schedules.place_id** 경로뿐(`routes/community.js` 상단 attach 함수가 이미 이렇게 읽음). 본문 속 장소 이름 매칭은 안 함(오탐·비용) |
| 니루톡 글 | **있음** `posts`(category, trip_id, is_itinerary_public, views) | 있음 | 내가 쓴 여행후기의 장소 = 일정 신호와 같음(중복 세지 않음). `posts.views`는 사람 구분 없는 숫자라 안 씀 |
| 검색어 | **저장 안 함**. 서버로는 `GET /places?keyword=`(앱 `usePlaces.ts:87`, `usePlacesInBounds.ts:46`, `CategoryScreen.container.tsx:126`)와 `GET /places/search?q=`(일정 장소 추가 `usePlaceSearch.ts:54`)로 오고, 같은 글이 Google Autocomplete로도 감 | — | **새 표 `search_events`**. 서버가 위 두 라우트에서 직접 기록(앱 수정 최소). 검색 → 상세 진입 연결(`clicked_place_id`)은 앱이 상세 열 때 search_event_id를 보내야 함(앱 수정) |
| 장소 상세 열람 | **없음**. `places.view_count` 열만 있고 올리는 코드 없음(4절 정정). 최근 본 장소는 폰 안(`hooks/useRecentPlaces.ts`, AsyncStorage 10곳)에만 | — | **새 표 `place_views`**(로그인 사용자, 사람·장소·하루 1행). `GET /places/:id`(이미 optionalAuth)에서 userId가 있으면 기록 |
| 여행 도시·날짜 | **있음** `trips.city`, start/end | — | 관심사라기보다 맥락(2단계 4번). 개인 항에서 "지금 여행 도시"만 씀 |
| 맞춤 추천 끄기 | **없음** | — | `users.personalized_ranking boolean`(설정 화면 토글, 결정 대기) |

#### ② 집계 방식

두 갈래로 나눈다. **섞지 않는 이유**: 전체 인기는 모두에게 같은 숫자라 DB 열에 미리 계산해 페이지 정렬(`rank_score`)에 쓸 수 있고, 개인 항은 요청마다 달라 서버 메모리에서 페이지 안/지도 후보 안 재정렬로만 쓴다.

**A. 전체 인기(익명 집계)** — 장소별 숫자 하나 `places.popularity`, 하루 한 번 다시 계산.
- 사건 가중치: 일정 추가 5, 즐겨찾기 3, 리뷰 4(숨김 제외), 상세 열람 1, 좋아요한 여행후기 글 속 장소 1.
- 최근 가중: `0.5^(경과일/14)`(반감기 14일 — 2단계 5번과 같음). 즐겨찾기·일정은 "아직 남아 있는 행"이라 오래된 저장도 천천히 약해지기만 함.
- **사람당 상한**: 한 사람이 한 장소에 주는 합은 최대 6(일정+저장+열람 반복으로 혼자 순위를 올리지 못하게).
- **최소 집계 수(k-익명)**: 서로 다른 사용자 **k=5명 미만**이 남긴 장소는 popularity=0. 이유: 사용자 7명 규모에선 "저장 1"이 곧 특정인의 행동이고, 순서로 거꾸로 추정될 수 있음. 화면에 "N명이 저장" 같은 숫자를 보여 줄 땐 같은 k 이상만. → **초기엔 거의 모든 곳이 0**(정상. 사용자가 늘면 켜짐). k는 결정 대기.
- 제외: 운영자·테스트 계정(목록은 결정 대기), `personalized_ranking=false`인 사람(결정 대기 — 끄면 집계에서도 빠질지).

**B. 개인 맞춤(내 신호)** — 저장하지 않고 요청 때 계산(새 "관심사 프로필" 표를 만들지 않아 수집 항목이 늘지 않음).
- 로그인 사용자가 `/places`(목록·지도)를 부르면 서버가 내 신호를 읽는다: 즐겨찾기·일정·리뷰 장소(최근 180일), 좋아요한 여행후기 속 장소, 검색어(최근 30일·최대 20개), 열람(최근 30일). 합쳐도 수백 행 → 사용자별 10분 메모리 캐시.
- 뽑는 관심 특징: ⓐ 종류 분포(관광·맛집·카페·쇼핑 비율 — 홈 타비PICK 같은 섞인 목록에만 의미) ⓑ 음식 종류(`extra.osm.cuisine`, v2-tags 이후) ⓒ 검색어 토큰(이름·name_ko·cuisine과 맞으면 가산) ⓓ 지금 여행 도시.
- **콜드스타트**: 내 신호 수 n에 따라 `n/(n+5)`로 개인 항을 줄임 → 신호 없는 사람은 1단계(+태그+인기) 순서와 **완전히 같음**(회귀 시험 기준). 첫 실행 관심사 고르기(칩 3~5개)는 결정 대기. 새 장소는 popularity 0 → 1단계 식(사진·curated·위키) 그대로, 묻힘 방지는 3단계 탐색.
- 이미 저장·일정에 있는 곳: −1.0(2단계 4번)으로 내릴지, 그대로 두고 '저장함' 표시할지 결정 대기.

**보관 기간**: 새로 쌓는 원시 기록(`search_events`, `place_views`)은 **90일 후 자동 삭제**, 탈퇴 시 즉시 삭제. `places.popularity`는 사람을 알 수 없는 숫자라 계속 보관. 즐겨찾기·일정·리뷰·좋아요는 지금 보관 기준 그대로(탈퇴 처리 `utils/withdrawUser.js`).
⚠️ 탈퇴는 users 행을 지우지 않고 비우므로(`20261205000000_users_deleted_at.sql`) FK cascade가 안 걸린다 → 새 표 두 개를 `PERSONAL_TABLES`(`utils/withdrawUser.js:16`)에 꼭 추가.

#### ③ rankPlaces 점수식에 넣는 법

1단계 식(위)과 v2-tags 가산을 그대로 두고 두 항을 **더한다**. 기존 `trending_score`(편집자가 넣은 값)는 덮어쓰지 않는다(2단계 5번 수정).

```
점수 = [1단계 점수] + [v2-tags: 위키 +1.0 / fast_food −0.5 / 영업 중 +0.3]
     + W_POP · ln(1 + popularity)                         ← A. 전체 인기, k 미만이면 popularity=0
     + min(1.5, n/(n+5) · (0.6·종류선호 + 0.8·음식종류일치 + 0.6·검색어일치 + 0.3·지금여행도시))   ← B. 개인
     − 1.0 · (이미 저장·일정에 있음)                       ← 결정 대기
```

| 숫자 | 초안 | 이유 |
|---|---|---|
| W_POP | 0.5 | 5명이 2주 안에 저장(합 15) → 0.5·ln16 ≈ 1.4: 사진(2.0)보다 약하고 브랜드 사진(1.0)보다 강함. 50명(합 150) → 2.5로 사진을 넘음 |
| 종류선호 | 0~1 | 내 신호 중 그 장소 종류 비율 |
| 음식종류일치 / 검색어일치 | 0 또는 1 | 맛집 목록 안에서 실제로 순서를 바꾸는 건 이 둘 |
| 개인 항 상한 1.5 | | 개인 취향이 "사진 없는 무명 가게"를 사진 있는 곳 위로 끌어올리지 못하게(사진 2.0 > 1.5) |
| 신뢰 n/(n+5) | | 베이즈 평균의 C=5와 같은 생각: 신호 1개짜리 사람은 개인 항 1/6만 |

- 어디서 계산: popularity는 DB 열 → 2단계 2번의 `rank_score` 업데이트 식에 `+ 0.5 * ln(1 + popularity)`를 더해 **offset 페이지 전체 순서**에도 반영. 개인 항은 `rankPlaces(rows, { …, interest })`의 새 옵션(순수 함수, 없으면 지금과 같음) → 지도 후보 600곳과 목록 한 페이지 안에서만.
- RANK 객체에 `W_POP`, `P_CAP`, `P_PRIOR` 등을 추가하고 이 표와 같이 고친다(숫자 출처 한 곳 규칙).
- 응답 캐시: 개인 항이 들어간 응답은 사람마다 다르므로 서버에서 사람 간 캐시 공유 금지. 앱 `useCachedQuery`는 기기 단위라 문제없음(로그아웃·계정 전환 때 캐시 비우는지만 확인).

**진행(2026-12-24 22:34 KST 회차)**: ②B 중 DB 변경 없이 되는 부분을 서버 `autopilot/ranking-interest`(결재 #392)로 — `rankPlaces`의 `interest` 옵션(RANK에 P_KIND·P_CUISINE·P_TERM·P_CITY·P_PRIOR·P_CAP, W_POP=0), `utils/interestSignals.js`(즐겨찾기·리뷰 180일·일정·여행 도시, 사람별 10분 캐시), `GET /places` optionalAuth + 개인 항 응답 `Cache-Control: private`. 신호 없으면 지금 순서와 같음(회귀 시험). 검색어·열람·popularity는 ④ 표가 생긴 뒤. 남은 결정: 맞춤 끄기 토글, 이미 저장한 곳 감점, 저장 직후 캐시 비우기(`clearInterestCache`는 아직 안 부름), 좋아요한 여행후기 속 장소.

#### ④ 테이블·마이그레이션 초안 (아직 실행하지 않음 — 사용자가 Supabase SQL 편집기에서, Claude는 실행 안 함)

```sql
-- 2단계-관심사 초안 (2026-12-24). 실행 전 사용자 결재 + 처리방침 게시 필요(data-flow.md 8절)

-- 1) 일정 추가 시각 (기존 행은 이 ALTER 시각으로 채워짐 → 최근 가중에서 '오늘 넣은 것'처럼 보이니 첫 집계 땐 trips.created_at으로 덮어씀)
alter table schedules add column if not exists created_at timestamptz not null default now();
update schedules s set created_at = t.created_at
  from trip_days d join trips t on t.id = d.trip_id
  where d.id = s.trip_day_id;

-- 2) 검색어 (서버만 씀. 비로그인은 user_id null)
create table if not exists search_events (
  id bigint generated always as identity primary key,
  user_id bigint references users(id) on delete cascade,
  query text not null check (char_length(query) between 1 and 50),
  surface text not null check (surface in ('category', 'list', 'schedule_add')),
  category text,
  city text,
  result_count int,
  clicked_place_id bigint references places(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists search_events_user_idx on search_events (user_id, created_at desc);
create index if not exists search_events_created_idx on search_events (created_at);

-- 3) 장소 상세 열람 (로그인 사용자만, 사람·장소·하루 1행 — 새로고침 반복으로 부풀지 않게)
create table if not exists place_views (
  user_id bigint not null references users(id) on delete cascade,
  place_id bigint not null references places(id) on delete cascade,
  day date not null default ((now() at time zone 'Asia/Seoul')::date),
  created_at timestamptz not null default now(),
  primary key (user_id, place_id, day)
);
create index if not exists place_views_place_idx on place_views (place_id, created_at);

-- 앱이 anon 키로 Supabase를 직접 읽는 곳이 있으므로(youtuber_places) 새 표는 RLS 켜고 정책 없음 = 서버(service key)만
alter table search_events enable row level security;
alter table place_views enable row level security;

-- 4) 맞춤 추천 끄기 (결정 대기)
alter table users add column if not exists personalized_ranking boolean not null default true;

-- 5) 전체 인기 열
alter table places add column if not exists popularity real not null default 0;

-- 6) 하루 한 번: 인기 다시 계산 (k = 최소 사용자 수, 사람당 상한 6, 반감기 14일)
create or replace function refresh_place_popularity(k int default 5) returns void
language sql security definer set search_path = public as $$
  with ev as (
    select f.place_id, f.user_id, 3.0 as w, f.created_at as at from favorites f
    union all
    select s.place_id, t.user_id, 5.0, s.created_at
      from schedules s join trip_days d on d.id = s.trip_day_id join trips t on t.id = d.trip_id
      where s.place_id is not null
    union all
    select r.place_id, r.user_id, 4.0, r.created_at from place_reviews r
      where not r.is_hidden and r.user_id is not null
    union all
    select v.place_id, v.user_id, 1.0, v.created_at from place_views v
    union all
    select s.place_id, l.user_id, 1.0, l.created_at
      from likes l
      join posts p on p.id = l.post_id and p.trip_id is not null and p.is_itinerary_public
      join trip_days d on d.trip_id = p.trip_id
      join schedules s on s.trip_day_id = d.id
      where s.place_id is not null
  ),
  per_user as (   -- 사람당 상한
    select ev.place_id, ev.user_id,
           least(6.0, sum(ev.w * power(0.5, extract(epoch from now() - ev.at) / 86400.0 / 14))) as s
    from ev join users u on u.id = ev.user_id
    where u.deleted_at is null and u.personalized_ranking   -- 끈 사람 제외(결정 대기)
      -- and ev.user_id not in (운영자·테스트 계정 id)      -- 결정 대기
    group by ev.place_id, ev.user_id
  ),
  agg as (
    select place_id, count(*) as users, sum(s) as pop from per_user group by place_id
  )
  update places p
     set popularity = case when a.users >= k then a.pop else 0 end
    from (select pl.id, coalesce(agg.users, 0) as users, coalesce(agg.pop, 0) as pop
            from places pl left join agg on agg.place_id = pl.id
           where pl.popularity <> 0 or agg.place_id is not null) a
   where a.id = p.id;
$$;

-- 7) 하루 한 번: 보관 기간 지난 원시 기록 삭제
delete from search_events where created_at < now() - interval '90 days';
delete from place_views  where created_at < now() - interval '90 days';
-- 6·7 실행 주기: Supabase pg_cron(무료 플랜에서 켤 수 있는지 사용자 확인) 또는 오토파일럿 하루 1회 관리자 호출
```

- 서버 쪽(코드 재개 때): 검색어는 저장 전에 다듬기 — 앞뒤 공백·50자 자르기, **전화번호·이메일·숫자만 6자리 이상 꼴은 저장하지 않음**(사람이 실수로 넣은 개인정보), `personalized_ranking=false`면 기록 안 함.
- `users.deleted_at` 열은 `20261205000000_users_deleted_at.sql` 기준. 이름이 다르면 맞출 것.

#### ⑤ 구현 순서와 시험 방법

| 순서 | 무엇 | 새로 모으는 데이터 | 시험 |
|---|---|---|---|
| 0 | 결정 대기 확정, 처리방침 문구 확정·게시 | — | — |
| 1 | **이미 있는 데이터로 전체 인기**: SQL 1·5·6, rankPlaces에 `W_POP`, rank_score 식에 항 추가 | 없음(이용 목적에 '추천' 추가만) | 서버 `test/rankPlaces.test.js`에 "popularity 0이면 지금 순서와 같음", "k 미만이면 0" 추가. SQL은 먼저 `select`만으로 상위 20곳 확인. 도시×카테고리 12장 스크린샷 점검표(3-9) |
| 2 | **개인 항**: `/places`에 optionalAuth, 내 신호 읽기 + 10분 캐시, `rankPlaces(…, {interest})` | 없음 | 단위 시험: 신호 없는 사람 = 1단계와 같은 순서(회귀), 개인 항 상한 1.5, n/(n+5). 테스트 계정 2개(라멘 저장 vs 카페 저장)로 맛집 목록 앞 10칸이 달라지는지 web-peek(`scripts/web-peek.js --login`) |
| 3 | **새 기록**: SQL 2·3·4·7, `/places?keyword`·`/places/search`에서 search_events, `GET /places/:id`에서 place_views, 탈퇴 PERSONAL_TABLES 추가 | 검색어, 열람 | 검색어 다듬기 시험(전화·이메일 꼴 미저장), 탈퇴 시험(새 표 행 삭제), 같은 장소 하루 여러 번 열람 = 1행, 90일 삭제 SQL을 날짜 바꾼 행으로 확인 |
| 4 | **앱**: 설정 '맞춤 추천' 토글 + '검색 기록 지우기', 검색 → 상세 진입 때 search_event_id 전달 | (토글 상태) | RNTL 컴포넌트 시험(토글 끄면 API에 false), 에뮬레이터 CI 흐름에 설정 화면 추가 |
| 5 | 평가: 일주일 단위로 "저장·일정 추가 중 목록 앞 10칸에서 나온 비율" | — | 3-9의 NDCG는 사용자 늘어난 뒤 |

1·2는 새 수집이 없어 방침 변화가 작고(목적 추가), 3부터 Play 답변이 바뀐다(data-flow.md 8절). 그래서 3은 방침 게시 뒤에만.

#### ⑥ 개인정보처리방침·Play 데이터 보안

문구 초안과 Play 답변 변화는 한 곳에만: **[data-flow.md 8절](data-flow.md#8-추천용-앱-이용-기록2단계-관심사--처리방침-문구-초안play-답변-변화)**.

#### 결정 대기 (2단계-관심사)

1. 검색어를 저장할지, 저장하면 **user_id를 붙일지**(개인 맞춤에 씀) 아니면 user_id 없이 전체 집계(인기 검색어)에만 쓸지.
2. 원시 기록 보관 기간 90일(30일·180일?).
3. 최소 집계 수 k=5(사용자 7명이면 당분간 인기 항이 사실상 꺼짐. k=3으로 낮출지).
4. 설정 '맞춤 추천 끄기' 토글을 둘지, 끄면 **전체 인기 집계에서도 빠질지**(초안: 빠짐).
5. 운영자·테스트 계정을 집계에서 뺄지(뺄 계정 목록).
6. 가중치: 일정 5·저장 3·리뷰 4·열람 1·좋아요 1, 반감기 14일, 사람당 상한 6, W_POP 0.5, 개인 상한 1.5.
7. 이미 저장·일정에 있는 곳을 내릴지(−1.0) 그대로 두고 '저장함' 표시할지.
8. 첫 실행 관심사 고르기(칩)를 넣을지 — 콜드스타트용, 넣으면 수집 항목에 '선택한 관심사' 추가.
9. 처리방침 개정 게시 시점(1단계 '이미 있는 데이터의 목적 추가'만으로도 고지할지).

### 3단계 — 배우는 순서 (사용자·기록이 충분해진 뒤)

- 기록으로 **"노출 대비 진입·저장률"** 을 칸 위치 보정(IPS)해서 계산, 1·2단계 가중치를 로지스틱 회귀/GBDT(LightGBM의 LambdaMART)로 학습. Airbnb처럼 단순 모델 → 복잡 모델.
- **탐색**: 앞 10칸 중 1칸은 톰슨 샘플링으로 덜 알려진 후보(새 가게가 영원히 묻히지 않게).
- **함께 넣은 장소**: 일정에서 같은 날 자주 같이 들어간 장소 쌍 → 상세 화면 "이 장소와 같이 가는 곳", 일정 화면 추천(Amazon 상품-상품 방식).
- **평가**: NDCG@10(저장·일정 추가를 정답으로), 앞 10칸 서로 다른 브랜드 수, A/B(상세 진입률·일정 추가율, 가드레일: 응답 시간·빈 목록·이탈).

### 사용자가 고르는 정렬(정렬 칩, 2026-12-24 결재 대기)

- 앱 `autopilot/sort-chip`(#374): 둘러보기 지도 목록에 "추천순 ▾" 칩 — 추천순(서버 순서)·거리순(앱에서, 받은 목록 재정렬, 300km 넘게 멀면 숨김).
- 서버 `autopilot/places-sort`(#380): 지도 영역 `GET /places`에 `sort=recommended|rating|reviews`. reviews = DB `review_count` 순 300개(정확한 지역 1위). rating = 리뷰 많은 300곳 안에서 `smoothedRating`(사전 3.8, 가중 5) 순 — 지역에 리뷰 있는 곳이 300곳을 넘으면 일부 빠짐. 둘 다 브랜드 반복 감점·사진 가산을 건너뜀.
- 완전히 정확한 별점순은 `places`에 평균 별점 열(숨긴 리뷰 제외)이 있어야 함 — 2단계 DB 점수 열과 같이 만든다. 둘 다 합쳐지면 앱 칩에 별점순·리뷰 많은순을 붙인다.

### 2단계 설계 — 1단계 다음에 할 일 정리 (2026-12-24 오토파일럿, 문서만)

> 근거: 서버 main 2a7c0d7(ranking-v1·v2-tags·관심사 B·places-sort #380 합쳐짐), 결재 대기 `autopilot/ranking-popularity` f4285b6(#395).
> 위 "2단계"·"2단계-관심사"·"정렬 칩" 절의 결정을 **한 줄로 이어 붙인 작업 계획**이다. 숫자를 새로 만들지 않고 위 절 숫자를 쓰며, 새로 제안하는 숫자는 근거를 같이 적는다.

#### 가. 지금 어디까지 왔나

| 항목 | 상태 | 남은 구멍 |
|---|---|---|
| 1단계 점수(베이즈 별점·인기 로그·사진·curated) + 같은 브랜드 앞 10칸 1번 | main | 목록(offset) 조회는 **한 페이지 안에서만** 재정렬 — 페이지 경계는 `LIST_TIERS`(사진 있음 → 없음) 안에서 source → trending → id |
| v2-tags(위키 +1.0, fast_food −0.5, 영업 중 +0.3, 태그 브랜드) | main | 재임포트(태그 채우기) 실행 여부는 사용자 확인 필요 |
| 관심사 B(개인 항, 상한 1.5) | main | 검색어·열람 기록 없음(④ 표 미생성) |
| 전체 인기 `places.popularity` 계산 | #395 결재 대기 — `utils/popularity.js`(k=5, 반감기 14일, 사람당 상한 6, 가중 일정 5·저장 3·리뷰 4·열람 1·좋아요 1), `scripts/compute-popularity.js`(기본 dry-run), 마이그레이션 초안 `20261224000000_places_popularity.sql` | 점수식에는 아직 안 들어감(`RANK.W_POP = 0`), 열도 아직 없음(SQL 미실행) |
| 정렬 인자 `sort=recommended\|rating\|reviews` | main, **지도 영역 조회만** | ① 목록(offset) 조회는 sort를 무시 ② rating은 리뷰 많은 300곳 안에서만 줄 세움(평균 별점 열이 없어서) ③ 앱 칩은 추천순·거리순만([korean-app-feel.md](korean-app-feel.md) 5번 "서버가 추천 점수로 먼저 자름") |

#### 나. 전체 인기 신호 섞는 법 — 수식

```
인기항 = min(POP_CAP, W_POP · ln(1 + popularity))        W_POP = 0.5, POP_CAP = 2.5 (제안)
점수   = [지금 placeScore] + 인기항                      ← popularity = 0이면 지금과 숫자까지 같음
```

- **왜 로그(ln)인가**: 다른 인기 항(리뷰·조회·trending)도 전부 `ln(1+x)`라 같은 눈금. popularity는 "사람당 최대 6 × 사람 수"라 5명(≈15~30) → 50명(≈150~300)으로 10배 늘어도 인기항은 +1.4~1.7 → +2.5 정도만 늘어난다.
- **W_POP 0.5**: 위 ③ 표 그대로(5명 저장 합 15 → 0.5·ln16 ≈ 1.39, 사진 2.0보다 약하고 브랜드 사진 1.0보다 강함).
- **POP_CAP 2.5(새 제안)**: 0.5·ln(1+147) = 2.5, 즉 **약 25명 이상이 저장·일정에 넣은 곳부터는 더 오르지 않음**. 이유: 화제가 된 한 곳의 인기항이 자체 사진(2.0) + 리뷰 30개 4.5점(≈2.7)을 혼자 넘어 지역 목록 1위를 계속 차지하지 않게. 사용자 수가 적은 지금은 상한에 닿는 곳이 없을 것(k=5부터 0이 아님) → 실제 분포를 본 뒤 조정(확인 필요).
- **정규화(도시·종류별 백분위)는 지금 안 함**: k=5 미만은 0이라 거의 모든 곳이 0 → 백분위가 불안정하다. popularity > 0인 곳이 종류마다 충분히(몇 곳이면 충분한지는 확인 필요) 생기면 `ln(1+pop) / ln(1+그 도시·종류 상위 5% 값)`으로 0~1로 바꾸는 안을 다시 본다.
- **리뷰 이중 계산(결정 필요)**: 리뷰는 popularity(가중 4, 최근 가중)와 `W_REVIEWS·ln(1+review_count)`(전체 누적) 두 곳에 들어간다. 5명이 리뷰 → 0.6·ln6 ≈ 1.08 + 0.5·ln21 ≈ 1.52 = 2.6. 의도("요즘 리뷰가 붙는 곳" 가산)라면 그대로, 아니면 popularity 쪽 review 가중을 0으로. 초안은 **그대로 둠**(최근성은 popularity에만 있음).
- 시간에 따라 바뀌는 항(영업 중 +0.3)과 개인 항은 DB 열에 넣지 않는다(요청 때 계산). DB `rank_score`에는 나머지만(라 4번).

**예시(가짜 10곳, 맛집, 서버 main `rankPlaces`를 RANK만 바꿔 실행 — 스크립트는 커밋 안 함)**. popularity 옆 괄호는 그 값을 만드는 대략의 사용자 수.

| 장소 | 사진 | 리뷰(별점) | popularity | A 지금(W_POP 0) 점수 → 순위 | B W_POP 0.5 | C B + 상한 2.5 | 별점순 | 리뷰순 |
|---|---|---|---|---|---|---|---|---|
| 1 一蘭 渋谷店 | 자체 | 12(4.4) | 0 | 3.96 → 2 | 3.96 → 4 | 3.96 → 4 | 1 | 2 |
| 2 マクドナルド 渋谷店(fast_food) | 브랜드 | 0 | 0 | 0.50 → 8 | 0.50 → 9 | 0.50 → 9 | 6 | 6 |
| 3 マクドナルド 新宿店(fast_food) | 브랜드 | 0 | 0 | 0.50 → 10 | 0.50 → 10 | 0.50 → 10 | 7 | 7 |
| 4 すし 匠 | 없음 | 3(4.8) | 30 (6명) | 1.21 → 6 | 2.92 → 5 | 2.92 → 5 | 3 | 4 |
| 5 カフェ 青 | 자체 | 0 | 0 | 2.00 → 5 | 2.00 → 7 | 2.00 → 7 | 8 | 8 |
| 6 つけ麺 道 | 없음 | 0 | 150 (약 25~30명) | 0.00 → 9 | 2.51 → 6 | 2.50 → 6 | 9 | 9 |
| 7 焼肉 炎 | 자체 | 40(3.9) | 0 | 4.32 → 1 | 4.32 → 3 | 4.32 → 3 | 5 | 1 |
| 8 天ぷら 葵 | 자체 | 5(4.6) | 15 (5명) | 3.48 → 3 | 4.86 → 2 | 4.86 → 2 | 2 | 3 |
| 9 居酒屋 灯 | 없음 | 1(5.0) | 0 (2명 → k 미만) | 0.62 → 7 | 0.62 → 8 | 0.62 → 8 | 4 | 5 |
| 10 うどん 松(curated) | 자체 | 0 | 400 (약 70명) | 2.50 → 4 | 5.50 → 1 | 5.00 → 1 | 10 | 10 |

읽는 법: 인기를 섞으면 **사진 없는 인기 가게(6)가 사진만 있는 무명 가게(5)를 넘고**, 5명 저장(8)이 리뷰 40개짜리 보통 가게(7)를 넘는다. 상한(C)은 이 표에선 10의 점수만 깎고 순서는 같다 — 상한은 "인기 1곳이 여러 신호를 다 가진 곳을 넘는 폭"을 줄이는 안전장치. 별점순은 베이즈 평균이라 리뷰 1개 5.0점(9)이 4위에 그치고, 리뷰 12개 4.4점(1)이 1위. 맥도날드 두 곳은 같은 브랜드라 추천순에선 앞 10칸에 한 번만(여기선 10곳뿐이라 맨 뒤로), 별점·리뷰순은 브랜드 감점이 없음(#380 설계).

#### 다. 사용자 정렬 칩(별점순·리뷰순)을 위한 서버 sort 설계

문제(korean-app-feel.md 5번): 정렬을 앱이 받은 목록 안에서만 하면 서버가 **추천 점수로 먼저 자른 60곳 안의 순서**일 뿐이다. #380이 지도 영역은 풀었지만 ① 목록(offset) 조회 ② 정확한 별점순이 남았다.

1. **열 추가(사용자 SQL)**: `places.rating_avg real`, `places.rating_n int`(숨기지 않은 리뷰), `places.rating_bayes real`(= `(5·3.8 + n·평균)/(5+n)`, `smoothedRating`과 같은 식), `places.rank_score real`. 색인 `(category, rating_bayes desc, id)`, `(category, review_count desc, id)`, `(category, rank_score desc, id)`. 지금 `syncReviewCount`(utils/reviewCount.js)는 숨긴 리뷰까지 세는 것으로 보임 — rating_n과 review_count 기준을 맞출지 확인 필요.
2. **갱신**: 리뷰 작성·수정·삭제·숨김 때 `syncReviewCount` 옆에서 rating 세 열도 다시 계산(그 장소 1곳만이라 가벼움). rank_score는 하루 1회 스크립트(라 4번).
3. **인자**: `GET /places?sort=recommended|rating|reviews` — **지도 영역과 목록 둘 다**. 모르는 값 → recommended(`placeSortOf` 그대로).

| sort | 지도 영역(후보 300곳) | 목록(offset 페이지) | 페이지 안 재정렬 |
|---|---|---|---|
| recommended | 지금처럼 두 후보 묶음 + `rankPlaces` (후보 하나를 `rank_score desc`로 바꿀지는 평가 뒤) | `rank_score desc, id` (LIST_TIERS 대신 — 사진이 점수에 들어 있음) | `rankPlaces`(브랜드·영업 중·개인 항) |
| rating | `rating_n > 0` 안에서 `rating_bayes desc, rating_n desc, id` → 리뷰 300곳 컷이 사라짐 | 묶음 2개(`tieredPage`): ① 별점 있음(같은 정렬) ② 별점 없음(`rank_score desc, id`) — "리뷰 없는 곳은 맨 뒤" 규칙 유지 | 없음(사용자가 고른 기준) |
| reviews | `review_count desc, rank_score desc, id` | 같음 | 없음 |

- 페이지 경계가 DB 정렬 하나로 정해지므로 **중복·누락 없음**(tieredPage 시험과 같은 방식으로 1~3쪽 이어 붙여 확인).
- 응답은 모양 그대로. 앱은 칩 선택값을 `sort`로 보내고 캐시 키에 넣는다(앱 `useCachedQuery` key). 거리순은 지금처럼 앱에서.
- 열이 생기기 전 서버 코드가 먼저 배포되면 select가 깨진다 → **SQL 실행 → 서버 합치기** 순서 고정.

#### 라. DB `rank_score` — 페이지 전체 순서

- 위 "2단계" 2번의 SQL 초안 대신 **JS 스크립트**(`scripts/compute-rank-score.js`, compute-popularity.js와 같은 꼴: 기본 dry-run, `--apply`)로 `placeScore`를 그대로 불러 계산 → 숫자가 RANK 한 곳에만 있음(#395가 popularity를 SQL 대신 JS로 둔 이유와 같음).
- 넣는 항: 보정별점·리뷰·조회·trending·local_pick·예약·**인기항**·사진(DB 전체에서 같은 주소를 2곳 이상이 쓰면 브랜드 사진)·curated·위키·fast_food. 빼는 항: 영업 중(시각), 개인 항(사람), 브랜드 반복 벌점(목록 위치에 따라 다름 — 페이지 안 재정렬이 맡음). `placeScore`에 "영업 중 빼기" 옵션이 필요(지금은 `now` 기본값이 지금 시각).
- 바뀐 행만 upsert(1000행씩). 첫 실행은 13만 행이라 걸리는 시간 확인 필요. 매일 돌리는 장치는 #395 메모와 같은 미결(pg_cron 무료 가능 여부 / 오토파일럿 1회).

#### 마. 평가 방법 — 오프라인 비교 표

**스크립트 아이디어 `scripts/rank-compare.js`**(읽기 전용, .env 필요 — PC 또는 키 있는 오토파일럿):
- 입력: `--cities=Tokyo,Osaka,Kyoto,Fukuoka --cats=attraction,restaurant,cafe,shopping --variants=variants.json`(이름 → RANK 덮어쓰기, 예 `{"A":{}, "B":{"W_POP":0.5}, "C":{"W_POP":0.5,"POP_CAP":2.5}}`).
- 후보: `routes/places.js` 지도 영역과 같은 두 조회(사진순 300 + 인기순 300)를 도시 중심 상자로(상자 크기는 앱 `categoryStartRegion`과 맞춤 — 0.6도인지 확인 필요). 후보는 한 번만 받고 변형마다 `rankPlaces`만 다시 → DB 부담은 도시×종류당 조회 2~3번.
- 출력(마크다운, 도시×종류마다): 상위 20 나란히(이름·name_ko·사진 종류·리뷰·popularity·브랜드), 그리고 지표 한 줄씩 — **앞 10칸 서로 다른 브랜드 수**, 사진 있는 비율, 보정별점 평균, 위키 태그 수, fast_food 수, A 대비 **겹침@20**(공통 장소 수/20), 순위가 가장 많이 오른·내린 5곳.
- 판정: 숫자로 자동 합격 기준은 두지 않는다(정답 데이터가 없음 — NDCG는 3단계). 표를 보고 사람이 "이상한 1위" 표시 + 위 3-9의 도시×종류 12장 스크린샷 점검. 회귀 조건만 자동: popularity가 전부 0이면 A와 B의 순서가 완전히 같아야 함.
- 사용자 수가 적은 지금은 popularity가 거의 0이라 A≈B일 것 → 처음 돌릴 때는 `--fake-pop`(위 예시 표처럼 임의 값)으로 수식 영향만 보고, 실제 값은 사용자가 늘면.

#### 바. 단계별 작업 목록 (각 줄 = 결재 1건)

| # | 무엇 | 어디 | 먼저 필요한 것 | 시험 |
|---|---|---|---|---|
| 1 | #395 합치기(popularity 계산만, 점수 영향 없음) | 서버 | — | 기존 test/popularity.test.js |
| 2 | 평가 스크립트 `rank-compare.js`(읽기 전용) | 서버 | — | `--fake-pop`으로 위 예시 표 재현 |
| 3 | SQL: 마이그레이션 20261224000000(schedules.created_at, places.popularity) 실행 + compute-popularity `--apply` 1회 | 사용자(Supabase SQL 편집기) | 1, 처리방침 판단([data-flow.md 8절](data-flow.md#8-추천용-앱-이용-기록2단계-관심사--처리방침-문구-초안play-답변-변화)) | dry-run 출력 확인 |
| 4 | 점수식에 인기항(`W_POP 0.5`, `POP_CAP 2.5`), 목록·지도 select에 popularity | 서버 | 3(열 없으면 select 실패) | popularity 0 → 지금 순서와 같음, 상한 시험, rank-compare 표 |
| 5 | SQL: rating_avg·rating_n·rating_bayes·rank_score 열 + 색인 | 사용자 | 결정: rating_n에 숨긴 리뷰 포함 여부 | — |
| 6 | 리뷰 쓸 때 rating 열 갱신 + `compute-rank-score.js`(dry-run 기본) | 서버 | 5 | 리뷰 작성·숨김 후 열 값, 첫 실행 시간 측정 |
| 7 | `sort` 인자를 목록 조회까지 + rating을 열로 + 목록 추천순을 rank_score로 | 서버 | 6 | 1~3쪽 중복·누락 없음, sort별 첫 쪽 순서, 모르는 sort = 추천순 |
| 8 | 앱 정렬 칩에 별점순·리뷰 많은순(지도 목록·목록 화면), 캐시 키에 sort | 앱 | 7 배포 | RNTL: 칩 고르면 요청에 sort, 실기기 확인 |
| 9 | 매일 돌리는 장치(popularity·rank_score) | 사용자 결정 | 3·6 | — |

1·2는 데이터·화면 변화가 없어 바로 결재 가능. 4는 사용자가 적은 지금 실제 순서 변화가 거의 없음(k=5) — 넣어 두면 사용자가 늘 때 자동으로 켜짐.

#### 사. 여행 맥락 — 일정 근처·시간대·이미 담은 곳·다양화·콜드스타트 (2026-12-25 오토파일럿, 문서만)

> 위 "2단계" 4번 한 줄(`exp(−거리/1.2km)`, 식사 시간 +0.5, 이미 담은 곳 −1.0)을 구체화. 근거: 서버 main 2a7c0d7, `autopilot/ranking-popularity` f4285b6, `autopilot/rank-compare` ff13f2e, 앱 master 940264d.

**먼저 알아 둘 것(코드에서 확인한 구멍 3개)**
1. **앱 지도 목록은 로그인 정보를 안 보낸다**: `usePlacesInBounds.ts`의 `fetch(…/places?…)`에 `Authorization`이 없다 → 서버의 관심사 B 개인 항(`interestOf(req.userId)`)이 둘러보기 지도 화면에선 **늘 꺼져 있음**. 맥락 항도 같은 길로 받으므로 이게 0번 작업.
2. **앱이 서버 순서를 다시 자른다**: `CategoryScreen.container.tsx`가 `photoFirst`(사진 있는 곳 전부 → 없는 곳 전부)로 다시 나눔. 그래서 어떤 가산을 줘도 사진 없는 곳은 앱 목록에서 사진 있는 곳 위로 못 온다(유튜버 추천은 맨 앞에 붙음). 서버 점수식의 "상한" 논의는 지금 앱 화면에선 사진 있는 곳끼리, 없는 곳끼리의 순서에만 영향.
3. **숙소 위치 칸이 없다**: `trips`(city, start/end), `trip_days`(date), `schedules`(time, latitude, longitude, place_id, sort_order)뿐. 일정 장소 검색이 구글 `lodging`을 호텔로 표시하긴 하지만(`usePlaceSearch.ts`) 종류를 저장하지 않는다. DB.schema.md는 11-15 생성이라 이후 열(`schedules.sort_order` 11-26)이 빠져 있음 — 갱신 필요.

**맥락 객체(서버가 만듦, 앱이 새로 보낼 것 거의 없음)** — `utils/interestSignals.js`가 이미 내 trips·trip_days·schedules를 읽으므로 같은 조회(사람별 10분 캐시)에서 함께 만든다.

```
ctx = {
  day:     맥락 날짜 — 여행 중이면 오늘(일본 날짜), 여행 전이면 다가오는 여행의 첫날(앱이 day=를 주면 그날), 없으면 null
  tripDays: 그 여행의 날짜 목록(요일 판단용)
  anchors: [{lat, lng, w}] — ① 그날 일정 장소(좌표 있는 schedules, w=1.0) ② 숙소(칸이 생기면, w=0.8)
           여행 전 + day 지정 없음 → 여행 전체 일정 장소(w=0.6, 어느 날 갈지 모르니 약하게)
  have:    이번 여행 schedules.place_id 집합
  inTrip:  오늘이 여행 기간 안인가
}
ctx = null(로그인 안 함·여행 없음·ctx=0) → 지금과 숫자까지 같음(회귀 기준)
```

**점수 식**

```
근처항   = A_NEAR · max_i( w_i · exp(−d_i / D0) )                 d_i = 장소~앵커 i 직선거리(km), 합이 아니라 최댓값
시간항   = (inTrip 이고 지금이 식사 시간 11–14·17–21시, 맛집·카페)
             ? (영업 중 확실 +MEAL_OPEN, 닫힘 확실 −MEAL_CLOSED, 모름 0)   ← 기존 OPEN_NOW 0.3 대신
           : (여행 전·day 있음) ? (여행 날짜 전부에 쉬는 날 확실 −CLOSED_ON_TRIP, 아니면 0)
           : 기존 OPEN_NOW 그대로
맥락항   = min(CTX_CAP, 근처항 + max(0, 시간항)) + min(0, 시간항) − HAVE · (place_id ∈ have)
점수     = [지금 placeScore(인기항 포함)] + min(PC_CAP, 개인항 + 맥락항의 양수 부분) + 맥락항의 음수 부분
```

| 숫자 | 초안 | 이유 |
|---|---|---|
| A_NEAR | 1.0 | 위 2단계 4번 그대로. 브랜드 사진(1.0)과 같은 크기 |
| D0 | 1.2km | 도보 15분 정도. 300m → 0.78, 1km → 0.43, 3km → 0.08 — 지도 첫 영역(±0.3도 ≈ 33km)에서 '동선 근처'만 올라옴 |
| 앵커 가중 w | 일정 1.0 / 숙소 0.8 / 여행 전 전체 일정 0.6 | 그날 갈 곳 > 숙소 > 막연한 계획 |
| MEAL_OPEN / MEAL_CLOSED | +0.5 / −0.5 | 여행 중 밥때 닫힌 가게는 실제 손해가 큼. "모름"은 0(openingHours.js 원칙 유지) |
| CLOSED_ON_TRIP | −0.8 | 여행 날짜 전부 휴무로 확실한 곳만(예: 일정 3일이 전부 월요일 휴무와 겹치진 않음 — 하루라도 열면 0). `isOpenAt` 옆에 `openDays(spec)`(요일 집합, 모르면 null) 필요 |
| HAVE | 1.0 | 위 2단계 4번. 즐겨찾기는 감점 안 함(저장 = 아직 안 갔고 다시 볼 곳). 관심사 결정 7과 같은 결정 — 아래 질문 |
| CTX_CAP | 1.2 | 근처+영업 가산이 자체 사진(2.0)을 혼자 넘지 않게 |
| PC_CAP(개인+맥락 합 상한) | 2.0 | 개인 1.5 + 맥락 1.2 = 2.7이 사진 2.0을 넘으면 "취향 맞고 가까운 무명 가게"가 1위를 굳힘 → 합쳐도 자체 사진 한 장 값까지. 감점은 상한 밖 |

- **체인 다양화**: 1단계 MMR(앞 10칸 같은 브랜드 1번, 벌점 1.5)을 **맥락항까지 더한 점수 위에서** 그대로 돌린다 — 숙소 근처에 편의점·체인이 몰려 있어도 앞 10칸 반복이 안 생김. 새로 넣을 것은 관광 목록의 **세부 종류 다양화** 하나만: `extra.osm`의 `amenity=place_of_worship`(절·신사)·`tourism=museum`·`leisure=park|garden`·`tourism=viewpoint` 등으로 세부 종류를 정하고, 앞 10칸 안에서 같은 세부 종류 **4번째부터** −0.5(SUBTYPE_PENALTY). 이유: 교토·나라 근처항이 켜지면 절·신사만 10칸이 될 수 있음. 태그 없으면 0.
- **콜드스타트**: ① 로그인 안 함·여행 없음 → ctx null(지금과 같음). ② 여행은 있고 일정이 비었음 → 앵커 없음, 시간항만(그리고 관심사의 P_CITY). 숙소 칸이 생기면 숙소 하나만으로 근처항이 켜져 첫 화면이 달라짐 — **숙소 칸이 콜드스타트 해결책 1순위**. ③ 새 장소 → 1단계 식, 묻힘 방지는 3단계 탐색. ④ 계절(벚꽃·단풍철 공원·정원 가산)은 도시마다 시기가 달라(삿포로 5월, 오키나와 1~2월) 도시×계절 표가 필요 → 이번 단계에선 안 함(나중 후보).
- **어디서 계산**: `rankPlaces(rows, { …, interest, context })`의 새 옵션 + 순수 함수 `contextScore(p, ctx, now, R)`. 지도 후보 600곳과 목록 한 페이지 안에서만(사람·시각마다 달라 `rank_score`에 안 넣음 — 라절 원칙). 계산량은 후보 600 × 앵커 ≤ 10개 haversine — 무시할 수준. RANK에 위 숫자 추가(숫자 출처 한 곳).

**필요한 데이터·칸**

| 무엇 | 있나 | 비고 |
|---|---|---|
| 일정 날짜·장소 좌표 | **있음** `trip_days.date`, `schedules.latitude/longitude` | 좌표 null인 일정은 앵커에서 빠짐 |
| 일정 시각 | **있음** `schedules.time`(null 가능) | 이번엔 안 씀. 나중에 "지금 시각에 가장 가까운 일정"으로 앵커 가중을 바꿀 수 있음 |
| 이미 담은 곳 | **있음** `schedules.place_id`(구글에서 고른 곳은 null → 감점 못 함, 이름·좌표가 같은 DB 장소 매칭은 안 함) | |
| 영업시간 | **있음(재임포트 뒤)** `places.extra.osm.opening_hours` | 채워진 비율 모름 → rank-compare에 "opening_hours 읽힘 비율" 지표 추가해 먼저 확인 |
| 숙소 위치 | **없음** | 안 A `trips.lodging_name text, lodging_lat double precision, lodging_lng double precision`(여행당 1곳, 간단) / 안 B `trip_days`에 같은 3칸(날마다, 숙소 옮기는 여행 대응). 입력은 일정 화면 "숙소" 한 칸(구글 검색 재사용, lodging만). 마이그레이션은 사용자가 SQL 편집기에서 |
| 세부 종류 태그 | **일부만** — `utils/osmImport.js` `OSM_TAG_KEYS`는 brand·brand:wikidata·wikidata·wikipedia·opening_hours·cuisine·amenity만 보존(tourism·historic은 종류 판정에만 쓰고 버림) | `tourism`·`historic`·`leisure`를 키 목록에 더하고 `--update-tags-only` 재임포트. 그 전엔 amenity=place_of_worship만으로 절·신사 묶음만 가능 |

**API 변경안** (응답 모양은 덧붙이기만)
- 앱: `usePlacesInBounds`·`usePlaces`가 로그인 상태면 `Authorization: Bearer` 첨부(구멍 1). 메모리 캐시 키(`keyOf`)에 사용자 id를 넣고, 일정 추가·삭제 때 그 캐시를 비움(아니면 5분 동안 방금 담은 곳이 그대로 위).
- 서버 `GET /places`: 새 선택 인자 `day=YYYY-MM-DD`(일정 화면 "이 날 근처 추천"용, 없으면 위 규칙), `ctx=0`(맥락 끄기 — 시험·비교용). 기존 `tripLat/tripLng`(NEAR_MY_TRIP 배지)는 그대로. 응답 장소에 선택 필드 `near_m`(가장 가까운 앵커까지 m)와 `scheduled`(true) — 카드 "숙소에서 400m"·"일정에 있음" 표시는 앱 결정. 맥락이 들어간 응답은 이미 있는 `Cache-Control: private, no-store` 규칙에 포함.
- 서버: 일정 쓰기(`routes/schedules.js` POST·PATCH·DELETE)와 즐겨찾기 쓰기에서 `clearInterestCache(userId)` 호출(관심사 진행 메모의 남은 일과 같은 작업).
- 숙소 칸: `PATCH /trips/:id`에 lodging 3칸(안 A) 또는 `trip_days`(안 B). 탈퇴는 trips와 같이 지워지므로 PERSONAL_TABLES 변경 없음(확인 필요).

**단계별 작업과 시험** (각 줄 = 결재 1건, 앞 줄이 먼저)

| # | 무엇 | 어디 | 시험 |
|---|---|---|---|
| 0 | 앱 지도·목록 요청에 Authorization + 캐시 키 사용자별 | 앱 | RNTL: 로그인 시 헤더 있음·캐시 키 다름. 실기기에서 관심사 B가 켜지는지(테스트 계정 2개 맛집 앞 10칸 비교 — ⑤ 2번) |
| 1 | `contextScore`·`openDays`·세부 종류 판정(순수 함수) + `rankPlaces` context 옵션, RANK 숫자 | 서버 | 단위: ctx null → 지금과 **같은 순서·같은 점수**(회귀), 거리 0.3/1/3km 값, CTX_CAP·PC_CAP, 닫힘 '모름'은 0, 여행 날짜 하루라도 열면 CLOSED_ON_TRIP 0, have 감점, 세부 종류 4번째부터만 |
| 2 | rank-compare에 `--context=파일.json`(anchors·have·tripDays·inTrip) — 지금은 `rankPlaces(rows, {hp, ratings, now})`만 넘김 — 와 지표 2개: **앞 10칸 평균 최근접 앵커 거리**, **opening_hours 읽힘 비율** | 서버 | 변형 A(맥락 없음) / B(근처만) / C(근처+시간) / D(C+세부 종류)를 도쿄·교토·오사카 × 관광·맛집, `--now`를 12:00·15:00 JST 두 번. 보는 것: B·C에서 평균 앵커 거리가 줄고 **앞 10칸 서로 다른 브랜드 수·사진 비율이 A보다 떨어지지 않음**, 교토 관광에서 D가 세부 종류 수를 늘림, 앵커 없는 ctx면 A와 같음(자동 회귀) |
| 3 | `interestSignals`가 ctx도 만들고 `/places`에 연결, `day`·`ctx` 인자, `near_m`·`scheduled`, 일정 쓰기 때 캐시 비우기 | 서버 | 라우터 시험(가짜 db): 여행 중/전/없음 세 경우 ctx, day 인자 우선. web-peek `--login`으로 여행 날짜를 오늘로 둔 테스트 계정 — 일정 장소 근처가 앞에 오는지, 일정에 넣은 곳이 내려가는지 |
| 4 | 숙소 칸(안 A 또는 B) SQL + 일정 화면 "숙소" 입력 | 사용자 SQL → 서버·앱 | 숙소만 넣은 빈 일정에서 첫 화면이 숙소 근처로 바뀌는지(실기기), 탈퇴 시 삭제 |
| 5 | (선택) 앱 카드에 "일정에 있음"·"숙소에서 400m" | 앱 | 디자인 결정 뒤 |

**진행(2026-12-25 12:34 KST 회차, 전부 결재 대기)**: 0번 → 앱 `autopilot/map-auth-header`(#522, 첫 페이지 기기 저장본 키는 사용자 id 없이 그대로), 캐시 비우기는 그 위 `autopilot/map-cache-clear`. 1번 → 서버 `autopilot/ranking-trip-context`(#521: 근처·식사 시간 영업/닫힘·have 감점·CTX_CAP·PC_CAP, `day`·`ctx` 인자 검증) + 그 위 `autopilot/ranking-trip-days`(#526: `openDays` 여행 날짜 휴무 −0.8, 관광 세부 종류 4번째부터 −0.5 — 지금 데이터론 절·신사만 잡힘). 2번 → 그 위 `autopilot/rank-compare-context`, 3번 → 그 위 `autopilot/ranking-trip-route`(진행 중이면 다음 회차에 결재 카드). 함께 찾은 것: `smoothedRating`이 평균 별점 null을 0점으로 계산하던 것 → `autopilot/rating-null`(#523).

**위험**
- **동선 근처만 보이는 거품**: 근처항이 강하면 지도를 옮겨도 숙소 옆만 위. 막는 장치 = 최댓값(합 아님)·D0 1.2km·CTX_CAP 1.2·앵커가 지도 영역 밖이면 근처항이 거의 0. rank-compare에서 겹침@20이 너무 낮으면(예: 0.3 아래) A_NEAR를 내림.
- **닫힌 가게 오판**: 영업시간 잘못 읽으면 열린 가게를 내림 → '확실할 때만' 원칙, 감점은 식사 시간·여행 중에만. OSM 영업시간은 오래됐을 수 있음(바뀐 시간 반영 안 됨).
- **숙소 위치 = 민감한 개인 정보**(어디서 자는지). 처리방침 수집 항목 추가 필요 → [data-flow.md 8절](data-flow.md#8-추천용-앱-이용-기록2단계-관심사--처리방침-문구-초안play-답변-변화)에 문구를 같이. 서버 로그·관리자 화면에 좌표 안 남기기.
- **캐시로 늦게 반영**: 서버 10분(관심사 캐시) + 앱 5분 → 방금 일정에 넣은 곳이 계속 위. 0·3번의 캐시 비우기가 필수.
- **앱 재정렬과 충돌**: `photoFirst`·유튜버 맨 앞 붙이기가 서버 순서를 덮음(구멍 2). 맥락을 켠 뒤 "근처인데 사진 없는 곳이 너무 아래"라는 피드백이 오면 photoFirst를 걷어 낼지 결정 필요(사용자 지시 "사진 있는 곳 위주" 12-23과 부딪힘).
- **소수 사용자 시험 한계**: 사용자 7명·trips 9개라 실제 효과 측정 불가 → rank-compare 가짜 맥락 + 테스트 계정 스크린샷으로만 판정. A/B는 3단계.
- 일정 좌표 null·구글 장소(place_id null)는 근처항엔 쓰이지만 have 감점은 못 받음 — 같은 가게가 목록에 위로 뜰 수 있음(이름·좌표 매칭은 오탐 때문에 안 함).

## 6. 사용자에게 물어볼 것 / 할 일

- [ ] 1단계 서버 브랜치(`autopilot/ranking-v1`)를 main에 합쳐 배포할지(합치면 Render 자동 배포). 합친 뒤 도시×카테고리 스크린샷으로 확인.
- [ ] "같은 브랜드는 앞 10칸에 한 번" — 적당한지(5칸·20칸?). 사진 없는 가게가 체인 둘째 매장보다 먼저 나오는 게 괜찮은지.
- [ ] 2단계 1번(OSM 재임포트, Overpass를 도시별로 다시 부름)과 2번 SQL 실행 시점.
- [ ] 노출·클릭 기록을 남겨도 되는지(개인정보처리방침에 한 줄 추가).
- [ ] 2단계-관심사 결정 대기 9가지(위 절 끝).
- [ ] 2단계 설계 바절 작업 1~9 결재, 인기항 상한 2.5·리뷰 이중 계산 유지·rating_n에 숨긴 리뷰 포함 여부.
- [ ] 2단계 설계 사절(여행 맥락): 작업 0~5 결재, 숙소 칸 안 A(여행당)·B(날마다), 일정에 넣은 곳 −1.0 vs 표시만, 개인+맥락 합 상한 2.0, 앱 `photoFirst` 유지 여부.

## 7. 출처 모음

- Airbnb: [Applying Deep Learning To Airbnb Search](https://arxiv.org/pdf/1810.09591) · [Managing Diversity in Airbnb Search](https://ar5iv.labs.arxiv.org/html/2004.02621) · [Learning To Rank Diversely](https://ar5iv.labs.arxiv.org/html/2210.07774) · [블로그](https://medium.com/airbnb-engineering/learning-to-rank-diversely-add6b1929621) · [사진 미적 점수](https://medium.com/airbnb-engineering/when-a-picture-is-worth-more-than-words-17718860dcc2) · [사진 분류](https://medium.com/airbnb-engineering/categorizing-listing-photos-at-airbnb-f9483f3ab7e3) · [사진 배치 연구](https://pubsonline.informs.org/doi/fpi/10.1287/mnsc.2022.4616)
- 호텔: [Ursu(Expedia)](https://knowledge.uchicago.edu/record/1646/files/Ursu_uchicago_0330D_13283.pdf) · [호텔 검색 위치 편향](https://arxiv.org/pdf/2002.12528) · [Booking.com 150개 모델](https://blog.acolyer.org/2019/10/07/150-successful-machine-learning-models/) · [Tripadvisor 작동 방식](https://www.tripadvisor.com/pages/service_en.html) · [Tripadvisor 2016 개편](https://www.hospitalitynet.org/opinion/4075902/2016-update-to-the-tripadvisor-popularity-index-algorithm-q-a)
- 지도: [Google 지역 순위](https://support.google.com/business/answer/7091?hl=en) · [Yelp LTR](https://engineeringblog.yelp.com/2014/12/learning-to-rank-for-business-matching.html) · [Yelp 검색](https://engineeringblog.yelp.com/2017/06/moving-yelps-core-business-search-to-elasticsearch.html) · [Yelp 감사 연구](https://arxiv.org/html/2308.02129v2)
- 쇼핑: [쿠팡 검색 인덱싱](https://www.theteams.kr/teams/8226/post/73242) · [쿠팡 중복 상품](https://yozm.wishket.com/magazine/detail/2242) · [공정위 쿠팡 제재](https://m.korea.kr/briefing/policyBriefingView.do?newsId=156635544) · [Amazon item-to-item](https://www.cs.umd.edu/%7Esamir/498/Amazon-Recommendations.pdf)
- 개념: [평균 별점으로 정렬하지 말 것](https://www.evanmiller.org/how-not-to-sort-by-average-rating.html) · [베이즈 평균](https://evanmiller.org/bayesian-average-ratings.html) · [별점 순위](https://www.evanmiller.org/ranking-items-with-star-ratings.html) · [HN 공식](https://www.righto.com/2009/06/how-does-newsyc-ranking-work.html) · [Reddit hot](https://medium.com/hacking-and-gonzo/1d9b0cf2c08d) · [MMR](https://www.cs.cmu.edu/~jgc/publication/MMR_DiversityBased_Reranking_SIGIR_1998.pdf) · [주제 다양화](https://archives.iw3c2.org/www2005/proceedings/docs/p22.pdf) · [클릭 편향](https://www.sigir.org/wp-content/uploads/2017/06/p003.pdf) · [톰슨 샘플링](https://arxiv.org/pdf/1707.02038) · [NDCG](https://www.fi.muni.cz/~xkohout7/Research/clanky_cizi/evaluation/p422-jarvelin.pdf) · [A/B 가드레일](https://www.cambridge.org/core/books/trustworthy-online-controlled-experiments/metrics-for-experimentation-and-the-overall-evaluation-criterion/4EA73D169EC43B58991D6824717E8FD3) · [POI 추천 조사](https://arxiv.org/pdf/2106.10069v2.pdf) · [여행 중 POI 추천 조사](https://arxiv.org/abs/2308.07426v2)

참고: 이 환경에서 arxiv.org·medium.com 본문은 직접 열 수 없어(네트워크 설정), 논문·블로그 내용은 검색 요약과 초록 기준이다. 숫자를 인용할 땐 원문 확인 권장.
