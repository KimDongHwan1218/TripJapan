// 앱 공통 글자(components/ui/Text) — 굵기별 Pretendard 파일 고르기(fontWeight는 지움), 자간 -2.5% 기본값,
// 직접 준 letterSpacing·다른 글꼴은 그대로, 폰 글자 크기 무시(allowFontScaling false), TextInput도 같은 규칙.
// 2026-12-25 오토파일럿(tests-screens-46)
import React from "react";
import { StyleSheet } from "react-native";
import { render, screen } from "@testing-library/react-native";
import Text, { TextInput } from "@/components/ui/Text";

const flat = (el: { props: { [k: string]: any } }) => StyleSheet.flatten(el.props.style as never) as Record<string, unknown>;

test("굵기 없으면 Regular, 자간은 기본 크기 14 × -0.025 = -0.35", () => {
  render(<Text>가</Text>);
  const s = flat(screen.getByText("가"));
  expect(s.fontFamily).toBe("Pretendard-Regular");
  expect(s.letterSpacing).toBe(-0.35);
  expect(s.fontWeight).toBeUndefined();
});

test.each([
  ["500", "Pretendard-Medium"],
  ["600", "Pretendard-SemiBold"],
  ["700", "Pretendard-Bold"],
  ["bold", "Pretendard-Bold"],
  ["900", "Pretendard-Bold"],
  ["300", "Pretendard-Regular"],
  ["normal", "Pretendard-Regular"],
] as const)("fontWeight %s → %s, fontWeight는 지움", (w, fam) => {
  render(<Text style={{ fontWeight: w }}>나</Text>);
  const s = flat(screen.getByText("나"));
  expect(s.fontFamily).toBe(fam);
  expect(s.fontWeight).toBeUndefined();
});

test("자간은 글자 크기 비례, 소수 둘째 자리 반올림(17 → -0.43)", () => {
  render(<Text style={{ fontSize: 17 }}>다</Text>);
  expect(flat(screen.getByText("다")).letterSpacing).toBe(-0.43);
});

test("직접 준 letterSpacing(0 포함)은 그대로", () => {
  render(<Text style={{ fontSize: 20, letterSpacing: 0 }}>라</Text>);
  expect(flat(screen.getByText("라")).letterSpacing).toBe(0);
});

test("Pretendard가 아닌 글꼴은 그대로 두고 자간·굵기도 건드리지 않음", () => {
  render(<Text style={{ fontFamily: "monospace", fontWeight: "700" }}>마</Text>);
  const s = flat(screen.getByText("마"));
  expect(s.fontFamily).toBe("monospace");
  expect(s.fontWeight).toBe("700");
  expect(s.letterSpacing).toBeUndefined();
});

test("Pretendard-로 시작하는 글꼴을 줘도 굵기 기준으로 다시 고름", () => {
  render(<Text style={{ fontFamily: "Pretendard-Bold" }}>바</Text>);
  expect(flat(screen.getByText("바")).fontFamily).toBe("Pretendard-Regular");
});

test("배열 스타일도 합쳐서 판단", () => {
  render(<Text style={[{ fontSize: 10 }, { fontWeight: "600" }]}>사</Text>);
  const s = flat(screen.getByText("사"));
  expect(s.fontFamily).toBe("Pretendard-SemiBold");
  expect(s.letterSpacing).toBe(-0.25);
});

test("allowFontScaling 기본 false, 직접 넘기면 그 값", () => {
  render(
    <>
      <Text>아</Text>
      <Text allowFontScaling>자</Text>
    </>
  );
  expect(screen.getByText("아").props.allowFontScaling).toBe(false);
  expect(screen.getByText("자").props.allowFontScaling).toBe(true);
});

test("TextInput도 Pretendard·자간·글자 크기 고정", () => {
  render(<TextInput testID="in" style={{ fontWeight: "700", fontSize: 16 }} />);
  const el = screen.getByTestId("in");
  const s = flat(el);
  expect(s.fontFamily).toBe("Pretendard-Bold");
  expect(s.letterSpacing).toBe(-0.4);
  expect(el.props.allowFontScaling).toBe(false);
});
