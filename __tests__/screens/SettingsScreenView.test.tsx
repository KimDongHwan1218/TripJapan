// SettingsScreen.view — 프로필 줄(이름 null이면 숨김, 개수 요약 "여행 N번 · 저장 N"), 내가 남긴 것 개수(null이면 숨김),
// 내 프로필 줄(onMyProfile null이면 없음), 줄마다 콜백. 2026-12-25 오토파일럿(tests-screens-59)
import React from "react";
import { render, screen, fireEvent } from "@testing-library/react-native";
import SettingsScreenView from "@/screens/settings/SettingsScreen.view";

type P = React.ComponentProps<typeof SettingsScreenView>;
const make = (o: Partial<P> = {}): P => ({
  name: "동환",
  avatarUri: null,
  tripCount: 3,
  pastCount: 2,
  savedCount: 7,
  postCount: 4,
  onProfileEdit: jest.fn(),
  onMyProfile: jest.fn(),
  onPastTrips: jest.fn(),
  onSaved: jest.fn(),
  onMyPosts: jest.fn(),
  onNotification: jest.fn(),
  onEmergency: jest.fn(),
  onNotice: jest.fn(),
  onSupport: jest.fn(),
  onPolicy: jest.fn(),
  onLogout: jest.fn(),
  onDelete: jest.fn(),
  ...o,
});

describe("SettingsScreenView", () => {
  it("이름과 개수 요약, 줄별 개수", () => {
    render(<SettingsScreenView {...make()} />);
    expect(screen.getByText("동환")).toBeTruthy();
    expect(screen.getByText("여행 3번 · 저장 7")).toBeTruthy();
    expect(screen.getByText("2")).toBeTruthy();
    expect(screen.getByText("7")).toBeTruthy();
    expect(screen.getByText("4")).toBeTruthy();
  });

  it("이름이 null이면 프로필 줄 없음", () => {
    render(<SettingsScreenView {...make({ name: null })} />);
    expect(screen.queryByLabelText("프로필 편집")).toBeNull();
  });

  it("개수를 아직 못 받았으면 요약 줄·숫자 숨김", () => {
    render(<SettingsScreenView {...make({ tripCount: null, savedCount: null, pastCount: null, postCount: null })} />);
    expect(screen.queryByText(/여행 \d+번/)).toBeNull();
    expect(screen.queryByText(/^\d+$/)).toBeNull();
  });

  it("한쪽 개수만 있으면 그것만", () => {
    render(<SettingsScreenView {...make({ tripCount: null, savedCount: 0 })} />);
    expect(screen.getByText("저장 0")).toBeTruthy();
  });

  it("onMyProfile이 null이면 내 프로필 줄 없음", () => {
    const { rerender } = render(<SettingsScreenView {...make()} />);
    expect(screen.getByText("내 프로필")).toBeTruthy();
    rerender(<SettingsScreenView {...make({ onMyProfile: null })} />);
    expect(screen.queryByText("내 프로필")).toBeNull();
  });

  it("줄을 누르면 각 콜백", () => {
    const p = make();
    render(<SettingsScreenView {...p} />);
    const pairs: [string, jest.Mock][] = [
      ["프로필 편집", p.onProfileEdit as jest.Mock],
      ["지난 여행", p.onPastTrips as jest.Mock],
      ["저장한 곳", p.onSaved as jest.Mock],
      ["내 글", p.onMyPosts as jest.Mock],
      ["내 프로필", p.onMyProfile as jest.Mock],
      ["알림", p.onNotification as jest.Mock],
      ["긴급 연락처", p.onEmergency as jest.Mock],
      ["공지사항", p.onNotice as jest.Mock],
      ["고객센터", p.onSupport as jest.Mock],
      ["약관", p.onPolicy as jest.Mock],
      ["로그아웃", p.onLogout as jest.Mock],
      ["회원 탈퇴", p.onDelete as jest.Mock],
    ];
    for (const [label, fn] of pairs) {
      fireEvent.press(screen.getByLabelText(label));
      expect(fn).toHaveBeenCalledTimes(1);
    }
  });

  it("사진이 있으면 Image, 없으면 사람 아이콘", () => {
    const { rerender } = render(<SettingsScreenView {...make()} />);
    expect(screen.getByText("icon:person")).toBeTruthy();
    rerender(<SettingsScreenView {...make({ avatarUri: "https://x/a.jpg" })} />);
    expect(screen.queryByText("icon:person")).toBeNull();
  });
});
