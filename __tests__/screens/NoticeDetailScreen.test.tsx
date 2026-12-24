// 공지 상세 + 권한 안내 — 공지 상세는 fetch 목으로(본문을 받아 온 공지는 요청 없이 바로, 없으면 /notices/:id).
// 500·401이면 '내용을 불러오지 못했어요' + 다시 시도 → 다시 요청해서 본문, 본문이 빈 공지(200)는 실패가 아님, 못 읽는 날짜는 날짜 줄 숨김.
// 권한 안내: 필수 권한 없음 + 앱이 실제로 쓰는 선택 권한 5개, '확인'이 onConfirm.
// 2026-12-24 오토파일럿(tests-screens-11). 공통 목은 __tests__/jest.setup.tsx
import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react-native";
import NoticeDetailScreen from "@/screens/settings/NoticeDetailScreen";
import PermissionNoticeScreen from "@/screens/auth/PermissionNoticeScreen";

const mockNav = { goBack: jest.fn(), navigate: jest.fn() };
let mockParams: Record<string, unknown> = {};
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useNavigation: () => mockNav,
  useRoute: () => ({ params: mockParams }),
}));

const ok = (body: unknown) => ({ ok: true, status: 200, json: async () => body });
const fail = (status: number) => ({ ok: false, status, json: async () => ({ error: "x" }) });
const fetchMock = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();
  global.fetch = fetchMock as unknown as typeof fetch;
});

describe("NoticeDetailScreen", () => {
  const notice = { id: "n1", title: "서버 점검 안내", createdAt: "2026-12-20T09:00:00+09:00" };

  test("본문을 받아 온 공지는 요청 없이 바로 그림 + 날짜 줄", () => {
    mockParams = { notice: { ...notice, content: "12월 25일 새벽 점검" } };
    render(<NoticeDetailScreen />);
    expect(screen.getByText("서버 점검 안내")).toBeTruthy();
    expect(screen.getByText("12월 25일 새벽 점검")).toBeTruthy();
    expect(screen.getByText("2026년 12월 20일")).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("본문이 없으면 /notices/:id를 받아서 그림", async () => {
    mockParams = { notice };
    fetchMock.mockResolvedValue(ok({ content: "받아 온 본문" }));
    render(<NoticeDetailScreen />);
    expect(await screen.findByText("받아 온 본문")).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledWith("https://api.test/notices/n1");
  });

  test.each([500, 401])("%i이면 오류 + 다시 시도 → 다시 요청해서 본문", async (status) => {
    mockParams = { notice };
    fetchMock.mockResolvedValueOnce(fail(status));
    render(<NoticeDetailScreen />);
    expect(await screen.findByText("내용을 불러오지 못했어요")).toBeTruthy();
    fetchMock.mockResolvedValueOnce(ok({ content: "다시 받은 본문" }));
    fireEvent.press(screen.getByText("다시 시도"));
    expect(await screen.findByText("다시 받은 본문")).toBeTruthy();
    expect(screen.queryByText("내용을 불러오지 못했어요")).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  test("네트워크 오류(reject)도 오류 화면", async () => {
    mockParams = { notice };
    fetchMock.mockRejectedValueOnce(new Error("offline"));
    render(<NoticeDetailScreen />);
    expect(await screen.findByText("내용을 불러오지 못했어요")).toBeTruthy();
  });

  test("본문이 빈 공지(200, content 없음)는 실패로 보지 않음", async () => {
    mockParams = { notice };
    fetchMock.mockResolvedValueOnce(ok({ title: "제목만" }));
    render(<NoticeDetailScreen />);
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.queryByText("다시 시도")).toBeNull());
    expect(screen.queryByText("내용을 불러오지 못했어요")).toBeNull();
  });

  test("못 읽는 날짜면 'Invalid Date'·NaN 없이 날짜 줄을 숨김", () => {
    mockParams = { notice: { ...notice, createdAt: "언젠가", content: "본문" } };
    render(<NoticeDetailScreen />);
    expect(screen.queryByText(/NaN|Invalid/)).toBeNull();
    expect(screen.queryByText(/년 .*월 .*일/)).toBeNull();
  });

  test("뒤로 가기", () => {
    mockParams = { notice: { ...notice, content: "본문" } };
    render(<NoticeDetailScreen />);
    fireEvent.press(screen.getByLabelText("뒤로"));
    expect(mockNav.goBack).toHaveBeenCalledTimes(1);
  });
});

describe("PermissionNoticeScreen", () => {
  test("필수 권한 없음 + 선택 권한 5개, '확인'이 onConfirm", () => {
    const onConfirm = jest.fn();
    render(<PermissionNoticeScreen onConfirm={onConfirm} />);
    expect(screen.getByText("필수 접근 권한")).toBeTruthy();
    expect(screen.getByText("없어요")).toBeTruthy();
    for (const name of ["위치", "알림", "사진", "마이크", "카메라"]) expect(screen.getByText(name)).toBeTruthy();
    fireEvent.press(screen.getByText("확인"));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });
});
