# 시안 보드(사용자 #94) 처음 내용 만들기 — 결재 대기·고르기 중 '디자인이라 스크린샷이 필요한 것'을
# 시안 A~D(정보 구조 ia-a~d) 와 그 안의 결정사항으로 옮긴다. 출력: docs/research/design-board.seed.json
# 그림 경로는 비공개 버킷 경로(runs/<실행 번호>/<파일>)만 — 그림 자체는 저장소에 넣지 않는다.
import json, os

BEFORE = "47262023484"  # master 그대로(autopilot/baseline) 2026-12-04 실행
RUN = {"a": "47108071845", "b": "47108076836", "c": "47123895678", "d": "47123900447"}
IA_BASE = RUN["c"]  # 하위 화면은 ia-base 공통이라 성공한 실행 하나(c)에서 가져옴


def shot(run, name, cap=""):
    return {"url": f"runs/{run}/ci_{name}.png", "cap": cap}


MAIN = [("홈 위", "01_home"), ("홈 아래", "02_home_scroll"), ("일정", "03_schedule"), ("타비톡", "04_talk"),
        ("둘러보기", "05_search"), ("내 정보", "06_settings"), ("장소 상세", "d06_detail"), ("글 상세", "d10_post_detail")]

variants = [
    {"key": "a", "title": "시안 A — 여행 단계 중심(5탭)", "branch": "autopilot/ia-a-sync",
     "description": "홈 맨 위 한 장이 여행 단계(없음·전·중·후)에 따라 바뀜. 일정은 단계별 머리줄+지도, 둘러보기는 내 도시 → 종류 → 저장한 곳, 타비톡은 내 도시 글 먼저, 내 정보는 목록형."},
    {"key": "b", "title": "시안 B — 사진·피드 중심(5탭)", "branch": "autopilot/ia-b-sync",
     "description": "여행자·도시 사진이 맨 위, 내 여행은 얇은 띠. 일정 빈 날엔 추천 사진 줄, 둘러보기는 도시 사진 가로 줄, 타비톡은 사진 격자, 내 정보는 프로필형(설정은 톱니)."},
    {"key": "c", "title": "시안 C — 도구 중심(5탭)", "branch": "autopilot/ia-c-sync",
     "description": "홈은 환율·날씨·번역·코인락커·긴급 전화를 한 화면 격자로. 일정은 목록 먼저(지도는 버튼), 둘러보기는 지도가 첫 화면, 타비톡은 질문(게시판) 먼저."},
    {"key": "d", "title": "시안 D — 장소와 이야기를 한곳에(4탭)", "branch": "autopilot/ia-d-sync",
     "description": "타비톡 탭을 없애고 둘러보기 안 [장소 | 여행자 이야기]로 — 글을 장소·도시에 붙여 보여 줌. 홈은 단계 카드+사진 한 줄, 내 정보는 다녀온 여행 큰 카드가 맨 위."},
]
for i, v in enumerate(variants):
    v["sort"] = i
    v["final_images"] = [{"flow": cap, "label": cap, "path": f"runs/{RUN[v['key']]}/ci_{n}.png"} for cap, n in MAIN
                         if not (v["key"] == "d" and n == "04_talk")]
    v["applied_selections"] = {}

decisions = []


def dec(screen, question, options, sources, default=None):
    decisions.append({"variant_key": None, "screen": screen, "question": question, "options": options,
                      "source_task_ids": sources, "sort": len(decisions), "default": default or {}})


def onoff(screen, q, tid, pairs, yes, no="안 함 — 지금 그대로"):
    # pairs: [(cap, ci 이름)] → 전(master)·후(ia-base) 그림
    dec(screen, q, [
        {"key": "on", "label": yes, "task_id": tid, "images": [shot(IA_BASE, n, cap) for cap, n in pairs]},
        {"key": "off", "label": no, "images": [shot(BEFORE, n, cap + "(지금)") for cap, n in pairs]},
    ], [tid])


# 1) 메인 화면 고르기(#163~#167) — 시안마다 기본은 자기 것, 다른 시안 화면을 섞어 고를 수 있음
def screens(screen, tid, name, opts, default):
    o = [{"key": "0", "label": "지금 그대로", "images": [shot(BEFORE, name, "지금")]}]
    for k, label, v in opts:
        o.append({"key": k, "label": label, "images": [shot(RUN[v], name, f"시안 {v.upper()}")]})
    dec(screen, f"{screen} 화면을 어떤 모양으로?", o, [tid], default)

screens("홈", 163, "01_home", [("1", "단계 카드 — 맨 위 한 장이 여행 단계에 따라 바뀜", "a"), ("2", "피드형 — 사진이 맨 위, 내 여행은 얇은 띠", "b"),
                              ("3", "도구 격자 — 환율·날씨·번역·코인락커·긴급 전화", "c"), ("4", "단계 카드 + 사진 한 줄", "d")],
        {"a": "1", "b": "2", "c": "3", "d": "4"})
decisions[-1]["source_task_ids"] += [46, 162]
screens("일정", 164, "03_schedule", [("1", "단계별 머리줄 + 지도", "a"), ("3", "빈 날에 추천 사진 줄", "b"), ("2", "목록 먼저(지도는 버튼)", "c")],
        {"a": "1", "b": "3", "c": "2", "d": "1"})
screens("둘러보기", 165, "05_search", [("1", "허브 정리 — 내 도시 큰 사진 → 종류 → 저장한 곳", "a"), ("2", "사진 먼저 — 도시 사진 가로 줄", "b"),
                                    ("3", "지도가 첫 화면", "c")], {"a": "1", "b": "2", "c": "3", "d": "1"})
screens("타비톡", 166, "04_talk", [("1", "내 도시 글 먼저", "a"), ("2", "사진 격자 강화", "b"), ("3", "질문 먼저(게시판 목록)", "c")],
        {"a": "1", "b": "2", "c": "3"})
decisions[-1]["question"] += "(시안 D는 탭이 없어 고르지 않아요)"
dec("내 정보", "내 정보 화면을 어떤 모양으로?", [
    {"key": "1", "label": "목록형 — 프로필 줄 → 지난 여행·저장한 곳·내 글 → 설정", "images": [shot(RUN["a"], "06_settings")]},
    {"key": "2", "label": "프로필형 — 프로필(뱃지·글 격자)이 첫 화면, 설정은 톱니", "images": [shot(RUN["b"], "06_settings")]},
    {"key": "3", "label": "여행 기록형 — 다녀온 여행 큰 카드가 맨 위", "images": [shot(RUN["d"], "06_settings")]},
], [167], {"a": "1", "b": "2", "c": "1", "d": "3"})

# 2) 디자인 시스템 — 모든 시안 공통
dec("전체", "다크 모드(폰이 어두운 모드일 때)", [
    {"key": "light", "label": "밝게 고정 — 다크 모드는 나중에", "task_id": 152, "images": [{"url": "shots/2026-12-03/1796309163394-dark-L.png", "cap": "라이트"}]},
    {"key": "A", "label": "A 먹색(추천) — 아주 짙은 회색", "images": [{"url": "shots/2026-12-03/1796309165085-dark-A.png", "cap": "A"}]},
    {"key": "B", "label": "B 완전 검정 — OLED 배터리 절약", "images": [{"url": "shots/2026-12-03/1796309166415-dark-B.png", "cap": "B"}]},
    {"key": "C", "label": "C 따뜻한 밤 — 갈색 기운", "images": [{"url": "shots/2026-12-03/1796309167600-dark-C.png", "cap": "C"}]},
], [158, 152, 154])
dec("장소 상세·일정 편집", "지도 '선택한 장소' 핀 모양", [
    {"key": "0", "label": "지금 — 구글 빨간 물방울", "images": [shot("47164691872", "d06_detail", "지금")]},
    {"key": "A", "label": "A 진한 원 + 아래 이름표(다른 지도와 같은 문법)", "task_id": 182, "images": [shot("47176352968", "d06_detail", "A")]},
    {"key": "B", "label": "B 타비 레드 물방울 + 위 이름표", "images": [shot("47176426106", "d06_detail", "B")]},
], [189, 182])


def from_task(screen, q, tid, imgs, yes):
    dec(screen, q, [
        {"key": "on", "label": yes, "task_id": tid, "images": [{"url": i["after"], "cap": i["label"]} for i in imgs if i.get("after")]},
        {"key": "off", "label": "안 함 — 지금 그대로", "images": [{"url": i["before"], "cap": i["label"] + "(지금)"} for i in imgs if i.get("before")]},
    ], [tid])


ov_path = os.environ.get("OV")  # 대시보드 overview JSON(작업의 전후 그림을 가져옴)
T = {}
if ov_path:
    T = {t["id"]: t for t in json.load(open(ov_path))["tasks"]}
for tid, screen, q, yes in [
    (173, "전체", "글자 정의를 하나로(t단계) — 9화면", "반영 — 글자 크기·굵기가 단계표대로"),
    (159, "환율·애니성지·글쓰기·사진 번역", "4화면 글자 크기 숫자 → 글자 단계", "반영"),
    (160, "전체", "폰 '글자 크기' 설정을 앱에 적용 안 함(1.6배에서 깨짐 막기)", "반영 — 앱 글자는 고정"),
    (179, "전체", "아이콘 — 기본은 선, 켜진 것만 채움", "반영"),
    (181, "빈 화면·오류 8화면", "빈 화면·오류 표시를 하나로(EmptyState)", "반영"),
    (161, "타비톡", "타비톡 글 검색 — 위 프로필 사진 빼고 검색 아이콘", "반영"),
]:
    imgs = (T.get(tid) or {}).get("images") or []
    from_task(screen, q, tid, imgs, yes)

# 3) 정보 구조 하위 화면(ia-base 공통 — 결재 대기 중 그림 없던 것)
onoff("번역", "번역 — 고르는 화면 빼고 한 화면에(사진·말하기 + 자주 쓰는 문장)", 127, [("번역", "d04_translation"), ("자주 쓰는 문장", "d04b_phrase")], "반영")
onoff("날씨·환율·여행 경보", "도구 화면 3개 — 날씨(여행 날짜 축)·환율(계산기 먼저)·여행 경보(한 화면)", 129,
      [("날씨", "d01_weather"), ("환율", "d02_exchange"), ("여행 경보", "d03_travel_alert")], "반영")
onoff("하위 화면", "긴급 연락처·고객센터·글 상세 등 하위 화면 6개", 130, [("긴급 연락처", "d14_emergency"), ("고객센터", "d15_support"), ("글 상세", "d10_post_detail")], "반영")
onoff("하위 화면", "알림 설정·내가 쓴 글·애니성지·카테고리 카드", 131,
      [("알림 설정", "d12_notification_settings"), ("내가 쓴 글", "d20_my_posts"), ("애니성지", "12_anime_list"), ("카테고리", "d05_category")], "반영")
onoff("하위 화면", "글쓰기(사진 먼저)·편의시설(가장 가까운 곳)·장소 상세(유튜버 영상·일정에 담기)·약관", 132,
      [("글쓰기", "d17_post_create"), ("편의시설", "d08_facility"), ("장소 상세", "d06_detail"), ("약관", "d16_policy")], "반영")
decisions[-1]["source_task_ids"].append(38)
onoff("리뷰·여행 만들기", "리뷰 쓰기·여행 만들기 날짜·일정 편집 '저장한 곳'", 135, [("리뷰 쓰기", "d21_review_write")], "반영")

# 4) 기획 결정(코드 전 — 그림은 시안 페이지)
dec("홈·일정", "여행 준비 체크리스트 자리(시안 페이지 https://claude.ai/artifact/S14MLYzBckrEXaUk6qNXS6)", [
    {"key": "A", "label": "A 홈 내 여행 카드에 진행 막대 + 다음 할 일", "images": []},
    {"key": "B", "label": "B 일정 탭 한 줄", "images": []},
    {"key": "AC", "label": "A + C 시기별 준비 화면(추천)", "images": []},
    {"key": "none", "label": "지금은 안 만듦", "images": []},
], [106])
dec("일정", "여행을 만든 뒤 날짜·도시 바꾸기", [
    {"key": "a", "label": "날짜·도시 바꾸기 추가(추천)", "images": []},
    {"key": "b", "label": "시작일만 미루기·당기기", "images": []},
    {"key": "c", "label": "지금은 두기", "images": []},
], [214])
dec("홈", "관리자 사이트 배너(히어로·광고)를 홈에", [
    {"key": "a", "label": "홈에 다시 연결(0개면 자리 숨김, 추천)", "images": []},
    {"key": "b", "label": "관리자 탭·서버 경로 지우기", "images": []},
    {"key": "c", "label": "그대로 두기", "images": []},
], [206])

# 서버 시안 보드는 선택지 그림을 경로 문자열 목록으로 받음(설명 글은 cap 대신 desc에)
for d in decisions:
    for o in d["options"]:
        caps = [i["cap"] for i in o["images"] if i.get("cap")]
        if caps and not o.get("desc"):
            o["desc"] = " · ".join(caps)
        o["images"] = [i["url"] for i in o["images"]][:3]

out = {"variants": variants, "decisions": decisions,
       "moved_task_ids": sorted({t for d in decisions for t in d["source_task_ids"]})}
json.dump(out, open(os.path.join(os.path.dirname(__file__), "..", "docs", "research", "design-board.seed.json"), "w"),
          ensure_ascii=False, indent=1)
print(len(variants), "variants,", len(decisions), "decisions, moved:", out["moved_task_ids"])
