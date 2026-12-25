// 프로필 편집 view(ProfileEditScreen.view) — ProfileEditScreen.test(9차)는 container를 통째로 돌려 흐름(저장·업로드·권한)만 봤고
// view를 직접 import한 테스트는 master와 tests-screens-1~32 어디에도 없었음. props만 넣어 그리는 쪽을 봄:
// 머리·뒤로, 사진(실제 주소/기본 사진·경로는 회색 원), 카메라 배지 ↔ 올리는 중(스피너 + 안내), 사진 누르기(올리는 중·저장 중엔 막힘),
// 닉네임 칸·글자 수·20자 제한, 미리보기 줄(공백이면 '닉네임'), 로그인 계정 줄(빈 이메일 숨김), 저장 버튼(canSave·uploading·saving).
// 테스트 33차(2026-12-25 오토파일럿). 공통 목은 __tests__/jest.setup.tsx
import React from "react";
import { ActivityIndicator, Image } from "react-native";
import { render, screen, fireEvent } from "@testing-library/react-native";
import ProfileEditScreenView from "@/screens/settings/ProfileEditScreen.view";

jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useNavigation: () => ({ goBack: jest.fn() }),
}));

const KANA = /[\u3040-\u30ff]/;
const DEFAULT_IMG = "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRbFQcO-4Xn3BmOajGASg21cqBAAQvPz7zYpw";
type Props = React.ComponentProps<typeof ProfileEditScreenView>;
const make = (over: Partial<Props> = {}): Props => ({
  nickname: "도쿄러버",
  email: "me@example.com",
  profileImage: "",
  uploading: false,
  saving: false,
  canSave: true,
  onChangeNickname: jest.fn(),
  onPickImage: jest.fn(),
  onSave: jest.fn(),
  onBack: jest.fn(),
  ...over,
});
const renderView = (over: Partial<Props> = {}) => {
  const p = make(over);
  const utils = render(<ProfileEditScreenView {...p} />);
  return { p, ...utils };
};
const imageUris = (getAll: (t: unknown) => { props: { source?: { uri?: string } } }[]) => {
  try {
    return getAll(Image).map((i) => i.props.source?.uri);
  } catch {
    return [];
  }
};

test("머리 '프로필'·뒤로 → onBack, 화면 글자에 가나 없음", () => {
  const { p } = renderView();
  expect(screen.getByText("프로필")).toBeTruthy();
  fireEvent.press(screen.getByLabelText("뒤로"));
  expect(p.onBack).toHaveBeenCalledTimes(1);
  expect(screen.queryAllByText(KANA)).toHaveLength(0);
});

describe("사진", () => {
  test("사진이 없으면 회색 원(사람 아이콘 — 큰 사진 + 미리보기 둘) + 카메라 배지", () => {
    const { UNSAFE_getAllByType } = renderView();
    expect(screen.getAllByText("icon:person")).toHaveLength(2);
    expect(screen.getByText("icon:camera")).toBeTruthy();
    expect(imageUris(UNSAFE_getAllByType as never)).toEqual([]);
  });

  test("실제 주소면 큰 사진과 미리보기 둘 다 그 사진", () => {
    const { UNSAFE_getAllByType } = renderView({ profileImage: "https://cdn.test/me.jpg" });
    expect(screen.queryByText("icon:person")).toBeNull();
    expect(imageUris(UNSAFE_getAllByType as never)).toEqual(["https://cdn.test/me.jpg", "https://cdn.test/me.jpg"]);
  });

  test("서버 기본 사진·서명 전 경로는 실제 사진으로 보지 않음(회색 원)", () => {
    const { rerender, UNSAFE_getAllByType } = render(<ProfileEditScreenView {...make({ profileImage: DEFAULT_IMG })} />);
    expect(imageUris(UNSAFE_getAllByType as never)).toEqual([]);
    rerender(<ProfileEditScreenView {...make({ profileImage: "u3/profile/me.jpg" })} />);
    expect(imageUris(UNSAFE_getAllByType as never)).toEqual([]);
    expect(screen.getAllByText("icon:person")).toHaveLength(2);
  });

  test("사진을 누르면 onPickImage", () => {
    const { p } = renderView();
    fireEvent.press(screen.getByLabelText("프로필 사진 바꾸기"));
    expect(p.onPickImage).toHaveBeenCalledTimes(1);
  });

  test("올리는 중: 카메라 대신 스피너 + '사진을 올리는 중이에요', 사진 누르기 막힘", () => {
    const { p, UNSAFE_getAllByType } = renderView({ uploading: true });
    expect(screen.getByText("사진을 올리는 중이에요")).toBeTruthy();
    expect(screen.queryByText("icon:camera")).toBeNull();
    expect(UNSAFE_getAllByType(ActivityIndicator).length).toBeGreaterThanOrEqual(1);
    fireEvent.press(screen.getByLabelText("프로필 사진 바꾸기"));
    expect(p.onPickImage).not.toHaveBeenCalled();
  });

  test("저장 중에도 사진 누르기 막힘(안내 문구는 없음)", () => {
    const { p } = renderView({ saving: true });
    fireEvent.press(screen.getByLabelText("프로필 사진 바꾸기"));
    expect(p.onPickImage).not.toHaveBeenCalled();
    expect(screen.queryByText("사진을 올리는 중이에요")).toBeNull();
  });
});

describe("닉네임·미리보기", () => {
  test("칸에 현재 닉네임·글자 수 n/20, 자리 표시 문구, 최대 20자", () => {
    renderView();
    const input = screen.getByDisplayValue("도쿄러버");
    expect(input.props.maxLength).toBe(20);
    expect(input.props.placeholder).toBe("다른 여행자에게 보일 이름");
    expect(screen.getByText("4/20")).toBeTruthy();
  });

  test("글자를 바꾸면 onChangeNickname(입력값 그대로)", () => {
    const { p } = renderView();
    fireEvent.changeText(screen.getByDisplayValue("도쿄러버"), " 오사카 ");
    expect(p.onChangeNickname).toHaveBeenCalledWith(" 오사카 ");
  });

  test("빈 닉네임이면 0/20 + 미리보기는 '닉네임 · 방금 · 댓글 0'", () => {
    renderView({ nickname: "" });
    expect(screen.getByText("0/20")).toBeTruthy();
    expect(screen.getByText("닉네임 · 방금 · 댓글 0")).toBeTruthy();
  });

  test("미리보기는 앞뒤 공백을 뺀 이름, 글자 수는 공백까지 셈", () => {
    renderView({ nickname: "  삿포로  " });
    expect(screen.getByText("삿포로 · 방금 · 댓글 0")).toBeTruthy();
    expect(screen.getByText("7/20")).toBeTruthy();
    expect(screen.getByText("니루톡에 이렇게 보여요")).toBeTruthy();
  });

  test("20자를 넘는 값이 들어오면(예: 서버 닉네임이 김) 글자 수가 '25/20'으로 그대로 보임", () => {
    renderView({ nickname: "가".repeat(25) });
    expect(screen.getByText("25/20")).toBeTruthy();
  });
});

describe("로그인 계정·저장", () => {
  test("이메일이 있으면 '로그인 계정' 줄(읽기 전용 글자), 빈 문자열이면 줄 숨김", () => {
    const { rerender } = render(<ProfileEditScreenView {...make()} />);
    expect(screen.getByText("로그인 계정")).toBeTruthy();
    expect(screen.queryByDisplayValue("me@example.com")).toBeNull();
    expect(screen.getByText("me@example.com")).toBeTruthy();
    rerender(<ProfileEditScreenView {...make({ email: "" })} />);
    expect(screen.queryByText("로그인 계정")).toBeNull();
  });

  test("canSave면 저장 → onSave", () => {
    const { p } = renderView();
    fireEvent.press(screen.getByText("저장"));
    expect(p.onSave).toHaveBeenCalledTimes(1);
  });

  test("canSave=false면 저장이 안 눌림", () => {
    const { p } = renderView({ canSave: false });
    fireEvent.press(screen.getByText("저장"));
    expect(p.onSave).not.toHaveBeenCalled();
  });

  test("사진을 올리는 중이면 canSave여도 저장이 안 눌림", () => {
    const { p } = renderView({ uploading: true });
    fireEvent.press(screen.getByText("저장"));
    expect(p.onSave).not.toHaveBeenCalled();
  });

  test("저장 중이면 버튼 글자 대신 스피너('저장' 글자 없음)", () => {
    renderView({ saving: true });
    expect(screen.queryByText("저장")).toBeNull();
  });
});
