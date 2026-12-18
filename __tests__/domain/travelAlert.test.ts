import { cityInAlerts, josa, mentionsCity } from "@/domain/travelAlert";

describe("travelAlert", () => {
  it("'우리나라'는 도시 나라로 안 봄", () => {
    expect(mentionsCity("우리나라 국민은 주의", "나라")).toBe(false);
    expect(mentionsCity("나라현 일부 지역", "나라")).toBe(true);
    expect(mentionsCity("오사카·나라 지역", "나라")).toBe(true);
  });
  it("본문이 비면 unknown", () => {
    expect(cityInAlerts([{ title: "일본", content: "상세 정보가 없습니다." }], "도쿄")).toBe("unknown");
    expect(cityInAlerts([{ title: "일본", content: "후쿠시마 원전 반경" }], "도쿄")).toBe("miss");
    expect(cityInAlerts([{ title: "일본", content: "도쿄 일부" }], "도쿄")).toBe("hit");
  });
  it("조사", () => {
    expect(josa("유후인", "은", "는")).toBe("유후인은");
    expect(josa("도쿄", "은", "는")).toBe("도쿄는");
  });
});
