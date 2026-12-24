// 내 정보(설정 탭) view 단독 — 프로필 줄(이름 null이면 숨김, 사진/기본 아이콘, 여행·저장 상태 줄 조합),
// 내가 남긴 것 개수(null이면 숨김·0은 보임), 내 프로필 줄(로그인 때만), 설정·고객센터·약관·로그아웃·탈퇴 콜백.
// container 테스트(SettingsScreen.test)는 fetch·확인창 흐름이라 칸 분기는 여기서. 2026-12-24 오토파일럿 화면 테스트 32차
import React from "react";
import { render, screen, fireEvent, within } from "@testing-library/react-native";
import SettingsScreenView from "@/screens/settings/SettingsScreen.view";

type P = React.ComponentProps<typeof SettingsScreenView>;

function setup(over: Partial<P> = {}) {
  const props: P = {
    name: "동환",
    avatarUri: null,
    tripCount: null,
    pastCount: null,
    savedCount: null,
    postCount: null,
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
    ...over,
  };
  const r = render(<SettingsScreenView {...props} />);
  return { props, ...r };
}

beforeEach(() => jest.clearAllMocks());

describe("프로필 줄", () => {
  it("이름이 있으면 이름, 누르면 onProfileEdit", () => {
    const { props } = setup();
    expect(screen.getByText("동환")).toBeTruthy();
    fireEvent.press(screen.getByLabelText("프로필 편집"));
    expect(props.onProfileEdit).toHaveBeenCalledTimes(1);
  });

  it("이름이 null(로그인 정보 없음)이면 프로필 줄째 숨김", () => {
    setup({ name: null });
    expect(screen.queryByLabelText("프로필 편집")).toBeNull();
  });

  it("사진이 없으면 기본 사람 아이콘", () => {
    setup({ avatarUri: null });
    const row = screen.getByLabelText("프로필 편집");
    expect(within(row).getByText("icon:person")).toBeTruthy();
  });

  it("사진이 있으면 그 주소로 Image, 기본 아이콘 없음", () => {
    const { UNSAFE_getAllByType } = setup({ avatarUri: "https://img.test/a.jpg" });
    const { Image } = jest.requireActual("react-native");
    // 로고(Top)도 Image라 주소로 고름
    const srcs = UNSAFE_getAllByType(Image).map((n) => n.props.source);
    expect(srcs).toContainEqual({ uri: "https://img.test/a.jpg" });
    expect(within(screen.getByLabelText("프로필 편집")).queryByText("icon:person")).toBeNull();
  });

  it("여행·저장 개수를 아직 못 받았으면 상태 줄 없음", () => {
    setup();
    expect(screen.queryByText(/여행 \d+번/)).toBeNull();
    expect(screen.queryByText(/저장 \d+/)).toBeNull();
  });

  it("둘 다 받았으면 '여행 n번 · 저장 m'", () => {
    setup({ tripCount: 3, savedCount: 7 });
    expect(screen.getByText("여행 3번 · 저장 7")).toBeTruthy();
  });

  it("여행만 받았으면 '여행 n번'만(가운데 점 없음)", () => {
    setup({ tripCount: 2 });
    expect(screen.getByText("여행 2번")).toBeTruthy();
  });

  it("0번·0개도 숨기지 않음", () => {
    setup({ tripCount: 0, savedCount: 0 });
    expect(screen.getByText("여행 0번 · 저장 0")).toBeTruthy();
  });
});

describe("내가 남긴 것", () => {
  it("세 줄 라벨과 콜백", () => {
    const { props } = setup();
    fireEvent.press(screen.getByLabelText("지난 여행"));
    fireEvent.press(screen.getByLabelText("저장한 곳"));
    fireEvent.press(screen.getByLabelText("내 글"));
    expect(props.onPastTrips).toHaveBeenCalledTimes(1);
    expect(props.onSaved).toHaveBeenCalledTimes(1);
    expect(props.onMyPosts).toHaveBeenCalledTimes(1);
  });

  it("개수가 null이면 숫자 없이 화살표만", () => {
    setup({ name: null });
    const row = screen.getByLabelText("내 글");
    expect(within(row).queryByText(/^\d+$/)).toBeNull();
    expect(within(row).getByText("icon:chevron-forward")).toBeTruthy();
  });

  it("개수가 오면 줄마다 그 숫자(0 포함)", () => {
    setup({ name: null, pastCount: 4, savedCount: 0, postCount: 12 });
    expect(within(screen.getByLabelText("지난 여행")).getByText("4")).toBeTruthy();
    expect(within(screen.getByLabelText("저장한 곳")).getByText("0")).toBeTruthy();
    expect(within(screen.getByLabelText("내 글")).getByText("12")).toBeTruthy();
  });

  it("onMyProfile이 있으면 '내 프로필' 줄, 누르면 호출", () => {
    const { props } = setup();
    fireEvent.press(screen.getByLabelText("내 프로필"));
    expect(props.onMyProfile).toHaveBeenCalledTimes(1);
  });

  it("onMyProfile이 null(비로그인)이면 '내 프로필' 줄 없음", () => {
    setup({ onMyProfile: null });
    expect(screen.queryByLabelText("내 프로필")).toBeNull();
  });
});

describe("설정·계정", () => {
  it("설정 머리글과 알림·긴급 연락처·공지사항 콜백", () => {
    const { props } = setup();
    expect(screen.getByText("설정")).toBeTruthy();
    fireEvent.press(screen.getByLabelText("알림"));
    fireEvent.press(screen.getByLabelText("긴급 연락처"));
    fireEvent.press(screen.getByLabelText("공지사항"));
    expect(props.onNotification).toHaveBeenCalledTimes(1);
    expect(props.onEmergency).toHaveBeenCalledTimes(1);
    expect(props.onNotice).toHaveBeenCalledTimes(1);
  });

  it("고객센터·약관 한 줄 두 버튼이 각각 다른 콜백", () => {
    const { props } = setup();
    fireEvent.press(screen.getByText("고객센터"));
    expect(props.onSupport).toHaveBeenCalledTimes(1);
    expect(props.onPolicy).not.toHaveBeenCalled();
    fireEvent.press(screen.getByLabelText("약관"));
    expect(props.onPolicy).toHaveBeenCalledTimes(1);
  });

  it("로그아웃·회원 탈퇴는 확인창 없이 콜백만(확인은 container 몫)", () => {
    const { props } = setup();
    fireEvent.press(screen.getByText("로그아웃"));
    fireEvent.press(screen.getByText("회원 탈퇴"));
    expect(props.onLogout).toHaveBeenCalledTimes(1);
    expect(props.onDelete).toHaveBeenCalledTimes(1);
  });

  it("비로그인(이름 null)이어도 로그아웃·탈퇴 줄은 그대로 보임", () => {
    setup({ name: null, onMyProfile: null });
    expect(screen.getByLabelText("로그아웃")).toBeTruthy();
    expect(screen.getByLabelText("회원 탈퇴")).toBeTruthy();
  });
});
