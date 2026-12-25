// 공지 목록(NoticeScreen) 세부 — 날짜 조각(날짜만·뒤에 글자·없는 날), 두 자리 채움, NEW 접근성 이름,
// 당겨서 새로고침(성공이면 바꿈, 실패면 옛 목록 + 토스트, 늦게 온 앞 요청은 무시), 첫 로딩 실패는 토스트 없음, 네트워크 거부.
// 기본 경우는 NoticeScreen.test.tsx. 2026-12-25 오토파일럿(tests-screens-50). 공통 목은 __tests__/jest.setup.tsx
import React from "react";
import { RefreshControl } from "react-native";
import { render, screen, act } from "@testing-library/react-native";
import NoticeScreen, { noticeDateParts } from "@/screens/settings/NoticeScreen";

const mockNav = { goBack: jest.fn(), navigate: jest.fn() };
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useNavigation: () => mockNav,
}));
const mockToast = jest.fn();
jest.mock("@/contexts/ToastContext", () => ({ useToast: () => ({ showToast: mockToast }) }));

const ok = (body: unknown) => ({ ok: true, status: 200, json: async () => body });
const fetchMock = jest.fn();
const A = { id: "a", title: "점검 안내", createdAt: "2026-01-05T10:00:00+09:00" };
const B = { id: "b", title: "새 기능 안내", createdAt: "2026-02-01T10:00:00+09:00", isNew: true };

beforeEach(() => {
  jest.clearAllMocks();
  fetchMock.mockReset();
  global.fetch = fetchMock as unknown as typeof fetch;
});

const refresh = () => act(() => screen.UNSAFE_getByType(RefreshControl).props.onRefresh());

describe("noticeDateParts 세부", () => {
  test("날짜만(YYYY-MM-DD)도 그날, undefined는 null", () => {
    expect(noticeDateParts("2026-12-20")).toEqual([2026, 12, 20]);
    expect(noticeDateParts(undefined)).toBeNull();
  });

  test("Date가 못 읽어도 앞이 YYYY-MM-DD면 그 숫자로", () => {
    expect(noticeDateParts("2026-12-20 오전 9시")).toEqual([2026, 12, 20]);
  });

  test("현재 동작 고정: 없는 날(2월 30일)은 Date가 3월 2일로 넘겨 읽음", () => {
    expect(noticeDateParts("2026-02-30")).toEqual([2026, 3, 2]);
  });
});

describe("NoticeScreen 세부", () => {
  test("날짜는 두 자리로 채워 'YYYY.MM.DD', NEW 줄은 접근성 이름 앞에 '새 글'", async () => {
    fetchMock.mockResolvedValueOnce(ok([A, B]));
    render(<NoticeScreen />);
    expect(await screen.findByText("2026.01.05")).toBeTruthy();
    expect(screen.getByLabelText("새 글, 새 기능 안내")).toBeTruthy();
    expect(screen.getByLabelText("점검 안내")).toBeTruthy();
    expect(screen.getAllByText("NEW")).toHaveLength(1);
  });

  test("첫 로딩 실패는 오류 화면만, 토스트는 안 띄움", async () => {
    fetchMock.mockResolvedValueOnce({ ok: false, status: 503, json: async () => ({}) });
    render(<NoticeScreen />);
    expect(await screen.findByText("공지사항을 불러오지 못했어요")).toBeTruthy();
    expect(mockToast).not.toHaveBeenCalled();
  });

  test("네트워크가 거부돼도(throw) 오류 화면", async () => {
    fetchMock.mockRejectedValueOnce(new Error("offline"));
    render(<NoticeScreen />);
    expect(await screen.findByText("다시 시도")).toBeTruthy();
  });

  test("당겨서 새로고침 성공이면 목록을 바꾸고 토스트 없음", async () => {
    fetchMock.mockResolvedValueOnce(ok([A]));
    render(<NoticeScreen />);
    await screen.findByText("점검 안내");
    fetchMock.mockResolvedValueOnce(ok([B]));
    await refresh();
    expect(await screen.findByText("새 기능 안내")).toBeTruthy();
    expect(screen.queryByText("점검 안내")).toBeNull();
    expect(mockToast).not.toHaveBeenCalled();
  });

  test("목록이 있을 때 새로고침이 실패하면 옛 목록 그대로 + 오류 토스트", async () => {
    fetchMock.mockResolvedValueOnce(ok([A]));
    render(<NoticeScreen />);
    await screen.findByText("점검 안내");
    fetchMock.mockResolvedValueOnce({ ok: false, status: 500, json: async () => ({}) });
    await refresh();
    await act(async () => {});
    expect(mockToast).toHaveBeenCalledWith("공지사항을 새로 불러오지 못했어요", "error");
    expect(screen.getByText("점검 안내")).toBeTruthy();
    expect(screen.queryByText("공지사항을 불러오지 못했어요")).toBeNull();
  });

  test("새로고침 두 번 중 늦게 온 앞 요청의 실패는 무시(뒤 요청 결과가 남고 토스트 없음)", async () => {
    fetchMock.mockResolvedValueOnce(ok([A]));
    render(<NoticeScreen />);
    await screen.findByText("점검 안내");
    let rejectFirst!: (e: Error) => void;
    fetchMock.mockImplementationOnce(() => new Promise((_, rej) => (rejectFirst = rej)));
    fetchMock.mockResolvedValueOnce(ok([B]));
    await refresh();
    await refresh();
    expect(await screen.findByText("새 기능 안내")).toBeTruthy();
    await act(async () => rejectFirst(new Error("늦은 실패")));
    expect(mockToast).not.toHaveBeenCalled();
    expect(screen.getByText("새 기능 안내")).toBeTruthy();
  });
});
