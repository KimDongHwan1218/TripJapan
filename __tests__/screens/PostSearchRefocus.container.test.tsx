// 니루톡 글 검색 container — 다시 포커스·디바운스·늦은 응답(38차). 기존 PostSearchScreen.test.tsx는 useFocusEffect를 빈 목으로 둬서
// 두 번째 포커스부터 같은 검색어로 다시 받기(24차)·다시 받다 실패하면 보던 결과 유지(27차)를 안 봄.
// 여기선 포커스 콜백을 잡아 두고 직접 다시 부름. 300ms 디바운스는 진짜 타이머로 기다림. 2026-12-25 오토파일럿. 공통 목은 __tests__/jest.setup.tsx
import React from "react";
import { act, render, screen, fireEvent, waitFor } from "@testing-library/react-native";
import PostSearchScreenContainer from "@/screens/community/PostSearchScreen.container";

const mockNav = { goBack: jest.fn(), navigate: jest.fn() };
const mockFocus: { cb: null | (() => void) } = { cb: null };
jest.mock("@react-navigation/native", () => {
  const R = jest.requireActual("react");
  return {
    ...jest.requireActual("@react-navigation/native"),
    useNavigation: () => mockNav,
    // 첫 포커스는 마운트 때 한 번, 이후 포커스는 테스트가 mockFocus.cb()로
    useFocusEffect: (cb: () => void) => {
      mockFocus.cb = cb;
      R.useEffect(() => cb(), [cb]);
    },
  };
});

const json = (status: number, body: unknown) =>
  Promise.resolve({ ok: status >= 200 && status < 300, status, json: () => Promise.resolve(body) } as Response);
const row = (id: number, title: string) => ({ id, title, content: "", created_at: new Date().toISOString() });
const wait = (ms: number) => act(() => new Promise<void>((r) => setTimeout(r, ms)));
const FAIL = "검색하지 못했어요. 잠시 뒤 다시 해 주세요";
let fetchMock: jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
  mockFocus.cb = null;
  fetchMock = jest.fn();
  global.fetch = fetchMock as unknown as typeof fetch;
});
const type = (v: string) => fireEvent.changeText(screen.getByPlaceholderText("니루톡 글 찾기"), v);

test("빠르게 이어 치면 마지막 검색어로 한 번만 요청(300ms 디바운스)", async () => {
  fetchMock.mockImplementation(() => json(200, [row(1, "오사카 라멘 맛집")]));
  render(<PostSearchScreenContainer />);
  type("오사");
  type("오사카");
  type("오사카 라멘");
  expect(await screen.findByText("오사카 라멘 맛집")).toBeTruthy();
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(String(fetchMock.mock.calls[0][0])).toContain(`q=${encodeURIComponent("오사카 라멘")}`);
});

test("첫 포커스에선 요청 안 하고, 다시 포커스되면 같은 검색어로 다시 받아 지운 글을 뺌", async () => {
  fetchMock.mockImplementation(() => json(200, [row(1, "교토 단풍"), row(2, "교토 숙소")]));
  render(<PostSearchScreenContainer />);
  await wait(350);
  expect(fetchMock).not.toHaveBeenCalled();
  type("교토");
  expect(await screen.findByText("교토 숙소")).toBeTruthy();

  // 글 상세에서 '교토 숙소'를 지우고 돌아옴
  fetchMock.mockImplementation(() => json(200, [row(1, "교토 단풍")]));
  act(() => mockFocus.cb!());
  await waitFor(() => expect(screen.queryByText("교토 숙소")).toBeNull());
  expect(screen.getByText("교토 단풍")).toBeTruthy();
  expect(fetchMock).toHaveBeenCalledTimes(2);
});

test.each([500, 401])("다시 포커스 때 같은 검색어가 %i로 실패하면 보던 결과를 그대로 두고 실패 문구 없음", async (status) => {
  fetchMock.mockImplementation(() => json(200, [row(1, "후쿠오카 야타이")]));
  render(<PostSearchScreenContainer />);
  type("후쿠오카");
  expect(await screen.findByText("후쿠오카 야타이")).toBeTruthy();

  fetchMock.mockImplementation(() => json(status, null));
  act(() => mockFocus.cb!());
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
  await wait(50);
  expect(screen.getByText("후쿠오카 야타이")).toBeTruthy();
  expect(screen.queryByText(FAIL)).toBeNull();
});

test("새 검색어가 실패하면 앞 검색어 결과를 비우고 실패 문구", async () => {
  fetchMock.mockImplementation(() => json(200, [row(1, "삿포로 눈축제")]));
  render(<PostSearchScreenContainer />);
  type("삿포로");
  expect(await screen.findByText("삿포로 눈축제")).toBeTruthy();

  fetchMock.mockImplementation(() => json(500, null));
  type("오타루");
  expect(await screen.findByText(FAIL)).toBeTruthy();
  expect(screen.queryByText("삿포로 눈축제")).toBeNull();
});

test("늦게 온 앞 검색어 응답은 새 결과를 덮지 않음", async () => {
  let releaseOld!: () => void;
  fetchMock.mockImplementation((url: string) => {
    if (url.includes(encodeURIComponent("나라"))) {
      return new Promise((res) => {
        releaseOld = () => res(json(200, [row(9, "나라 사슴공원")]));
      });
    }
    return json(200, [row(2, "고베 야경")]);
  });
  render(<PostSearchScreenContainer />);
  type("나라");
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
  type("고베");
  expect(await screen.findByText("고베 야경")).toBeTruthy();
  await act(async () => releaseOld());
  await wait(20);
  expect(screen.queryByText("나라 사슴공원")).toBeNull();
  expect(screen.getByText("고베 야경")).toBeTruthy();
});

test("검색어를 지워 두 글자 미만이 되면 결과를 비우고 안내", async () => {
  fetchMock.mockImplementation(() => json(200, [row(1, "도쿄 타워")]));
  render(<PostSearchScreenContainer />);
  type("도쿄");
  expect(await screen.findByText("도쿄 타워")).toBeTruthy();
  type("도");
  expect(screen.queryByText("도쿄 타워")).toBeNull();
  expect(screen.getByText("두 글자 이상 넣으면 제목·본문에서 찾아요")).toBeTruthy();
});
