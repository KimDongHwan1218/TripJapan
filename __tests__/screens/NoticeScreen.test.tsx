// 공지 목록·상세 — 한 파일 화면이라 fetch 목으로 통째로: 목록은 500·401이면 오류 + 다시 시도 → 다시 받아 그림, 0건은 빈 상태,
// 못 읽는 날짜는 'Invalid Date' 대신 날짜를 숨김, 줄을 누르면 상세로. 상세는 본문이 있으면 안 받고, 실패면 다시 시도,
// 200에 본문이 비어도 실패로 보지 않음. 2026-12-24 오토파일럿(tests-screens-4). 공통 목은 __tests__/jest.setup.tsx
import React from "react";
import { render, screen, fireEvent, act } from "@testing-library/react-native";
import NoticeScreen, { noticeDateParts } from "@/screens/settings/NoticeScreen";
import NoticeDetailScreen from "@/screens/settings/NoticeDetailScreen";

const mockNav = { goBack: jest.fn(), navigate: jest.fn() };
let mockParams: Record<string, unknown> = {};
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useNavigation: () => mockNav,
  useRoute: () => ({ params: mockParams }),
}));
const mockToast = jest.fn();
jest.mock("@/contexts/ToastContext", () => ({ useToast: () => ({ showToast: mockToast }) }));

const ok = (body: unknown) => ({ ok: true, status: 200, json: async () => body });
const fail = (status: number) => ({ ok: false, status, json: async () => ({ error: "x" }) });
const fetchMock = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();
  fetchMock.mockReset();
  global.fetch = fetchMock as unknown as typeof fetch;
});

describe("noticeDateParts", () => {
  test("ISO 날짜는 연·월·일, 빈 값·못 읽는 값은 null", () => {
    expect(noticeDateParts("2026-12-20T09:00:00+09:00")).toEqual([2026, 12, 20]);
    expect(noticeDateParts("")).toBeNull();
    expect(noticeDateParts(null)).toBeNull();
    expect(noticeDateParts("어제")).toBeNull();
  });
});

describe("NoticeScreen", () => {
  test("500이면 오류 + 다시 시도 → 다시 받아 목록을 그림(가짜 공지 없음)", async () => {
    fetchMock.mockResolvedValueOnce(fail(500));
    render(<NoticeScreen />);
    expect(await screen.findByText("공지사항을 불러오지 못했어요")).toBeTruthy();
    expect(screen.queryByText("이용약관 개정 안내")).toBeNull();
    expect(fetchMock).toHaveBeenCalledWith("https://api.test/notices");

    fetchMock.mockResolvedValueOnce(ok([{ id: "1", title: "서버 점검 안내", createdAt: "2026-12-20T09:00:00+09:00", isNew: true }]));
    fireEvent.press(screen.getByText("다시 시도"));
    expect(await screen.findByText("서버 점검 안내")).toBeTruthy();
    expect(screen.getByText("NEW")).toBeTruthy();
    expect(screen.getByText("2026.12.20")).toBeTruthy();
    expect(screen.queryByText("공지사항을 불러오지 못했어요")).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  test("401도 오류 화면(목록 없이)", async () => {
    fetchMock.mockResolvedValueOnce(fail(401));
    render(<NoticeScreen />);
    expect(await screen.findByText("공지사항을 불러오지 못했어요")).toBeTruthy();
  });

  test("0건이면 빈 상태, 배열이 아닌 응답도 빈 상태", async () => {
    fetchMock.mockResolvedValueOnce(ok({ notices: [] }));
    render(<NoticeScreen />);
    expect(await screen.findByText("아직 공지가 없어요")).toBeTruthy();
    expect(screen.queryByText("공지사항을 불러오지 못했어요")).toBeNull();
  });

  test("당겨서 새로고침 중 화면을 떠나면 늦게 온 실패로 토스트를 띄우지 않음", async () => {
    fetchMock.mockResolvedValueOnce(ok([{ id: "1", title: "서버 점검 안내", createdAt: "2026-12-20" }]));
    const { unmount, UNSAFE_getByType } = render(<NoticeScreen />);
    await screen.findByText("서버 점검 안내");
    let rejectLate: (e: Error) => void = () => {};
    fetchMock.mockImplementationOnce(() => new Promise((_, rej) => (rejectLate = rej)));
    const { RefreshControl } = jest.requireActual("react-native");
    await act(async () => {
      UNSAFE_getByType(RefreshControl).props.onRefresh();
    });
    unmount();
    await act(async () => {
      rejectLate(new Error("network"));
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(mockToast).not.toHaveBeenCalled();
  });

  test("화면에 있을 때 새로고침이 실패하면 토스트로 알림", async () => {
    fetchMock.mockResolvedValueOnce(ok([{ id: "1", title: "서버 점검 안내", createdAt: "2026-12-20" }]));
    const { UNSAFE_getByType } = render(<NoticeScreen />);
    await screen.findByText("서버 점검 안내");
    fetchMock.mockResolvedValueOnce(fail(500));
    const { RefreshControl } = jest.requireActual("react-native");
    await act(async () => {
      UNSAFE_getByType(RefreshControl).props.onRefresh();
    });
    expect(mockToast).toHaveBeenCalledWith("공지사항을 새로 불러오지 못했어요", "error");
    expect(screen.getByText("서버 점검 안내")).toBeTruthy();
  });

  test("못 읽는 날짜는 'Invalid Date' 없이 제목만, 줄을 누르면 상세로", async () => {
    const item = { id: "2", title: "새 기능 안내", createdAt: "언젠가" };
    fetchMock.mockResolvedValueOnce(ok([item]));
    render(<NoticeScreen />);
    fireEvent.press(await screen.findByText("새 기능 안내"));
    expect(screen.queryByText(/Invalid Date/)).toBeNull();
    expect(mockNav.navigate).toHaveBeenCalledWith("NoticeDetailScreen", { notice: item });
  });
});

describe("NoticeDetailScreen", () => {
  test("본문을 받아 왔으면 다시 요청하지 않고 그대로", () => {
    mockParams = { notice: { id: "1", title: "서버 점검 안내", createdAt: "2026-12-20T09:00:00+09:00", content: "새벽 2시에 점검해요." } };
    render(<NoticeDetailScreen />);
    expect(screen.getByText("새벽 2시에 점검해요.")).toBeTruthy();
    expect(screen.getByText("2026년 12월 20일")).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("500이면 오류 + 다시 시도 → 본문을 그림", async () => {
    mockParams = { notice: { id: "3", title: "약관 개정", createdAt: "언젠가" } };
    fetchMock.mockResolvedValueOnce(fail(500));
    render(<NoticeDetailScreen />);
    expect(await screen.findByText("내용을 불러오지 못했어요")).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledWith("https://api.test/notices/3");
    expect(screen.queryByText(/Invalid Date/)).toBeNull();

    fetchMock.mockResolvedValueOnce(ok({ content: "개정된 약관이에요." }));
    fireEvent.press(screen.getByText("다시 시도"));
    expect(await screen.findByText("개정된 약관이에요.")).toBeTruthy();
    expect(screen.queryByText("내용을 불러오지 못했어요")).toBeNull();
  });

  test("200에 본문이 비어 있어도 실패로 보지 않음(제목만 있는 공지)", async () => {
    mockParams = { notice: { id: "4", title: "제목만 공지", createdAt: "2026-12-01" } };
    fetchMock.mockResolvedValueOnce(ok({ content: null }));
    render(<NoticeDetailScreen />);
    expect(await screen.findByText("제목만 공지")).toBeTruthy();
    // 받기가 끝날 때까지 기다린 뒤 오류 문구가 없어야 함
    await screen.findByText("2026년 12월 1일");
    await new Promise((r) => setTimeout(r, 0));
    expect(screen.queryByText("내용을 불러오지 못했어요")).toBeNull();
    expect(screen.queryByText("다시 시도")).toBeNull();
  });
});
