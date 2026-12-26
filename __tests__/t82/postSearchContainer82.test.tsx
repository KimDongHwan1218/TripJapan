// 니루톡 글 검색 container(PostSearchScreen.container) — view는 목으로 props만, listPosts는 목(약속을 손으로 풂).
// 두 글자 규칙(앞뒤 공백 무시)·300ms 디바운스(가짜 타이머)·요청 인자(q는 다듬은 값, limit 30),
// 늦게 온 옛 응답 버리기(seq), 옛 서버 거르기(대소문자 무시·null 제목), 실패 문구, 다시 포커스 때 다시 받기와
// 그 실패에서 보던 결과 지키기, 이동. 2026-12-26 오토파일럿(tests-screens-82)
import React from "react";
import { render, act } from "@testing-library/react-native";
import PostSearchScreenContainer from "@/screens/community/PostSearchScreen.container";

const mockNav = { goBack: jest.fn(), navigate: jest.fn() };
let mockFocus: (() => void) | null = null;
jest.mock("@react-navigation/native", () => {
  const R = jest.requireActual("react");
  return {
    ...jest.requireActual("@react-navigation/native"),
    useNavigation: () => mockNav,
    // 첫 포커스는 렌더 뒤 한 번, 이후 포커스는 테스트가 mockFocus()로 흉내
    useFocusEffect: (cb: () => void) => {
      mockFocus = cb;
      R.useEffect(() => cb(), [cb]);
    },
  };
});

type Deferred = { q: string; limit: number; resolve: (v: any) => void; reject: (e: any) => void };
const calls: Deferred[] = [];
jest.mock("@/services/community", () => ({
  listPosts: (params: { q: string; limit: number }) =>
    new Promise((resolve, reject) => {
      calls.push({ q: params.q, limit: params.limit, resolve, reject });
    }),
}));

let props: any;
jest.mock("@/screens/community/PostSearchScreen.view", () => ({
  __esModule: true,
  default: (p: any) => {
    props = p;
    return null;
  },
}));

const post = (id: number, title: string | null, content: string | null = "") => ({ id, title, content });

beforeEach(() => {
  jest.useFakeTimers();
  props = undefined;
  mockFocus = null;
  calls.length = 0;
  mockNav.goBack.mockClear();
  mockNav.navigate.mockClear();
});
afterEach(() => {
  jest.useRealTimers();
});

const type = (v: string) => act(() => props.onChangeQuery(v));
const wait = (ms: number) => act(() => jest.advanceTimersByTime(ms));
async function settle(i: number, how: "ok" | "fail", value?: any) {
  await act(async () => {
    if (how === "ok") calls[i].resolve(value);
    else calls[i].reject(new Error("HTTP 500"));
  });
}
const titles = () => props.posts.map((p: any) => p.title);

describe("처음·두 글자 규칙", () => {
  test("처음엔 빈 검색어, tooShort, 로딩·실패 아님, 요청 없음", () => {
    render(<PostSearchScreenContainer />);
    expect(props.query).toBe("");
    expect(props.tooShort).toBe(true);
    expect(props.loading).toBe(false);
    expect(props.failed).toBe(false);
    expect(props.posts).toEqual([]);
    wait(1000);
    expect(calls).toHaveLength(0);
  });

  test("한 글자는 요청하지 않음(로딩도 아님)", () => {
    render(<PostSearchScreenContainer />);
    type("라");
    expect(props.loading).toBe(false);
    wait(500);
    expect(calls).toHaveLength(0);
    expect(props.tooShort).toBe(true);
  });

  test("공백 둘러싼 한 글자도 짧음으로 봄", () => {
    render(<PostSearchScreenContainer />);
    type("  라   ");
    expect(props.tooShort).toBe(true);
    wait(500);
    expect(calls).toHaveLength(0);
  });
});

describe("디바운스·요청", () => {
  test("두 글자가 되면 바로 loading, 300ms 전에는 요청 없음", () => {
    render(<PostSearchScreenContainer />);
    type("라멘");
    expect(props.loading).toBe(true);
    wait(299);
    expect(calls).toHaveLength(0);
    wait(1);
    expect(calls).toHaveLength(1);
  });

  test("요청 인자: q는 앞뒤 공백을 뺀 값, limit 30", () => {
    render(<PostSearchScreenContainer />);
    type("  오사카 라멘  ");
    wait(300);
    expect(calls[0]).toMatchObject({ q: "오사카 라멘", limit: 30 });
  });

  test("빨리 연달아 치면 마지막 검색어로 한 번만 요청", () => {
    render(<PostSearchScreenContainer />);
    type("라멘");
    wait(100);
    type("라멘집");
    wait(100);
    type("라멘집 추천");
    wait(300);
    expect(calls).toHaveLength(1);
    expect(calls[0].q).toBe("라멘집 추천");
  });

  test("성공하면 결과·loading false·failed false", async () => {
    render(<PostSearchScreenContainer />);
    type("라멘");
    wait(300);
    await settle(0, "ok", [post(1, "라멘 맛집")]);
    expect(titles()).toEqual(["라멘 맛집"]);
    expect(props.loading).toBe(false);
    expect(props.failed).toBe(false);
  });

  test("null(배열 아닌 응답)이면 0건, 실패 아님", async () => {
    render(<PostSearchScreenContainer />);
    type("라멘");
    wait(300);
    await settle(0, "ok", null);
    expect(props.posts).toEqual([]);
    expect(props.failed).toBe(false);
    expect(props.loading).toBe(false);
  });

  test("다시 두 글자 미만으로 지우면 결과를 비우고 tooShort", async () => {
    render(<PostSearchScreenContainer />);
    type("라멘");
    wait(300);
    await settle(0, "ok", [post(1, "라멘")]);
    type("라");
    expect(props.posts).toEqual([]);
    expect(props.tooShort).toBe(true);
    expect(props.loading).toBe(false);
  });
});

describe("옛 서버 거르기", () => {
  test("대소문자 무시로 제목·본문에서 찾음", async () => {
    render(<PostSearchScreenContainer />);
    type("jr pass");
    wait(300);
    await settle(0, "ok", [post(1, "JR PASS 후기"), post(2, "교통", "Jr Pass 살까요"), post(3, "스이카")]);
    expect(titles()).toEqual(["JR PASS 후기", "교통"]);
  });

  test("제목·본문이 null이어도 깨지지 않고 걸러짐", async () => {
    render(<PostSearchScreenContainer />);
    type("라멘");
    wait(300);
    await settle(0, "ok", [post(1, null, null), post(2, null, "라멘 좋아요"), post(3, "라멘", null)]);
    expect(props.posts.map((p: any) => p.id)).toEqual([2, 3]);
  });

  test("제목 끝+본문 처음에 걸친 검색어는 사이 공백 때문에 안 걸림", async () => {
    render(<PostSearchScreenContainer />);
    type("라멘");
    wait(300);
    await settle(0, "ok", [post(1, "라", "멘")]);
    expect(props.posts).toEqual([]);
  });
});

describe("실패·늦은 응답", () => {
  test("첫 검색 실패면 failed + 빈 목록 + loading false", async () => {
    render(<PostSearchScreenContainer />);
    type("라멘");
    wait(300);
    await settle(0, "fail");
    expect(props.failed).toBe(true);
    expect(props.posts).toEqual([]);
    expect(props.loading).toBe(false);
  });

  test("다른 검색어로 바꾸다 실패하면 앞 검색어 결과를 비움(옛 결과가 새 결과처럼 남지 않음)", async () => {
    render(<PostSearchScreenContainer />);
    type("라멘");
    wait(300);
    await settle(0, "ok", [post(1, "라멘")]);
    type("스시");
    wait(300);
    await settle(1, "fail");
    expect(props.posts).toEqual([]);
    expect(props.failed).toBe(true);
  });

  test("새 검색어를 치는 순간 앞 실패 문구를 지우고 loading", async () => {
    render(<PostSearchScreenContainer />);
    type("라멘");
    wait(300);
    await settle(0, "fail");
    type("스시");
    expect(props.failed).toBe(false);
    expect(props.loading).toBe(true);
  });

  test("실패 뒤 두 글자 미만으로 지우면 실패 문구도 지움", async () => {
    render(<PostSearchScreenContainer />);
    type("라멘");
    wait(300);
    await settle(0, "fail");
    type("");
    expect(props.failed).toBe(false);
  });

  test("늦게 온 옛 성공 응답은 새 결과를 덮지 않음", async () => {
    render(<PostSearchScreenContainer />);
    type("라멘");
    wait(300);
    type("스시");
    wait(300);
    await settle(1, "ok", [post(2, "스시")]);
    await settle(0, "ok", [post(1, "라멘")]);
    expect(titles()).toEqual(["스시"]);
    expect(props.loading).toBe(false);
  });

  test("늦게 온 옛 실패는 새 결과·loading을 건드리지 않음", async () => {
    render(<PostSearchScreenContainer />);
    type("라멘");
    wait(300);
    type("스시");
    wait(300);
    await settle(0, "fail");
    expect(props.failed).toBe(false);
    expect(props.loading).toBe(true); // 새 요청이 아직 받는 중
    await settle(1, "ok", [post(2, "스시")]);
    expect(titles()).toEqual(["스시"]);
  });

  test("요청 중 두 글자 미만으로 지우면 늦게 온 응답을 버림", async () => {
    render(<PostSearchScreenContainer />);
    type("라멘");
    wait(300);
    type("라");
    await settle(0, "ok", [post(1, "라멘")]);
    expect(props.posts).toEqual([]);
    expect(props.loading).toBe(false);
  });
});

describe("다시 포커스(글 상세에서 돌아옴)", () => {

  test("두 번째 포커스부터 같은 검색어로 다시 받음, 받는 동안 보던 결과는 그대로", async () => {
    render(<PostSearchScreenContainer />);
    type("라멘");
    wait(300);
    await settle(0, "ok", [post(1, "라멘 옛제목")]);
    act(() => mockFocus!());
    expect(titles()).toEqual(["라멘 옛제목"]);
    expect(props.loading).toBe(true);
    wait(300);
    expect(calls).toHaveLength(2);
    expect(calls[1].q).toBe("라멘");
    await settle(1, "ok", [post(1, "라멘 새제목")]);
    expect(titles()).toEqual(["라멘 새제목"]);
  });

  test("다시 받기에서 지운 글이 빠지면 목록에서도 빠짐", async () => {
    render(<PostSearchScreenContainer />);
    type("라멘");
    wait(300);
    await settle(0, "ok", [post(1, "라멘1"), post(2, "라멘2")]);
    act(() => mockFocus!());
    wait(300);
    await settle(1, "ok", [post(2, "라멘2")]);
    expect(titles()).toEqual(["라멘2"]);
  });

  test("같은 검색어 다시 받기가 실패하면 보던 결과를 지키고 실패 문구 없음", async () => {
    render(<PostSearchScreenContainer />);
    type("라멘");
    wait(300);
    await settle(0, "ok", [post(1, "라멘")]);
    act(() => mockFocus!());
    wait(300);
    await settle(1, "fail");
    expect(titles()).toEqual(["라멘"]);
    expect(props.failed).toBe(false);
    expect(props.loading).toBe(false);
  });

  test("앞뒤 공백만 다른 같은 검색어도 '같은 검색어'로 봐서 결과를 지킴", async () => {
    render(<PostSearchScreenContainer />);
    type("라멘");
    wait(300);
    await settle(0, "ok", [post(1, "라멘")]);
    type("라멘 ");
    wait(300);
    // #730(post-search-trim) 이후: 다듬은 검색어가 같으면 다시 요청하지 않음
    expect(calls).toHaveLength(1);
    expect(titles()).toEqual(["라멘"]);
    expect(props.failed).toBe(false);
  });

  test("검색어가 짧을 때 포커스되면 요청하지 않음", () => {
    render(<PostSearchScreenContainer />);
    type("라");
    act(() => mockFocus!());
    wait(500);
    expect(calls).toHaveLength(0);
  });

  test("결과를 받은 적 없는 검색어(첫 실패)에서 다시 받기도 실패면 실패 문구 유지", async () => {
    render(<PostSearchScreenContainer />);
    type("라멘");
    wait(300);
    await settle(0, "fail");
    act(() => mockFocus!());
    wait(300);
    await settle(1, "fail");
    expect(props.failed).toBe(true);
  });

  test("두 글자 미만으로 지웠다가 같은 검색어를 다시 치고 실패하면 실패 문구(지켜 둘 결과 없음)", async () => {
    render(<PostSearchScreenContainer />);
    type("라멘");
    wait(300);
    await settle(0, "ok", [post(1, "라멘")]);
    type("");
    type("라멘");
    wait(300);
    await settle(1, "fail");
    expect(props.failed).toBe(true);
    expect(props.posts).toEqual([]);
  });
});

describe("이동", () => {
  test("뒤로 = goBack", () => {
    render(<PostSearchScreenContainer />);
    props.onBack();
    expect(mockNav.goBack).toHaveBeenCalledTimes(1);
  });

  test("글을 누르면 PostDetailScreen으로 postId", () => {
    render(<PostSearchScreenContainer />);
    props.onPressPost(42);
    expect(mockNav.navigate).toHaveBeenCalledWith("PostDetailScreen", { postId: 42 });
  });

  test("화면이 사라지면 대기 중 타이머도 취소(요청 안 나감)", () => {
    const { unmount } = render(<PostSearchScreenContainer />);
    type("라멘");
    unmount();
    jest.advanceTimersByTime(500);
    expect(calls).toHaveLength(0);
  });
});
