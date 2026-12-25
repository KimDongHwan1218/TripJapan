// 작은 그림 컴포넌트·표 — Skeleton(크기·모서리·기본값), Brand(SplashMark 자식·Tagline 글),
// GoogleMapsIcon(크기), categoryArt(없는 종류는 관광 그림), PLACE_CATEGORY_LABEL. 2026-12-25 오토파일럿(tests-screens-59)
import React from "react";
import { StyleSheet, Text as RNText } from "react-native";
import { render, screen } from "@testing-library/react-native";
import Skeleton from "@/components/ui/Skeleton";
import { SplashMark, Tagline } from "@/components/Brand";
import GoogleMapsIcon from "@/components/GoogleMapsIcon";
import { CATEGORY_ART, categoryArt } from "@/constants/categoryArt";
import { PLACE_CATEGORY_LABEL } from "@/constants/placeCategories";
import { brand } from "@/styles/foundation";
import { radius } from "@/styles";

describe("Skeleton", () => {
  it("기본값: 폭 100%, 높이 16, 모서리 sm", () => {
    const { toJSON } = render(<Skeleton />);
    const st = StyleSheet.flatten((toJSON() as unknown as { props: { style: never } }).props.style) as Record<string, unknown>;
    expect(st.width).toBe("100%");
    expect(st.height).toBe(16);
    expect(st.borderRadius).toBe(radius.sm);
  });

  it("넘긴 크기·모서리·style이 반영", () => {
    const { toJSON } = render(<Skeleton width={40} height={8} radius={4} style={{ marginTop: 3 }} />);
    const st = StyleSheet.flatten((toJSON() as unknown as { props: { style: never } }).props.style) as Record<string, unknown>;
    expect(st).toMatchObject({ width: 40, height: 8, borderRadius: 4, marginTop: 3 });
  });

  it("언마운트해도 오류 없음(애니메이션 멈춤)", () => {
    const { unmount } = render(<Skeleton />);
    expect(() => unmount()).not.toThrow();
  });
});

describe("Brand", () => {
  it("Tagline은 brand.tagline 글", () => {
    render(<Tagline />);
    expect(screen.getByText(brand.tagline)).toBeTruthy();
  });

  it("SplashMark는 자식을 로고 아래에 그림", () => {
    render(
      <SplashMark>
        <RNText>소개</RNText>
      </SplashMark>
    );
    expect(screen.getByText("소개")).toBeTruthy();
  });
});

describe("GoogleMapsIcon", () => {
  it("기본·size 32 모두 그려짐", () => {
    const a = render(<GoogleMapsIcon />).toJSON() as unknown as { props: Record<string, unknown> };
    expect(a.props.width ?? (a.props.style as never)).toBeTruthy();
    expect(() => render(<GoogleMapsIcon size={32} />)).not.toThrow();
  });
});

describe("categoryArt·PLACE_CATEGORY_LABEL", () => {
  it("아는 종류는 그 그림", () => {
    expect(categoryArt("cafe")).toBe(CATEGORY_ART.cafe);
    expect(categoryArt("conbini")).toBe(CATEGORY_ART.conbini);
  });

  it("코인락커·충전은 편의시설 그림", () => {
    expect(categoryArt("locker")).toBe(CATEGORY_ART.facility);
    expect(categoryArt("charging")).toBe(CATEGORY_ART.facility);
  });

  it("모르는 종류·null·undefined는 관광 그림", () => {
    expect(categoryArt("zzz")).toBe(CATEGORY_ART.attraction);
    expect(categoryArt(null)).toBe(CATEGORY_ART.attraction);
    expect(categoryArt()).toBe(CATEGORY_ART.attraction);
  });

  it("장소 종류 이름은 '관광'(관광지 아님)", () => {
    expect(PLACE_CATEGORY_LABEL).toEqual({ attraction: "관광", restaurant: "맛집", cafe: "카페", shopping: "쇼핑" });
  });
});
