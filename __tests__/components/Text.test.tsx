// components/ui/Text — 굵기 → Pretendard 파일 이름, fontWeight 지움, 자간 -2.5%(직접 준 값 우선),
// 다른 글꼴은 그대로, 폰 글자 크기 끔(allowFontScaling=false 기본). 2026-12-25 오토파일럿(tests-screens-59)
import React from "react";
import { StyleSheet } from "react-native";
import { render, screen } from "@testing-library/react-native";
import Text, { TextInput } from "@/components/ui/Text";

const flat = (el: { props: { [k: string]: unknown } }) => StyleSheet.flatten(el.props.style as never) as Record<string, unknown>;

describe("Text", () => {
  it("굵기 없으면 Regular, 자간은 기본 14의 -2.5%", () => {
    render(<Text>가</Text>);
    const st = flat(screen.getByText("가"));
    expect(st.fontFamily).toBe("Pretendard-Regular");
    expect(st.letterSpacing).toBe(-0.35);
    expect(st.fontWeight).toBeUndefined();
  });

  it.each([
    ["500", "Pretendard-Medium"],
    ["600", "Pretendard-SemiBold"],
    ["700", "Pretendard-Bold"],
    ["bold", "Pretendard-Bold"],
    ["300", "Pretendard-Regular"],
  ])("fontWeight %s → %s (fontWeight는 지움)", (w, fam) => {
    render(<Text style={{ fontWeight: w as never, fontSize: 20 }}>나</Text>);
    const st = flat(screen.getByText("나"));
    expect(st.fontFamily).toBe(fam);
    expect(st.fontWeight).toBeUndefined();
    expect(st.letterSpacing).toBe(-0.5);
  });

  it("letterSpacing을 직접 주면 그 값", () => {
    render(<Text style={{ letterSpacing: 1 }}>다</Text>);
    expect(flat(screen.getByText("다")).letterSpacing).toBe(1);
  });

  it("Pretendard가 아닌 글꼴은 손대지 않음", () => {
    render(<Text style={{ fontFamily: "monospace", fontWeight: "700" }}>라</Text>);
    const st = flat(screen.getByText("라"));
    expect(st.fontFamily).toBe("monospace");
    expect(st.fontWeight).toBe("700");
  });

  it("allowFontScaling 기본 false, 넘기면 그 값", () => {
    render(
      <>
        <Text>기본</Text>
        <Text allowFontScaling>켬</Text>
      </>
    );
    expect(screen.getByText("기본").props.allowFontScaling).toBe(false);
    expect(screen.getByText("켬").props.allowFontScaling).toBe(true);
  });

  it("TextInput도 같은 글꼴·자간 규칙", () => {
    render(<TextInput testID="in" style={{ fontWeight: "600", fontSize: 16 }} />);
    const el = screen.getByTestId("in");
    const st = flat(el);
    expect(st.fontFamily).toBe("Pretendard-SemiBold");
    expect(st.letterSpacing).toBe(-0.4);
    expect(el.props.allowFontScaling).toBe(false);
  });
});
