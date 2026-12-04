# 시안 보드 처음 내용 넣기 — design-board.seed.json → 서버 /autopilot/design (SQL 20261204000000 실행 + 서버 배포 뒤 한 번)
# 사용: AUTOPILOT_KEY 환경변수 필요. 키는 출력하지 않는다.
# 시안마다 기본 선택(decision.default)은 '지금 브랜치가 반영한 것' = applied_selections 로 넣는다(사용자 고르기 칸은 비워 둠).
import json, os, sys, urllib.request

BASE = "https://tavi-server.onrender.com/autopilot"
KEY = os.environ["AUTOPILOT_KEY"]
seed = json.load(open(os.path.join(os.path.dirname(__file__), "..", "docs", "research", "design-board.seed.json")))


def req(method, path, body=None):
    r = urllib.request.Request(BASE + path, method=method, data=json.dumps(body).encode() if body is not None else None,
                               headers={"x-autopilot-key": KEY, "content-type": "application/json"})
    return json.load(urllib.request.urlopen(r, timeout=90))


have = req("GET", "/design")
if have.get("variants") or have.get("decisions"):
    sys.exit("이미 내용이 있어요 — 중복으로 넣지 않아요.")
for v in seed["variants"]:
    req("POST", "/design/variants", v)
applied = {v["key"]: {} for v in seed["variants"]}
for d in seed["decisions"]:
    default = d.pop("default", {})
    row = req("POST", "/design/decisions", d)
    for k, opt in default.items():
        applied[k][str(row["id"])] = opt
for k, sel in applied.items():
    req("PATCH", f"/design/variants/{k}", {"applied_selections": sel})
print("시안", len(seed["variants"]), "결정사항", len(seed["decisions"]), "넣음")
