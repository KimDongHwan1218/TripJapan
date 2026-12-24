# 장소 사진 — 위키미디어 공용 점검·후보표

2026-12-24 오토파일럿(브랜치 autopilot/place-photos-2). 앞 단계는 HISTORY.md 2026-12-23 '장소 사진 채우기'(관광지 524곳 + 체인 브랜드 59개).

**규칙**: 저작권 확인된 것만 — 위키미디어 공용의 CC0·퍼블릭 도메인·CC BY·CC BY-SA, 작가·라이선스는 `data/commonsCredits.json`에 꼭 적는다(CC BY 계열 표시 의무, 상세 화면이 이 파일로 표시). 인스타·블로그·타베로그 수집 금지. 사진 파일은 저장소에 넣지 않고 공용 링크(`Special:FilePath/…?width=640`)만 DB `places.thumbnail_url`에 넣는다.

**적용은 사용자 PC에서** `scripts/apply-place-photos.mjs`로 한다(클라우드에는 Supabase 키가 없어 DB를 못 건드림). 바꾸기 전 값은 백업 파일로 남고 `--revert <백업>`으로 되돌린다. 백업은 PC Documents/TripJapan_backups에.

## 1. 깨진 링크 점검 (2026-12-24)

- `data/commonsCredits.json`의 공용 파일 575개 전부를 API imageinfo로 50개씩 확인 → **없어진 파일 0개, 이름 바뀜(리다이렉트) 0개, 라이선스가 기록과 다른 것 0개**.
- DB에 들어간 주소는 이 파일명으로 만든 것이라 이 결과로 대신한다(DB 직접 조회는 못 함).

## 2. 홍콩 사진 4장 교체 (바로 반영)

일본 장소에 홍콩 매장·홍콩 디즈니 사진이 붙어 있던 것. 위키데이터 P18(브랜드·놀이기구 전체 대표 사진)을 그대로 가져와서 생김.
교체 표는 `data/photoReplacements.json`(옛 파일명 → 새 파일명), 새 사진 출처는 `data/commonsCredits.json`에 추가(옛 출처는 되돌리기 대비로 남김). 네 장 모두 썸네일을 눈으로 확인함.

| 대상 | 옛 사진(홍콩) | 새 후보 파일 | 라이선스 | 작가 | 메모 |
|---|---|---|---|---|---|
| 세븐일레븐(브랜드) | Hong Kong International Airport Terminal 1 Level 5 7-Eleven 16-10-2025(15).jpg | 7-Eleven Itabashi Yotsuba Ni-chome branch 2022-10-23.jpg | CC0 | Asanagi | 도쿄 이타바시 매장 정면, 2022 |
| 모스버거(브랜드) | HK TKO 寶琳 … MOS Burger Restaurant March 2026 N13P 02.jpg | Mos Burger Akita-Hiroomote.jpg | CC BY-SA 4.0 | 掬茶 | 아키타 매장 정면, 2012 |
| 도쿄 디즈니씨 겨울왕국 구역 | World of Frozen, Hong Kong Disneyland 2023.jpg | Fantasy Springs - Frozen Kingdom.jpg | CC BY-SA 4.0 | Fred Cherrygarden | 판타지 스프링스 Frozen Kingdom, 2024 |
| 도쿄 디즈니랜드 덤보 | HK Disneyland 小飛象 Dumbo the Flying Elephant Oct-2013 Kiddie Plane Ride.JPG | Dumbo the Flying Elephant TDL.JPG | CC BY-SA 4.0 | Freddo | 2014, 앞쪽에 관람객 얼굴(공공장소라 공용 기준 문제없음). 대안: TDL Dumbo the Flying Elephant.jpg(CC BY-SA 3.0, ARICAD, 흐린 날·780px) |

적용(사용자 PC, 서버 폴더의 .env 사용):

```
node scripts/apply-place-photos.mjs ../TripJapan_Server --replace data/photoReplacements.json <백업폴더>/replace-2026-12-24.json
```

옛 홍콩 사진이 들어 있는 곳만 찾아 바꾼다(접두어 일치). 되돌리기: `--revert <백업폴더>/replace-2026-12-24.json`.

### 같이 본 의심 사진(교체 안 함, 결정 대기)

- 피자헛: `Pizza de cuatro variedades de Pizza Hut en Encarnación.png` — 파라과이에서 찍은 피자 사진(매장 아님). 일본 매장 사진으로 바꿀지.
- 파일명만으로 브랜드가 안 보이는 것 3장: `Bentendori, Naka Ward, Yokohama….jpg`, `Shirakawamura Shirakawago Timely exterior.jpg`, `2 Chome Senninchō, Hachiōji-shi … panoramio (21).jpg` — 어느 브랜드에 붙었는지 DB에서 확인 필요.

## 3. 사진 없는 체인 브랜드 후보표

이미 사진이 있는 59개 브랜드(세븐일레븐·로손·패밀리마트·스타벅스·스키야·KFC·유니클로·다이소 …)는 빼고, 한국 여행자가 자주 보는 일본 체인 52개를 골랐다. 검색어 목록은 `data/commonsChainQueries.json`.

**클라우드에서 위키미디어가 429(요청 너무 많음)로 막혀 맥도날드 1개만 끝남** — 처음 수십 번은 됐다가 공용 검색이 공유 IP를 막음(3초 간격·30초 대기로도 2분에 1개). 나머지는 사용자 PC에서 아래로 돌리면 된다(자유 라이선스·해외 지명 없음·이름 일치만 남김, 고른 뒤 꼭 눈으로 확인):

```
node scripts/commons-candidates.mjs data/commonsChainQueries.json <결과.json>
```

고른 뒤 적용: 매핑 `{ placeId: 파일명 }`을 만들어 `node scripts/apply-place-photos.mjs ../TripJapan_Server <매핑.json> <백업.json>`(비어 있는 곳만), 출처는 commonsCredits.json에 추가.

| 대상 | 후보 파일 | 라이선스 | 작가 | 메모 |
|---|---|---|---|---|
| 맥도날드 | McDonald's Kintetsu Higashi-Ikomaekimae store.jpg | CC BY-SA 4.0 | Tokumeigakarinoaoshima | 나라 히가시이코마역 앞 매장, 2020. 눈 확인 전 |
| 맥도날드 | McDonald's Seibu Shinjuku Ekimae Store (53331426115).jpg | CC BY 2.0 | Dick Thomas Johnson | 도쿄 세이부신주쿠역 앞, 6000px. 눈 확인 전 |
| 요시노야·마츠야·나카우·사이제리야·코메다 커피·미스터 도넛·스시로·하마스시·갓파스시·데니스·조나단·코코스·오오토야·이치란·잇푸도·마루가메 제면·하나마루 우동·롯데리아·퍼스트 키친·프레시니스 버거·서브웨이·텐야·링거 헛·토리키조쿠·고라쿠엔·페퍼런치·코메리·생마르크 카페·엑셀시오르 카페·카페 벨로체·호시노 커피·미니스톱·데일리 야마자키·세리아·마츠모토키요시·스기 약국·코스모스 약품·돈키호테·무인양품·빅카메라·요도바시 카메라·에디온·케이즈 덴키·시마무라·로프트·핸즈·세이유·이토요카도·칼디 커피 팜·공차·깃사 르누아르 (51개) | 미조사(429) | | | 위 스크립트로. 공용 분류 `Category:<브랜드> in Japan` 류도 볼 것 |

## 4. 관광지 사진 더 찾기

못 함 — 사진 없는 관광지 목록은 DB(`places`의 thumbnail_url 빈 관광 행)에만 있고, 클라우드엔 키가 없으며 공용 API도 429. 다음 회차: 사용자 PC에서 서버 `GET /places?category=관광&city=…` 첫 페이지 중 사진 없는 곳을 뽑아 `scripts/build-place-images.mjs`(OSM 태그 → 위키데이터 P18 → 라이선스 확인)로 다시 돌리거나, 위 후보 스크립트에 관광지 이름을 넣는다.
