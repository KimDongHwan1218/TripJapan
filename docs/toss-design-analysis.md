# 토스 디자인 분석 → 타비 적용 원칙

조사일: 2026-11-05. "공식"은 토스가 직접 낸 문서, "2차"는 제3자 정리·측정이라 참고만 한다.

## 1. 토스가 실제로 하는 것

### 핵심 가치: 단순함
"사용자가 특별히 알아야 하는 것, 배워야 할 것 없이 직관적으로 이해할 수 있는 상태"(2차, 토스 디자이너 원칙 정리).

| 영역 | 원칙 | 뜻 |
|---|---|---|
| 제품 | Minimum feature | 이 기능 없이 목표를 달성할 수 없는가? 기능이 늘수록 제품이 어려워진다 |
| 제품 | Casual Concept | 전문 용어 대신 친숙한 개념 |
| 제품 | Less Policy | 사용자가 알아야 할 규칙 최소화 |
| UX | One thing per One page | 한 화면에 메시지 하나. 지우고, 제외하고, 제거 |
| UX | Tap & Scroll | 핵심 흐름은 탭과 세로 스크롤만. 좌우 스크롤·스와이프 지양 |
| UX | Easy to Answer | 질문에 3초 안에 답할 수 있게, 기억하기 힘든 건 알아서 찾아줌 |
| UX | Value First, Cost Later | 가치를 먼저, 입력 같은 비용은 나중에 |
| UX | No Ads Patterns | 배너가 아니라 기능처럼 보이게 |
| UX | Context-based | 사용 맥락에 맞는 흐름 |
| UX | No More Loading | 기다리게 하지 않게 정책·UX·기술 총동원 |
| UX | Sleek Experience | 의식 못 할 만큼 매끈하게. 예: 누르면 요소가 살짝 작아짐 |

### 글쓰기 (공식)
- 코어 밸류: Clear, Concise, Casual, Respect, Emotional
- 8원칙: 다음 화면 예상 힌트 / 의미 없는 단어 제거 / 의미 없는 문장 제거 / 핵심 메시지만 / 소리 내어 읽기 쉽게 / 강요·공포 금지 / 모두가 이해 / 숨은 감정 공감
- 규칙: 모든 문구 해요체. 능동형("됐어요"→"했어요"). 긍정형("없어요"→"~하면 할 수 있어요"). 과한 경어 금지("~시겠어요?" 등, 사용자 맥락 질문은 예외). 명사+명사 풀어쓰기. 다이얼로그 왼쪽 버튼은 "취소"가 아니라 **"닫기"**.
- 에러: "Navigating error" — 에러 문구의 역할은 다음 화면으로 넘어가게 안내하는 것. 상황별 템플릿.

### 시각·구조 (공식 TDS)
- **색**: 회색 10단계 + 파랑·빨강·주황·노랑·초록·청록·보라 각 10단계. 페이지 배경은 회색, 그 위 층은 흰색.
- **글자**: 위계를 토큰으로 고정. 30/26/22/20(제목), 17/15(본문), 13("안 읽어도 됨"), 11("아예 안 읽어도 됨"). 토큰 설명 자체가 읽기 우선순위다.
- **버튼**: fill(강조)·weak(보조) 두 종류뿐. 로딩 중 너비가 변하지 않음. 비활성 표시.
- **ListRow**: 앱의 뼈대. left(에셋) / contents(글자) / right(값·화살표·스위치·배지). 위아래 패딩 8·12·16·24, 좌우 20·24. **주요 정보는 왼쪽, 날짜·가격·상태값은 오른쪽.** 로딩도 같은 자리 Loader.
- **BottomCTA**: 하단 고정 버튼 하나(또는 둘). 키보드 위 고정, safe area 처리, 뒤 내용이 비치지 않게 배경 그라데이션.
- 핵심 컴포넌트가 11개뿐: Badge, Border, BottomCTA, Button, Asset, ListRow, ListHeader, Navigation, Paragraph, Tab, Top. 거의 모든 화면이 이 조합이다.

### 그래픽 (공식 UX 가이드)
- 의미 전달용. 한 화면에 핵심 그래픽 하나, 핵심 정보를 가리거나 밀지 않게.
- 아이콘 24~40, 두 개 이상 병렬 조합 금지.
- 파티클·과한 그라데이션 금지. 오류가 아닌데 느낌표, 기다릴 필요 없는데 로딩 애니메이션 금지.

### 다크패턴 (공식)
진입 즉시 바텀시트, 뒤로 가기를 막는 시트, 거절할 수 없는 구조, 예상 못 한 전면 광고, CTA만 보고 다음 행동을 예상할 수 없는 경우 금지.

### 수치가 공식이 아닌 것 (2차 측정)
버튼 높이 56/48/38/32, 모서리 16/14/10/8, 누름 scale 0.96. 공식 문서에 모션 duration·간격 토큰은 없음.

## 2. 타비가 지금 못 하고 있는 것

사용자 지적("완성도·마감이 떨어짐, 상호작용·그래픽이 없음")을 위 기준으로 보면:

| 문제 | 타비 현재 | 토스 기준 |
|---|---|---|
| 뼈대가 없음 | 화면마다 카드·타일·칩·목록이 제각각 | 거의 전부 ListRow + 같은 카드 |
| 색이 면을 덮음 | 파스텔 면·타일 | 면은 무채색, 색은 아이콘과 중요한 값에만 |
| 누름 반응 | opacity만 살짝, 없는 곳도 있음 | 모든 터치에 같은 반응(살짝 작아짐) |
| 등장·전환 | 툭 나타남 | 매끈하게 |
| 글자 위계 | 화면마다 크기가 다름 | 7단계 고정, 13 이하는 "안 읽어도 되는 것" |
| 문구 | 설명·반복 문장, "취소", 영어 Day | 해요체, 핵심만, 다음 행동이 보이는 버튼 |
| 한 화면 메시지 | 홈에 8종 정보 | 메시지 하나씩 카드로 |
| 가로 스크롤 | 카드·칩 옆으로 넘기기 | 세로 스크롤 + 더 보기 |
| 광고형 요소 | 히어로 배너, 추천 여행지 배너 | 기능처럼 |

## 3. 타비 "토스형" 규칙

토스를 베끼지 않는다. 토스 폰트·그래픽·UI Kit은 앱인토스 범위 밖 사용 불가이고, 타비는 파랑이 아니라 **타비 레드**를 쓴다. 가져오는 건 원칙과 구조다.

1. **뼈대는 하나**: 회색 페이지 + 흰 카드 + ListRow. 새 화면도 `components/kit` 조합으로만.
2. **색은 값어치가 있을 때만**: 면은 무채색. 색은 ① 아이콘 글리프 ② 금액 변동·오늘·D-day 같은 중요한 값 ③ 화면당 하나뿐인 주요 버튼.
3. **주요 정보는 왼쪽, 값은 오른쪽.**
4. **글자 7단계**: 30·26·22·20·17·15·13. 그 밖의 크기 금지.
5. **버튼은 fill·weak 두 종류.** 주요 버튼은 화면당 하나, 하단 고정.
6. **모든 터치에 같은 반응**: 살짝 작아졌다 돌아옴. 목록은 배경도 함께.
7. **등장은 위로 살짝 떠오르며.** 짧게(240ms), 기다리게 하지 않음.
8. **세로로만**: 핵심 흐름에 가로 스크롤 금지(사진 넘기기 제외).
9. **문구**: 해요체, 제목이 말한 걸 설명에서 반복하지 않기, 버튼은 다음 행동을 말하기, 왼쪽 버튼은 "닫기".
10. **광고처럼 보이는 것 제거.**

## 출처
- [Colors - TDS](https://tossmini-docs.toss.im/tds-mobile/foundation/colors/), [Typography - TDS RN](https://tossmini-docs.toss.im/tds-react-native/foundation/typography/), [Button - TDS](https://tossmini-docs.toss.im/tds-mobile/components/button/)
- [ListRow](https://tossmini-docs.toss.im/tds-mobile/components/ListRow/list-row-overview/), [BottomCTA](https://tossmini-docs.toss.im/tds-mobile/components/BottomCTA/Single/)
- [앱인토스 UI/UX 가이드](https://developers-apps-in-toss.toss.im/design/consumer-ux-guide.md), [TDS 개요](https://developers-apps-in-toss.toss.im/design/components.md)
- [토스의 8가지 라이팅 원칙](https://toss.tech/article/8-writing-principles-of-toss), [에러 메시지 시스템](https://toss.tech/article/introducing-toss-error-message-system), [디자인 시스템 다시 생각해보기](https://toss.tech/article/rethinking-design-system)
- 2차: [토스 디자이너들의 프로덕트 원칙](https://brunch.co.kr/@figmaster/8), [oh-my-design Toss](https://oh-my-design.kr/design-systems/toss)
