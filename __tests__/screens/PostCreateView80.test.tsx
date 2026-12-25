// 80차 화면 테스트 — 글쓰기 화면의 순수 UI(PostCreateScreen.view). 컨테이너 테스트는 따로 있지만 view 단독 props 경계는 없었음.
import React from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";
import PostCreateView from "@/screens/community/PostCreateScreen.view";

type Props = React.ComponentProps<typeof PostCreateView>;

function setup(over: Partial<Props> = {}) {
  const props: Props = {
    boardType: "free",
    title: "",
    body: "",
    images: [],
    loading: false,
    onChangeBoardType: jest.fn(),
    onChangeTitle: jest.fn(),
    onChangeBody: jest.fn(),
    onPickImages: jest.fn(),
    onRemoveImage: jest.fn(),
    onSubmit: jest.fn(),
    onCancel: jest.fn(),
    ...over,
  };
  render(<PostCreateView {...props} />);
  return props;
}

const submitBtn = (label = "올리기") => screen.getByRole("button", { name: label });

describe("PostCreateView", () => {
  it("새 글이면 머리 제목이 '글쓰기'이고 버튼은 '올리기'", () => {
    setup();
    expect(screen.getByText("글쓰기")).toBeTruthy();
    expect(screen.getByText("올리기")).toBeTruthy();
    expect(screen.queryByText("글 고치기")).toBeNull();
  });

  it("고치는 중이면 '글 고치기'·'고친 내용 저장'", () => {
    setup({ editing: true, title: "a", body: "b" });
    expect(screen.getByText("글 고치기")).toBeTruthy();
    expect(screen.getByText("고친 내용 저장")).toBeTruthy();
  });

  it("게시판 칩이 와이어프레임 순서(질문 후기 맛집 쇼핑 애니 자유)로 나옴", () => {
    setup();
    const labels = ["질문", "후기", "맛집", "쇼핑", "애니", "자유"];
    const all = screen.getAllByText(/^(질문|후기|맛집|쇼핑|애니|자유)$/).map((n) => n.props.children);
    expect(all).toEqual(labels);
  });

  it("칩을 누르면 그 게시판 key로 onChangeBoardType", () => {
    const p = setup();
    fireEvent.press(screen.getByText("맛집"));
    expect(p.onChangeBoardType).toHaveBeenCalledWith("food");
    fireEvent.press(screen.getByText("애니"));
    expect(p.onChangeBoardType).toHaveBeenLastCalledWith("info");
  });

  it("고른 게시판 칩만 selected 상태", () => {
    setup({ boardType: "review" });
    const selected = screen.getAllByRole("button", { selected: true });
    expect(selected).toHaveLength(1);
    expect(screen.getByRole("button", { selected: true, name: "후기" })).toBeTruthy();
  });

  it("이벤트 게시판 글은 칩 대신 고정된 이름(등록 전엔 '이벤트')", () => {
    setup({ boardType: "event_xmas" });
    expect(screen.queryByText("자유")).toBeNull();
    expect(screen.getByText("이벤트")).toBeTruthy();
  });

  it("고치는 중이면 게시판을 바꿀 수 없고 긴 이름이 보임", () => {
    setup({ editing: true, boardType: "question" });
    expect(screen.queryByText("질문")).toBeNull();
    expect(screen.getByText("질문 Q&A")).toBeTruthy();
  });

  it("제목·본문이 비면 올리기 비활성", () => {
    setup();
    expect(submitBtn()).toBeDisabled();
  });

  it("공백만 있는 제목은 빈 것으로 봄", () => {
    setup({ title: "   ", body: "본문" });
    expect(submitBtn()).toBeDisabled();
  });

  it("본문이 공백뿐이어도 비활성", () => {
    setup({ title: "제목", body: "\n  " });
    expect(submitBtn()).toBeDisabled();
  });

  it("제목·본문이 있으면 눌러서 onSubmit", () => {
    const p = setup({ title: "제목", body: "본문" });
    expect(submitBtn()).toBeEnabled();
    fireEvent.press(submitBtn());
    expect(p.onSubmit).toHaveBeenCalledTimes(1);
  });

  it("보내는 중(loading)이면 내용이 있어도 누를 수 없음", () => {
    const p = setup({ title: "제목", body: "본문", loading: true });
    fireEvent.press(screen.getByRole("button", { disabled: true }));
    expect(p.onSubmit).not.toHaveBeenCalled();
  });

  it("취소를 누르면 onCancel", () => {
    const p = setup();
    fireEvent.press(screen.getByLabelText("취소"));
    expect(p.onCancel).toHaveBeenCalled();
  });

  it("제목·본문 입력이 각 콜백으로 감", () => {
    const p = setup();
    fireEvent.changeText(screen.getByPlaceholderText("제목"), "오사카 질문");
    fireEvent.changeText(screen.getByPlaceholderText("여행 이야기, 궁금한 것"), "내용");
    expect(p.onChangeTitle).toHaveBeenCalledWith("오사카 질문");
    expect(p.onChangeBody).toHaveBeenCalledWith("내용");
  });

  it("제목 칸은 60자 제한", () => {
    setup();
    expect(screen.getByPlaceholderText("제목").props.maxLength).toBe(60);
  });

  it("사진이 없으면 추가 칸에 '0 / 10'", () => {
    const p = setup();
    expect(screen.getByText("0 / 10")).toBeTruthy();
    fireEvent.press(screen.getByLabelText("사진 추가"));
    expect(p.onPickImages).toHaveBeenCalled();
  });

  it("첫 사진에만 '대표' 표시, 장수가 셈에 반영", () => {
    setup({ images: ["a.jpg", "b.jpg", "c.jpg"] });
    expect(screen.getAllByText("대표")).toHaveLength(1);
    expect(screen.getByText("3 / 10")).toBeTruthy();
  });

  it("사진 빼기 버튼은 그 순번으로 onRemoveImage", () => {
    const p = setup({ images: ["a.jpg", "b.jpg"] });
    fireEvent.press(screen.getByLabelText("사진 2 빼기"));
    expect(p.onRemoveImage).toHaveBeenCalledWith(1);
  });

  it("10장을 채우면 추가 칸이 사라짐", () => {
    setup({ images: Array.from({ length: 10 }, (_, i) => `p${i}.jpg`) });
    expect(screen.queryByLabelText("사진 추가")).toBeNull();
    expect(screen.getByLabelText("사진 10 빼기")).toBeTruthy();
  });

  it("같은 주소 사진이 두 장이어도 둘 다 그려짐(key에 순번 포함)", () => {
    setup({ images: ["same.jpg", "same.jpg"] });
    expect(screen.getByLabelText("사진 1 빼기")).toBeTruthy();
    expect(screen.getByLabelText("사진 2 빼기")).toBeTruthy();
  });
});
