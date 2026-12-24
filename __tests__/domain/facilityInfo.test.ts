import { facilityFilters, facilityLines, facilityTags, firstSentence, floorOf, gateOf } from "@/domain/facilityInfo";

describe("facilityInfo", () => {
  test("개찰구 안/밖 — '안팎'·'안내'는 안쪽이 아님", () => {
    expect(gateOf("개찰구 밖, 다카마쓰 오르네 에스컬레이터 아래")).toBe("out");
    expect(gateOf("개찰구 안. 야에스 남쪽에서 게이요선으로 가는 지하 통로.")).toBe("in");
    expect(gateOf("역 구내 설치. 세부 층·통로와 개찰구 안팎은 공식 구내도 참조.")).toBeNull();
    expect(gateOf("역 내 설치. 세부 위치는 현장에서 확인해 주세요.")).toBeNull();
  });
  test("층", () => {
    expect(floorOf("국내선 지하 2층과 연결")).toBe("지하 2층");
    expect(floorOf("2층 로비.")).toBe("2층");
    expect(floorOf("뮤지엄숍 부근.")).toBeNull();
  });
  test("긴 안내문은 첫 문장만", () => {
    expect(firstSentence("무료 충전 서비스(공식 명시).")).toBe("무료 충전 서비스");
    expect(firstSentence("유료 대여. 현재 요금은 대여 화면 확인.")).toBe("유료 대여");
  });
  test("충전 카드 — 있는 값만 줄·딱지로", () => {
    const f = { description: "", info: [{ label: "방식", value: "현장 충전" }, { label: "요금", value: "무료 충전 서비스(공식 명시)." }, { label: "운영 시간", value: "07:00~23:00" }] };
    expect(facilityTags("charging", f)).toEqual(["현장 충전", "무료"]);
    expect(facilityLines(f).map((x) => x.text)).toEqual(["무료 충전 서비스", "07:00~23:00"]);
  });
  test("필터는 맞는 곳이 있을 때만", () => {
    expect(facilityFilters("locker", [{ description: "개찰구 밖" }]).map((x) => x.key)).toEqual(["out"]);
    expect(facilityFilters("unknown", [{ description: "개찰구 밖" }])).toEqual([]);
  });
});
