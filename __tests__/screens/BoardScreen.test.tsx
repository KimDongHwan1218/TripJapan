// 게시판 한 곳 글 목록(BoardScreen) — 실제 CommunityProvider + fetch 목으로: 500·401이면 오류 + 다시 시도 → 목록,
// 0건이면 빈 상태(글쓰기 버튼), 글을 누르면 상세·글쓰기는 게시판 종류 그대로, 이벤트 게시판은 D-day·참가작 수·[참여하기],
// 사진 이벤트는 사진 있는 글만 셈. 화면에 가나 없음. 2026-12-24 오토파일럿(tests-screens-8). 공통 목은 __tests__/jest.setup.tsx
import React from "react";
import { render, screen, fireEvent } from "@testing-library/react-native";
import BoardScreen from "@/screens/community/BoardScreen";
import { CommunityProvider } from "@/contexts/CommunityContext";

const mockNav = { goBack: jest.fn(), navigate: jest.fn() };
let mockParams: Record<string, unknown> = {};
jest.mock("@react-navigation/native", () => {
  const R = jest.requireActual("react");
  return {
    ...jest.requireActual("@react-navigation/native"),
    useNavigation: () => mockNav,
    useRoute: () => ({ params: mockParams }),
    // 네비게이터 없이 렌더 — 처음 한 번 포커스된 것으로
    useFocusEffect: (cb: () => void) => R.useEffect(cb, [cb]),
  };
});

const KANA = /[\u3040-\u30ff]/;
const ok = (body: unknown) => ({ ok: true, status: 200, json: async () => body });
const fail = (status: number) => ({ ok: false, status, json: async () => ({ error: "x" }) });
const fetchMock = jest.fn();
const post = (id: number, title: string, extra: Record<string, unknown> = {}) => ({
  id, user_id: 1, title, content: `${title} 본문`, created_at: "2026-12-20T09:00:00+09:00", updated_at: "",
  views: 0, likes_count: 2, comments_count: 1, profileId: 1, nickname: "여행자", profile_image_url: "", ...extra,
});
const renderBoard = () => render(<CommunityProvider><BoardScreen /></CommunityProvider>);

beforeEach(() => {
  jest.clearAllMocks();
  fetchMock.mockReset();
  global.fetch = fetchMock as unknown as typeof fetch;
  mockParams = { board: { key: "food", label: "맛집 추천" } };
});

describe("BoardScreen", () => {
  test("500이면 오류 + 다시 시도 → 게시판 API로 다시 받아 목록", async () => {
    fetchMock.mockResolvedValueOnce(fail(500));
    renderBoard();
    expect(await screen.findByText("불러오지 못했어요")).toBeTruthy();
    expect(screen.getByText("게시글을 불러오지 못했어요.")).toBeTruthy();
    expect(fetchMock.mock.calls[0][0]).toBe("https://api.test/community/category/food?limit=20&offset=0");

    fetchMock.mockResolvedValueOnce(ok([post(1, "오사카 라멘 추천")]));
    fireEvent.press(screen.getByText("다시 시도"));
    expect(await screen.findByText("오사카 라멘 추천")).toBeTruthy();
    expect(screen.queryByText("불러오지 못했어요")).toBeNull();
    expect(screen.getByLabelText("댓글 1개")).toBeTruthy();
    expect(screen.getByLabelText("좋아요 2개")).toBeTruthy();
    expect(screen.queryAllByText(KANA)).toHaveLength(0);
  });

  test("401도 오류 화면(가짜 글 없이)", async () => {
    fetchMock.mockResolvedValueOnce(fail(401));
    renderBoard();
    expect(await screen.findByText("불러오지 못했어요")).toBeTruthy();
    expect(screen.queryByText("아직 글이 없어요")).toBeNull();
  });

  test("0건이면 빈 상태 → 글쓰기는 이 게시판 종류로", async () => {
    fetchMock.mockResolvedValueOnce(ok([]));
    renderBoard();
    expect(await screen.findByText("아직 글이 없어요")).toBeTruthy();
    fireEvent.press(screen.getByText("글쓰기"));
    expect(mockNav.navigate).toHaveBeenLastCalledWith("PostCreateScreen", { boardType: "food" });
  });

  test("'전체'는 전체 글 API, 글을 누르면 상세, 떠 있는 연필은 자유게시판으로", async () => {
    mockParams = { board: { key: "all", label: "실시간 니루톡" } };
    fetchMock.mockResolvedValueOnce(ok([post(7, "후쿠오카 날씨 어때요?")]));
    renderBoard();
    fireEvent.press(await screen.findByText("후쿠오카 날씨 어때요?"));
    expect(fetchMock.mock.calls[0][0]).toBe("https://api.test/community/posts?limit=20&offset=0");
    expect(mockNav.navigate).toHaveBeenLastCalledWith("PostDetailScreen", { postId: 7 });
    fireEvent.press(screen.getByLabelText("글쓰기"));
    expect(mockNav.navigate).toHaveBeenLastCalledWith("PostCreateScreen", { boardType: "free" });
  });

  test("이벤트 게시판: D-day·설명·참가작 수, 아래 [참여하기]", async () => {
    const ends = new Date(Date.now() + 5 * 86400000).toISOString();
    mockParams = { board: { key: "event_snow", label: "눈 사진 이벤트", event: { description: "눈 내린 거리를 찍어 주세요", endsAt: ends, requireImage: false } } };
    fetchMock.mockResolvedValueOnce(ok([post(1, "삿포로 눈"), post(2, "오타루 운하")]));
    renderBoard();
    expect(await screen.findByText("참가작 2개")).toBeTruthy();
    expect(screen.getByText(/^D-\d+$/)).toBeTruthy();
    expect(screen.getByText("눈 내린 거리를 찍어 주세요")).toBeTruthy();
    fireEvent.press(screen.getByText("참여하기"));
    expect(mockNav.navigate).toHaveBeenLastCalledWith("PostCreateScreen", { boardType: "event_snow" });
  });

  test("사진 이벤트는 사진 있는 글만 참가작으로 셈, 0개면 첫 참가작 안내", async () => {
    mockParams = { board: { key: "event_photo", label: "사진 이벤트", event: { description: null, endsAt: null, requireImage: true } } };
    fetchMock.mockResolvedValueOnce(ok([post(1, "사진 없음")]));
    renderBoard();
    expect(await screen.findByText("아직 참가작이 없어요. 첫 참가작이 되어 보세요")).toBeTruthy();
    expect(screen.getByText("사진 올리고 참여하기")).toBeTruthy();
    // 사진 격자 모드라 글 줄은 그리지 않음
    expect(screen.queryByText("사진 없음")).toBeNull();
  });

  // 2026-12-25 디자인 깎기(design-trim-board)
  test("첫 불러오기는 글 줄 모양 스켈레톤(점 세 개 아님), 받으면 사라짐", async () => {
    let resolve!: (v: unknown) => void;
    fetchMock.mockReturnValueOnce(new Promise((r) => (resolve = r)));
    renderBoard();
    expect(await screen.findByTestId("board-skeleton")).toBeTruthy();
    expect(screen.getByLabelText("불러오는 중")).toBeTruthy();
    expect(screen.queryByText("아직 글이 없어요")).toBeNull();
    resolve(ok([post(3, "교토 단풍")]));
    expect(await screen.findByText("교토 단풍")).toBeTruthy();
    expect(screen.queryByTestId("board-skeleton")).toBeNull();
  });

  test("이벤트 첫 불러오기 중엔 설명만, '아직 참가작이 없어요'를 미리 띄우지 않음", async () => {
    let resolve!: (v: unknown) => void;
    fetchMock.mockReturnValueOnce(new Promise((r) => (resolve = r)));
    mockParams = { board: { key: "event_snow", label: "눈 사진 이벤트", event: { description: "눈 내린 거리를 찍어 주세요", endsAt: null, requireImage: false } } };
    renderBoard();
    expect(await screen.findByText("눈 내린 거리를 찍어 주세요")).toBeTruthy();
    expect(screen.getByTestId("board-skeleton")).toBeTruthy();
    expect(screen.queryByText("아직 참가작이 없어요. 첫 참가작이 되어 보세요")).toBeNull();
    resolve(ok([post(1, "삿포로 눈")]));
    expect(await screen.findByText("참가작 1개")).toBeTruthy();
  });

  test("D-day 줄은 스크린리더가 '마감까지 N일'로 읽음", async () => {
    const ends = new Date(Date.now() + 3 * 86400000).toISOString();
    mockParams = { board: { key: "event_snow", label: "눈 사진 이벤트", event: { description: null, endsAt: ends, requireImage: false } } };
    fetchMock.mockResolvedValueOnce(ok([post(1, "삿포로 눈")]));
    renderBoard();
    expect(await screen.findByLabelText(/^마감까지 \d+일, .+ 참여할 수 있어요$/)).toBeTruthy();
  });
});
