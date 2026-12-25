// 권한 안내 container(PermissionNoticeScreen.container) — view 목으로: 앱이 실제로 묻는 권한 5개(위치·알림·사진·마이크·카메라)를
// 이 순서로 넘기고, 확인 콜백을 그대로 넘김. 2026-12-25 오토파일럿(tests-screens-46)
import React from "react";
import { render } from "@testing-library/react-native";
import PermissionNoticeContainer from "@/screens/auth/PermissionNoticeScreen.container";

let mockProps: any = null;
jest.mock("@/screens/auth/PermissionNoticeScreen.view", () => ({
  __esModule: true,
  default: (p: any) => {
    mockProps = p;
    return null;
  },
}));

test("권한 5개를 위치·알림·사진·마이크·카메라 순서로", () => {
  render(<PermissionNoticeContainer onConfirm={() => {}} />);
  expect(mockProps.items.map((i: any) => i.name)).toEqual(["위치", "알림", "사진", "마이크", "카메라"]);
  expect(mockProps.items.map((i: any) => i.icon)).toEqual(["location", "notifications", "image", "mic", "camera"]);
});

test("모든 항목에 쓰임새 문구가 있고 일본어가 없음", () => {
  render(<PermissionNoticeContainer onConfirm={() => {}} />);
  for (const it of mockProps.items) {
    expect(it.use.length).toBeGreaterThan(0);
    expect(/[\u3040-\u30ff]/.test(it.use)).toBe(false);
  }
});

test("확인 콜백을 그대로 넘김", () => {
  const onConfirm = jest.fn();
  render(<PermissionNoticeContainer onConfirm={onConfirm} />);
  expect(mockProps.onConfirm).toBe(onConfirm);
});
