// HotpepperCredit(핫페퍼 약관 출처 문구·링크)·GoogleMapsIcon(크기). 2026-12-25 오토파일럿(tests-screens-78)
import React from "react";
import { Linking } from "react-native";
import { render, fireEvent, screen } from "@testing-library/react-native";
import { HotpepperCredit } from "@/components/HotpepperCredit";
import GoogleMapsIcon from "@/components/GoogleMapsIcon";
import { HOTPEPPER_CREDIT, HOTPEPPER_POWERED, HOTPEPPER_SITE } from "@/hooks/useHotpepperPhotos";

afterEach(() => jest.restoreAllMocks());

it("핫페퍼 출처 — 약관이 정한 두 문구를 그대로 보인다", () => {
  render(<HotpepperCredit />);
  expect(screen.getByText(HOTPEPPER_CREDIT)).toBeTruthy();
  expect(screen.getByText(HOTPEPPER_POWERED)).toBeTruthy();
});

it("핫페퍼 출처 — 링크 역할, 라벨은 Powered 문구", () => {
  render(<HotpepperCredit />);
  const link = screen.getByRole("link");
  expect(link.props.accessibilityLabel).toBe(HOTPEPPER_POWERED);
});

it("핫페퍼 출처 — 누르면 webservice.recruit.co.jp를 연다", () => {
  const open = jest.spyOn(Linking, "openURL").mockResolvedValue(true as never);
  render(<HotpepperCredit />);
  fireEvent.press(screen.getByRole("link"));
  expect(open).toHaveBeenCalledWith(HOTPEPPER_SITE);
  expect(HOTPEPPER_SITE).toBe("https://webservice.recruit.co.jp/");
});

it("핫페퍼 약관 문구 원문이 바뀌지 않았다", () => {
  expect(HOTPEPPER_CREDIT).toBe("画像提供：ホットペッパー グルメ");
  expect(HOTPEPPER_POWERED).toBe("Powered by ホットペッパーグルメ Webサービス");
});

const svgProps = (tree: ReturnType<typeof render>) => {
  const json = tree.toJSON() as { props: Record<string, unknown> } | null;
  return json?.props ?? {};
};

it("구글 지도 아이콘 — 기본 크기 20", () => {
  const tree = render(<GoogleMapsIcon />);
  const p = svgProps(tree);
  expect(tree.toJSON()).toBeTruthy();
  expect(JSON.stringify(p)).toContain("20");
});

it("구글 지도 아이콘 — size를 주면 그 크기로(0도 깨지지 않음)", () => {
  const big = render(<GoogleMapsIcon size={48} />);
  expect(JSON.stringify(big.toJSON())).toContain("48");
  expect(() => render(<GoogleMapsIcon size={0} />)).not.toThrow();
});
