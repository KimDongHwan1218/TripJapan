// 니루톡 글쓰기 view 단독 — 머리(취소·글쓰기/글 고치기), 게시판 칩 순서·선택, 이벤트·고치는 중 게시판 고정,
// 사진 칸(n / 10, 10장이면 추가 칸 숨김, 대표 배지, 한 장 빼기), 제목·본문 칸, 올리기 버튼 막힘 조건.
// container 테스트(PostCreateScreen.test)는 등록 흐름만 봐서 칸 분기는 여기서. 2026-12-24 오토파일럿 화면 테스트 32차
import React from "react";
import { render, screen, fireEvent } from "@testing-library/react-native";
import PostCreateView from "@/screens/community/PostCreateScreen.view";
import { registerEventBoards } from "@/screens/community/utils/postSelectors";

function setup(over: Partial<React.ComponentProps<typeof PostCreateView>> = {}) {
  const props: React.ComponentProps<typeof PostCreateView> = {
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

const CHIP_LABELS = ["질문", "후기", "맛집", "쇼핑", "애니", "자유"];
const chipNodes = () => screen.getAllByText(new RegExp(`^(${CHIP_LABELS.join("|")})$`));

beforeEach(() => jest.clearAllMocks());

describe("머리", () => {
  it("새 글이면 '글쓰기', 취소 → onCancel", () => {
    const p = setup();
    expect(screen.getByText("글쓰기")).toBeTruthy();
    fireEvent.press(screen.getByLabelText("취소"));
    expect(p.onCancel).toHaveBeenCalledTimes(1);
  });

  it("고치는 중이면 '글 고치기'와 '고친 내용 저장' 버튼", () => {
    setup({ editing: true, boardType: "food" });
    expect(screen.getByText("글 고치기")).toBeTruthy();
    expect(screen.getByText("고친 내용 저장")).toBeTruthy();
    expect(screen.queryByText("올리기")).toBeNull();
  });
});

describe("게시판", () => {
  it("칩 여섯 개가 와이어프레임 ⑫ 순서(질문 후기 맛집 쇼핑 애니 자유)", () => {
    setup();
    expect(screen.getByText("게시판")).toBeTruthy();
    expect(chipNodes().map((n) => n.props.children)).toEqual(CHIP_LABELS);
  });

  it("지금 게시판 칩만 선택 상태", () => {
    setup({ boardType: "review" });
    const selected = screen.getAllByRole("button", { selected: true });
    expect(selected).toHaveLength(1);
    expect(screen.getAllByRole("button").filter((b) => b.props.accessibilityState?.selected)).toHaveLength(1);
  });

  it("칩을 누르면 그 key로 onChangeBoardType(애니 = info)", () => {
    const p = setup();
    fireEvent.press(screen.getByText("애니"));
    expect(p.onChangeBoardType).toHaveBeenCalledWith("info");
    fireEvent.press(screen.getByText("질문"));
    expect(p.onChangeBoardType).toHaveBeenLastCalledWith("question");
  });

  it("고치는 중이면 칩 대신 긴 이름 고정 표시", () => {
    setup({ editing: true, boardType: "food" });
    expect(screen.getByText("맛집 추천")).toBeTruthy();
    expect(screen.queryByText("자유")).toBeNull();
  });

  it("이벤트 게시판(이름 모름)이면 '이벤트'로 고정 표시", () => {
    setup({ boardType: "event_unknown_x" });
    expect(screen.getByText("이벤트")).toBeTruthy();
    expect(screen.queryByText("질문")).toBeNull();
  });

  it("이벤트 이름을 받아 둔 뒤면 그 이름으로 고정 표시", () => {
    registerEventBoards([{ key: "event_xmas", title: "크리스마스 사진전" }]);
    setup({ boardType: "event_xmas" });
    expect(screen.getByText("크리스마스 사진전")).toBeTruthy();
  });

  it("모르는 일반 게시판 key는 칩 중 선택 없음(key 그대로 고정 표시도 아님)", () => {
    setup({ boardType: "legacy" });
    expect(chipNodes()).toHaveLength(6);
    expect(screen.queryAllByRole("button", { selected: true })).toHaveLength(0);
  });
});

describe("사진", () => {
  it("사진이 없으면 추가 칸에 '0 / 10', 누르면 onPickImages", () => {
    const p = setup();
    expect(screen.getByText("0 / 10")).toBeTruthy();
    fireEvent.press(screen.getByLabelText("사진 추가"));
    expect(p.onPickImages).toHaveBeenCalledTimes(1);
  });

  it("고른 장수가 추가 칸에 보이고 첫 장에만 '대표'", () => {
    setup({ images: ["file:///a.jpg", "file:///b.jpg", "file:///c.jpg"] });
    expect(screen.getByText("3 / 10")).toBeTruthy();
    expect(screen.getAllByText("대표")).toHaveLength(1);
  });

  it("사진마다 빼기 버튼, 누르면 그 번호로 onRemoveImage", () => {
    const p = setup({ images: ["file:///a.jpg", "file:///b.jpg"] });
    expect(screen.getByLabelText("사진 1 빼기")).toBeTruthy();
    fireEvent.press(screen.getByLabelText("사진 2 빼기"));
    expect(p.onRemoveImage).toHaveBeenCalledWith(1);
  });

  it("같은 주소 사진 두 장도 따로 그려짐(키 충돌 없음)", () => {
    setup({ images: ["file:///same.jpg", "file:///same.jpg"] });
    expect(screen.getByLabelText("사진 1 빼기")).toBeTruthy();
    expect(screen.getByLabelText("사진 2 빼기")).toBeTruthy();
  });

  it("9장이면 추가 칸이 아직 있음", () => {
    setup({ images: Array.from({ length: 9 }, (_, i) => `file:///${i}.jpg`) });
    expect(screen.getByText("9 / 10")).toBeTruthy();
  });

  it("10장이면 추가 칸이 사라짐", () => {
    setup({ images: Array.from({ length: 10 }, (_, i) => `file:///${i}.jpg`) });
    expect(screen.queryByLabelText("사진 추가")).toBeNull();
    expect(screen.getByLabelText("사진 10 빼기")).toBeTruthy();
  });
});

describe("제목·본문", () => {
  it("자리 표시와 값, 바꾸면 각각 콜백", () => {
    const p = setup({ title: "제목1", body: "본문1" });
    const t = screen.getByPlaceholderText("제목");
    const b = screen.getByPlaceholderText("여행 이야기, 궁금한 것");
    expect(t.props.value).toBe("제목1");
    expect(b.props.value).toBe("본문1");
    fireEvent.changeText(t, "새 제목");
    fireEvent.changeText(b, "새 본문");
    expect(p.onChangeTitle).toHaveBeenCalledWith("새 제목");
    expect(p.onChangeBody).toHaveBeenCalledWith("새 본문");
  });

  it("제목은 60자 제한", () => {
    setup();
    expect(screen.getByPlaceholderText("제목").props.maxLength).toBe(60);
  });
});

describe("올리기 버튼", () => {
  const pressSubmit = () => fireEvent.press(screen.getByText("올리기"));

  it("제목·본문이 있으면 눌리고 onSubmit", () => {
    const p = setup({ title: "도쿄", body: "후기" });
    pressSubmit();
    expect(p.onSubmit).toHaveBeenCalledTimes(1);
  });

  it("제목이 비면 막힘", () => {
    const p = setup({ title: "", body: "후기" });
    pressSubmit();
    expect(p.onSubmit).not.toHaveBeenCalled();
  });

  it("본문이 공백뿐이면 막힘", () => {
    const p = setup({ title: "도쿄", body: "   \n" });
    pressSubmit();
    expect(p.onSubmit).not.toHaveBeenCalled();
  });

  it("올리는 중이면 글자 대신 로딩, 눌러도 안 불림", () => {
    const p = setup({ title: "도쿄", body: "후기", loading: true });
    expect(screen.queryByText("올리기")).toBeNull();
    const btns = screen.getAllByRole("button").filter((b) => b.props.accessibilityState?.disabled);
    expect(btns.length).toBeGreaterThanOrEqual(1);
    btns.forEach((b) => fireEvent.press(b));
    expect(p.onSubmit).not.toHaveBeenCalled();
  });

  it("고치는 중 저장 버튼도 같은 조건으로 onSubmit", () => {
    const p = setup({ editing: true, boardType: "free", title: "a", body: "b" });
    fireEvent.press(screen.getByText("고친 내용 저장"));
    expect(p.onSubmit).toHaveBeenCalledTimes(1);
  });
});
