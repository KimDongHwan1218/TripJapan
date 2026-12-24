// 접근 권한 안내(처음 설치 때 한 번) — 정보통신망법 22조의2 안내가 빠지지 않는지.
// 필수 권한 '없어요', 선택 권한 5개(위치·알림·사진·마이크·카메라)와 쓰임, 다시 묻는다는 안내, 확인 누르면 onConfirm 한 번.
// 2026-12-24 오토파일럿(tests-screens-13). 공통 목은 __tests__/jest.setup.tsx
import React from "react";
import { render, screen, fireEvent } from "@testing-library/react-native";
import PermissionNoticeScreen from "@/screens/auth/PermissionNoticeScreen";
import PermissionNoticeView from "@/screens/auth/PermissionNoticeScreen.view";

it("필수 권한은 없고, 앱이 실제로 묻는 선택 권한 5개를 쓰임과 함께 보여 준다", () => {
  render(<PermissionNoticeScreen onConfirm={jest.fn()} />);
  expect(screen.getByText("필수 접근 권한")).toBeTruthy();
  expect(screen.getByText("없어요")).toBeTruthy();
  expect(screen.getByText("선택 접근 권한")).toBeTruthy();
  for (const name of ["위치", "알림", "사진", "마이크", "카메라"]) expect(screen.getByText(name)).toBeTruthy();
  expect(screen.getByText("음성 번역")).toBeTruthy();
  expect(screen.getByText("메뉴판·간판을 찍어 번역")).toBeTruthy();
  expect(screen.getByText(/처음 쓸 때 다시 물어봐요/)).toBeTruthy();
});

it("화면에 일본어(가나)가 없다", () => {
  render(<PermissionNoticeScreen onConfirm={jest.fn()} />);
  const all = JSON.stringify(screen.toJSON());
  expect(all).not.toMatch(/[\u3040-\u30ff]/);
});

it("확인을 누르면 onConfirm이 한 번 불린다", () => {
  const onConfirm = jest.fn();
  render(<PermissionNoticeScreen onConfirm={onConfirm} />);
  fireEvent.press(screen.getByText("확인"));
  expect(onConfirm).toHaveBeenCalledTimes(1);
});

it("view는 받은 목록만 그린다(빈 목록이어도 안내·확인 버튼은 남음)", () => {
  render(<PermissionNoticeView items={[]} onConfirm={jest.fn()} />);
  expect(screen.queryByText("위치")).toBeNull();
  expect(screen.getByText("확인")).toBeTruthy();
  expect(screen.getByText("선택 접근 권한")).toBeTruthy();
});
