# 글자 역할·여백 기준(사용자 #138, 2026-12-17)

사용자: "AI가 만든 디자인은 (1) 의도된 격자·여백 — 여백이 시선을 이끌고 정보 위계를 나눠야 하는데 화면을 채우기만 하고,
(2) 글자의 결 — 역할마다 자간·행간을 다듬지 않는다." → 외부 기준을 모아 **역할별 글자**와 **근접 여백**을 정하고 홈·장소 상세에 먼저 적용.
값은 코드 `styles/foundation.ts`(`role`, `rhythm`)가 단일 출처. 기존 글자 단계·색 규칙은 [DESIGN.md](../DESIGN.md) "글자·색 기준", 마디아 기준은 [madia.md](madia.md).

## (a) 외부 기준

| 출처 | 확인한 값 | 우리에게 주는 뜻 |
|---|---|---|
| Apple HIG Typography — Dynamic Type 기본(Large) 표 <https://developer.apple.com/design/human-interface-guidelines/typography> (원문 `.md` 판으로 확인) | Large Title 34/41, Title1 28/34, Title2 22/28, Title3 20/25, Headline 17/22 Semibold, Body 17/22, Subhead 15/20, Footnote 13/18, Caption1 12/16, Caption2 11/13. 최소 11pt | 행간 비율이 큰 글자 ≈120%, 본문 ≈130%, 작은 글자 ≈135%. 라틴 기준이라 한글은 더 넓게 |
| 같은 문서 "Tracking values"(SF Pro) | 12pt 0, 13pt −0.08, 14pt −0.15, 15pt −0.23, 16pt −0.31, 17pt −0.43, 20pt −0.45, 22pt −0.26, 28pt +0.38, 11pt +0.06 | **작은 글자는 0~양수, 본문 크기에서 가장 좁고**, 20pt부터 Display 광학 크기로 바뀌어 다시 넓어짐. 한 비율(−2.5%)을 모든 크기에 쓰는 건 근거가 없음 |
| Material 3 TypeScaleTokens(androidx 소스) <https://github.com/androidx/androidx/blob/androidx-main/compose/material3/material3/src/commonMain/kotlin/androidx/compose/material3/tokens/TypeScaleTokens.kt> | Title Large 22/28 0, Title Medium 16/24 +0.15 Medium, Body Large 16/24 +0.5, Body Medium 14/20 +0.25, Body Small 12/16 +0.4, Label Small 11/16 +0.5, Headline Small 24/32 0 | 역할(display·headline·title·body·label)로 이름 붙임. 작은 글자일수록 자간을 **벌림** — 같은 방향 |
| Material 3 Typography(Compose 문서) <https://developer.android.com/reference/kotlin/androidx/compose/material3/Typography> | headline = "짧고 중요한 글이나 **숫자**", title = 중간 강조의 짧은 글, label = 버튼·탭·카드 | 큰 숫자(기온·환율)는 headline 역할 → `role.number` |
| Pretendard 저장소 <https://github.com/orioncactus/pretendard> | "자간·크기·광학 보정 없이도 가독성이 확보되도록" 설계. tnum(고정폭 숫자) 지원 | 큰 자간 보정은 필요 없음 — 제목만 살짝 좁히고 작은 글자는 0 근처 |
| 한글 UI 조판 관행(요즘IT 디자인 칼럼, 검색 요약) <https://yozm.wishket.com/magazine/detail/1017/> | "글자가 커질수록 자간이 멀어 보이므로 줄이고, 작아질수록 식별이 어려우므로 늘린다" | 크기별 자간 곡선의 근거 |
| 토스 TPS 소개 <https://toss.im/tossfeed/article/beginning-of-tps> + 실측 정리(오파두 갤러리, 비공식) | 전용 서체 7굵기, 버튼 글자 `letter-spacing: -0.01em`(실측) | 토스도 버튼·작은 글자는 −1% 수준으로 약하게. 공식 TDS 수치는 비공개 |
| Maersk 디자인 시스템 — monospaced numbers <https://designsystem.maersk.com/content/numbers/monospaced-numbers/> | 비교하는 숫자(표·금액)는 고정폭, 문장 속 숫자는 비례폭 | 시간 목록·금액·기온에 `tabular-nums` |
| 유럽 데이터 시각화 가이드 — fonts for numbers <https://data.europa.eu/apps/data-visualisation-guide/fonts-for-numbers> | 바뀌는 숫자는 고정폭이어야 흔들리지 않음 | 환율·기온·사진 n/N |
| Airbnb Cereal 사례 <https://airbnb.design/working-type> + 비공식 스타일 정리 <https://styles.refero.design/style/194faa2f-2f69-4bbf-9e29-290f28fa8ca2> | 이름 붙은 글자 스타일(크기·행간·자간 묶음, 예 TextTitle3 24/32), 8px 기본 단위, 구역 간 48~64 | 역할 이름으로 고르게, 구역 사이는 크게(우리 chapter 56) |

못 연 것: m3.material.io·jsdelivr·요즘IT 원문·오파두는 세션 네트워크에서 막힘(검색 요약만 사용). 트리플·마이리얼트립의 공개 스펙은 찾지 못함 — 앱 화면 관찰로 아래 (d)를 정함.

## (b) 글자 역할(`foundation.role`)

크기는 t1~t8 단계 안에서만 고르고(DESIGN.md), 역할이 **행간·자간·숫자 모양**을 정한다. 자간은 px(RN 단위).

| 역할 | 크기/굵기 | 행간 | 자간 | 숫자 | 근거 |
|---|---|---|---|---|---|
| headline 홈 첫 문장 | 22 / 700 | 30(136%) | −0.6(−2.7%) | | 두 줄짜리 큰 문장 — 줄 사이가 붙으면 덩어리로 안 읽힘. 큰 한글은 좁게 |
| placeName 장소 이름 | 22 / 700 | 29(132%) | −0.55(−2.5%) | | 상세의 주인공. 2줄까지(1줄 말줄임 금지) |
| sectionTitle 구역 제목 | 18 / 700 | 24(133%) | −0.4(−2.2%) | | 한 줄 제목은 130% 남짓(HIG Title3 125%보다 한글 몫 +) |
| cardTitle 항목 이름 | 16 / 600 | 22(138%) | −0.25(−1.6%) | | HIG Headline 17/22, M3 Title Medium 16/24의 중간 |
| body 읽는 글 | 14 / 400 | 22(157%) | −0.15(−1%) | | 여러 줄 설명·리뷰. 한글은 글자 면이 꽉 차 라틴(143%)보다 넓게 |
| meta 보조 | 13 / 400 | 18(138%) | −0.1(−0.8%) | 비례 | HIG Footnote 13/18, 자간 −0.08 그대로 |
| label 칸 안 이름 | 13 / 600 | 18 | −0.1 | | 위젯 머리글·"100엔" |
| time 시각 | 13 / 600 | 18 | 0 | **tabular** | 09:30·13:00이 세로로 줄 맞음 |
| date 날짜 범위 | 16 / 600 | 22 | −0.2 | **tabular** | 내 여행 카드 첫 줄 |
| figure 줄 안 숫자 | 13 / 600 | 18 | 0 | **tabular** | 도보 7분·1.2km·4.3·사진 2/5 |
| number 큰 값 | 22 / 700 | 28 | −0.4 | **tabular** | 기온·환율. 값이 바뀌어도 폭이 같음 |
| price 금액 | 18 / 700 | 24 | −0.3 | **tabular** | 아직 쓰는 곳 없음(티켓·입장료 생기면). "원"은 같은 크기, 숫자만 굵게 하지 않음 |
| badge 딱지 | 11 / 700 | 14 | +0.2 | | 11은 딱지·번호 점만(DESIGN.md). 작으니 벌림 |

원칙: 자간 **클수록 좁게, 13 이하는 0 근처**(HIG 표·M3·한글 관행이 같은 방향). 행간 **한 줄 제목 ≈130%, 읽는 글 ≈155%**.
`components/ui/Text`의 일괄 −2.5%는 `letterSpacing`이 있으면 물러나므로, `role`을 쓰는 곳만 바뀐다.

## (c) 여백 규칙(`foundation.rhythm`)

- 격자: 4pt 단위, 좌우 여백 20(`ui.gutter`). 모든 간격은 rhythm 칸 중 하나 — 화면에 12·14·28·36 같은 손 숫자를 쓰지 않는다.
- 근접(proximity): **안쪽 간격 < 바깥 간격**을 항상 지킨다. 같은 간격이면 묶음이 안 보인다.

| 칸 | 값 | 쓰는 곳 |
|---|---|---|
| tight | 4 | 이름↔메타, 라벨↔값, 날짜↔요약 — 한 덩어리 |
| inner | 8 | 구역 제목↔내용, 리뷰 카드 사이 |
| item | 12 | 목록 줄 사이, 가로 카드 사이 |
| group | 16 | 같은 구역 안의 다른 묶음(목록↔버튼, 주소·영업 정보·출처 같은 사실 묶음끼리), 카드 안쪽 여백 |
| block | 32 | 구역↔구역 |
| chapter | 56 | 성격이 바뀔 때 — 홈 "내 여행" 덩어리 → 다른 사람·추천 |

## (d) 화면별 우선순위

**홈(오늘 탭)** — 질문은 "내 여행, 지금 뭘 하면 되지?"(ia-audit).

1. 첫 문장(여행까지 n일 / n일차) — 가장 큰 글자 `headline`, 위아래 여백으로 혼자 섬.
2. 내 여행 카드(날짜·준비 정도) — `date` 굵은 숫자 + `meta`. 첫 문장과 group 16으로 붙어 한 덩어리.
3. 오늘(첫날) 일정 — `sectionTitle` + 시간 `time`(고정폭, 줄 맞춤) + 장소 `cardTitle`. 카드와 block 32.
4. ── chapter 56 ── 여기까지가 "내 것". 이 큰 틈이 홈을 둘로 나눈다(여행 없을 땐 block 32).
5. 여행자 사진 → 날씨·환율(숫자 `number`/`label`) → 가볼 곳, 사이 block 32. 숫자는 크게, 설명은 meta로 물러남.

**장소 상세** — 질문은 "여기 어떤 곳이고, 갈 만하고, 어떻게 가지?"

1. 이름 `placeName`(2줄까지) + 오른쪽 거리/도보 `figure`(고정폭) — 시트를 내려도 보이는 자리.
2. 별점·종류·추천 `meta`, 이름과 tight 4로 붙음. 머리 아래 group 16 뒤 사진 줄.
3. 설명 `body`(157% 행간) — block 32.
4. 사실 묶음(주소·영업 정보·출처) — 서로 group 16로 모아 하나의 덩어리로(전엔 28씩 떨어져 흩어진 구역들로 보였음).
5. 리뷰 — block 32, `sectionTitle`의 평균 별점 숫자는 고정폭.
6. 동작(저장·공유·일정에 담기)은 아래 고정 줄(DESIGN.md).

## (e) 바뀐 것(2026-12-17, 브랜치 autopilot/type-space-33)

| 자리 | 전 | 후 |
|---|---|---|
| 자간 | 모든 글자 −2.5%(12px도 −0.3) | 홈·상세는 역할별: 22 −0.55~−0.6 / 18 −0.4 / 16 −0.25 / 14 −0.15 / 13 −0.1~0 / 11 +0.2 |
| 홈 첫 문장 | t2 22/29 | headline 22/30 |
| 홈 구역 제목 | t5 16 bold(사진 구역 LinkTitle 20과 2단계 차이로 위계가 뒤집힘) | sectionTitle 18/24 |
| 홈 여행 날짜 | t5 16/23 | date 16/22 tabular |
| 홈 일정 시간 | t7 + tabular | time 13/18 600 tabular |
| 홈 날씨·환율 숫자 | t2 22/29 | number 22/28 tabular |
| 홈 간격 | 16·28·36·36·36, 줄 10, 버튼 위 12 | group 16·block 32·**chapter 56**·32·32, 줄 item 12, 버튼 위 16 |
| 상세 이름 | t2, 줄 제한 없음 | placeName, 2줄 |
| 상세 거리·도보 | t7 | figure tabular |
| 상세 설명 | t6 14/21 | body 14/22 |
| 상세 구역 간격 | 모두 28 | 이야기 구역 block 32 / 사실 묶음 group 16 |
| 상세 정보 줄 | 줄 14, 라벨↔값 2 | group 16, tight 4 |
| rhythm | inner·block·chapter | + tight 4·item 12·group 16 |

남은 것: 실기기 확인(이번엔 못 함), 다른 화면에 `role` 넓히기(일정·검색 목록 → 그 다음 Text의 일괄 −2.5%를 크기별 곡선으로 바꿀지 결정), `kit Section`·`LinkTitle`의 제목도 role로.
