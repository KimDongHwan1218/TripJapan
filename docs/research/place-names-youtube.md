# 장소 한국어 이름을 YouTube에서 추론하기 — 약관 조사 (사용자 #275)

2026-12-24 조사. 결정 대기. 코드·DB 변경 없음.

아이디어: 가게의 일본어 원문 이름으로 YouTube를 검색하고, 한국인 영상의 제목·설명·댓글에서 한국인이 실제로 부르는 표기(예: 「一蘭」→ 이치란)를 뽑아 `places.name_ko`로 쓴다.

## 결론

- **약관 문언대로면 "API로 읽고 → 뽑은 이름을 DB에 영구 저장"은 막힌다.** Developer Policies III.E.4.h가 API Data로 "새 데이터나 파생 데이터를 만드는 것"을 금지하고, III.E.4.d는 사용자 동의 없이 받은 데이터(우리 경우 전부)를 30일 넘게 보관하지 못하게 한다. 추론한 이름만 저장해도 "API Data로 만든 파생 데이터"로 읽힐 여지가 크다. 이 조항은 원래 지표(metrics)를 겨냥한 것이라 해석이 갈릴 수 있지만, 할당량 증설 심사(Compliance Audit)를 받으면 그대로 걸릴 수 있다.
- **API를 거치지 않고 긁는 것(스크래핑)은 III.E.6이 명시적으로 금지.** 대안이 되지 않는다.
- AI·머신러닝을 직접 다룬 조항은 없다(2026-12 기준 원문에 없음). 다만 위 파생 데이터·보관 조항이 그대로 적용된다.
- 앱에 영상을 보여주지 않으면 표시·브랜딩 의무(III.F.2 "YouTube가 출처임을 밝혀라")는 생기지 않는다. 그래도 개인정보처리방침(ToS 7항)과 감사·모니터링(ToS 6항)은 적용된다.
- **쓸 수 있는 길**: (1) YouTube는 관리자가 직접 보고 고르는 **참고 자료**로만 쓴다. 사람이 이름을 정하면 그건 우리 편집 결과이지 API Data가 아니다. 관리자 사이트에 "유튜브에서 검색" 링크(youtube.com 검색 URL)만 달면 API도 필요 없다. (2) 자동 추론은 약관이 허용하는 다른 출처(네이버 검색 API 블로그·카페, 카카오 로컬, 한국어 위키백과)로 한다 — 각자 약관은 따로 확인해야 함.

## 조항 원문 (짧게)

출처: Developer Policies https://developers.google.com/youtube/terms/developer-policies , API Services Terms of Service https://developers.google.com/youtube/terms/api-services-terms-of-service , 할당량 https://developers.google.com/youtube/v3/determine_quota_cost

| 조항 | 원문 | 우리에게 뜻하는 것 |
|---|---|---|
| Policies III.E.4.h | "must not … access or use API Data to create new or derived data or metrics." | 제목·댓글에서 뽑은 이름 = 파생 데이터로 볼 수 있음. 핵심 장애물 |
| Policies III.E.4.d | Non-Authorized Data는 "limited amounts … temporarily", 30일 안에 삭제 또는 갱신 | 검색 결과·댓글 원문은 30일 넘게 못 둠(가능하면 아예 안 둠) |
| Policies III.E.4.c | "After 30 calendar days, the API Client must either delete or refresh the stored data." | 같은 30일 규칙 |
| Policies III.E.2.b | "Do not aggregate API Data … to gain insights into YouTube's usage" | 여러 영상·채널 데이터를 모아 분석하는 것 자체도 제한적 |
| Policies III.E.6 | must not "scrape YouTube Applications or Google Applications" | API 없이 긁기 금지 |
| Policies III.F.2.a | "must make clear to the viewer that YouTube is the source of the relevant content" | 영상·데이터를 화면에 보여줄 때만 해당 |
| Policies III.D.3 | "apply for a quota extension by completing an API Compliance Audit" | 증설하려면 심사 → 용도가 그대로 드러남 |
| ToS 7 | "Each API Client will provide and adhere to a published privacy policy" | 처리방침에 YouTube API 사용 명시 필요 |
| ToS 24.3 | 종료 시 "delete all … API Data" | 키를 끊으면 받은 것 전부 삭제 |

## 할당량 (기본 10,000단위/일, 태평양시 자정 초기화)

- `search.list` 100단위/회, `commentThreads.list` 1단위/회, `videos.list` 1단위/회. 페이지를 넘길 때마다 다시 과금.
- 가게 1곳 = 검색 1회(100) + 상위 영상 5개 댓글 1쪽씩(5) ≈ 105단위 → **하루 약 90곳**. 13만 건 places는 비현실적이고, 인기 상위 몇천 곳만 해도 한 달 이상.
- 일부 구글 문서는 `search.list`에 별도 일일 호출 한도(100회)가 있다고 적고 있어, 실제 한도는 Cloud 콘솔 Quotas 화면에서 확인해야 함.

## 설계 초안 (약관 위험을 감수하고 진행할 경우)

1. **서버 경유만**: 앱은 YouTube를 부르지 않는다. 서버 배치 스크립트(`TripJapan_Server/scripts/`)가 API 키로 호출. 키는 .env.
2. **원문은 저장하지 않음**: 검색 결과·제목·설명·댓글은 메모리에서만 처리하고 버린다. 디버깅용 임시 저장이 필요하면 30일 TTL 테이블 + 매일 삭제 크론.
3. **저장하는 것**: `name_ko` 후보 문자열, 출처 표시(`name_ko_source='youtube_hint'`), 처리 날짜. 영상 ID·채널·댓글 작성자는 저장 안 함.
4. **사람 승인**: 후보는 관리자 사이트에서 사람이 승인해야 `name_ko`에 반영. 승인된 값은 우리 편집 결과로 취급(그래도 III.E.4.h 해석 위험은 남음).
5. **처리량**: 하루 80곳 이하(여유 10%), 인기 순(ranking.md 점수) 상위부터.
6. **처리방침**: data-flow.md에 "YouTube API 사용, Google 개인정보처리방침 링크" 추가.

권장안은 위 설계 대신 **관리자 사이트에 YouTube 검색 링크만 다는 수동 참고 방식** + 자동 추론은 다른 출처.

## 사용자 확인 항목

1. 약관 해석 위험(III.E.4.h)을 감수하고 API 자동 추론을 할지, 수동 참고 방식으로 갈지.
2. 수동 방식이면 관리자 사이트에 "YouTube·네이버에서 검색" 버튼을 달지.
3. 자동 추론 출처를 네이버 검색 API(블로그, 하루 25,000회 무료)로 바꿔 약관을 조사할지.
4. 진행한다면 대상 범위(인기 상위 몇 곳까지).
