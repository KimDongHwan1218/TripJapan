// 도시 이름표(getCityLabel) — 대소문자가 달라도 한국어로(화면 테스트 31차 의심점), 모르는 값은 그대로
import { getCityLabel } from "@/constants/cities";

test("정확한 키는 그대로 한국어", () => {
  expect(getCityLabel("Osaka")).toBe("오사카");
});

test("소문자·대문자·앞뒤 공백도 같은 도시", () => {
  expect(getCityLabel("osaka")).toBe("오사카");
  expect(getCityLabel("TOKYO")).toBe("도쿄");
  expect(getCityLabel(" kyoto ")).toBe("교토");
});

test("빈 값은 빈 글자, 모르는 값은 그대로", () => {
  expect(getCityLabel(null)).toBe("");
  expect(getCityLabel("")).toBe("");
  expect(getCityLabel("Seoul")).toBe("Seoul");
});
