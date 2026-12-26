// 로그인 — 화면 + 카카오·구글 버튼(useOAuthPolling)을 fetch·Linking 목과 가짜 타이머로 통째로.
// init 500(서버가 깨어나는 중)·네트워크 오류면 '카카오 로그인 실패' 알림 + 버튼이 다시 눌림(다시 시도), 연타해도 세션은 하나,
// init → 브라우저 → status 폴링(pending → success) → consume 200이면 login(토큰), consume 400이면 실패 알림·login 안 함,
// status invalid면 '세션이 만료' 알림, error(서버 콜백 실패)면 폴링 멈추고 실패 알림, 모르는 값은 계속 폴링, 약관 글자를 누르면 Policy로. 화면 글자에 가나 없음.
// 2026-12-24 오토파일럿(tests-screens-9). 공통 목은 __tests__/jest.setup.tsx
import React from "react";
import { Alert, Linking } from "react-native";
import { render, screen, fireEvent, act } from "@testing-library/react-native";
import LoginScreen from "@/screens/auth/LoginScreen";
import PermissionNoticeScreen from "@/screens/auth/PermissionNoticeScreen";

const mockNav = { goBack: jest.fn(), navigate: jest.fn() };
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useNavigation: () => mockNav,
}));
const mockLogin = jest.fn();
jest.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ login: mockLogin }) }));

const KANA = /[\u3040-\u30ff]/;
const ok = (body: unknown) => ({ ok: true, status: 200, json: async () => body });
const fail = (status: number) => ({ ok: false, status, json: async () => ({ error: "x" }) });
const fetchMock = jest.fn();
const session = ok({ tempSessionId: "s1", secret: "sec" });

// 폴링 한 번(2초) + 그 뒤 await들
const tick = async (ms = 2000) => {
  await act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
  });
};
const flush = () => act(async () => {});

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  fetchMock.mockReset();
  global.fetch = fetchMock as unknown as typeof fetch;
  jest.spyOn(Alert, "alert").mockImplementation(() => {});
  jest.spyOn(Linking, "openURL").mockResolvedValue(true);
});
afterEach(() => {
  jest.useRealTimers();
});

describe("LoginScreen", () => {
  test("카카오·구글 버튼과 약관 줄, 가나 없음. 약관을 누르면 Policy로", () => {
    render(<LoginScreen />);
    expect(screen.getByText("카카오로 시작하기")).toBeTruthy();
    expect(screen.getByText(/Google/)).toBeTruthy();
    expect(JSON.stringify(screen.toJSON())).not.toMatch(KANA);
    fireEvent.press(screen.getByText("이용약관과 개인정보처리방침"));
    expect(mockNav.navigate).toHaveBeenCalledWith("Policy");
  });

  test("init이 500이면 '카카오 로그인 실패' + 영어 없이 안내, 버튼이 풀려 다시 누르면 다시 요청", async () => {
    fetchMock.mockResolvedValueOnce(fail(500)).mockResolvedValueOnce(fail(500));
    render(<LoginScreen />);
    fireEvent.press(screen.getByText("카카오로 시작하기"));
    await flush();
    expect(Alert.alert).toHaveBeenCalledWith("카카오 로그인 실패", "서버가 깨어나는 중이에요. 잠시 후 다시 눌러 주세요.");
    expect(Linking.openURL).not.toHaveBeenCalled();
    // 버튼이 다시 보임(로딩 풀림) → 다시 시도
    fireEvent.press(screen.getByText("카카오로 시작하기"));
    await flush();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[0][0]).toBe("https://api.test/auth/session/init");
  });

  test("네트워크 오류면 영어 오류 대신 한국어 안내", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("Network request failed"));
    render(<LoginScreen />);
    fireEvent.press(screen.getByText("카카오로 시작하기"));
    await flush();
    const [title, body] = (Alert.alert as jest.Mock).mock.calls[0];
    expect(title).toBe("카카오 로그인 실패");
    expect(body).not.toMatch(/Network/);
  });

  test("연타해도 세션은 하나만 만듦", async () => {
    let resolve!: (v: unknown) => void;
    fetchMock.mockReturnValueOnce(new Promise((r) => (resolve = r)));
    render(<LoginScreen />);
    const btn = screen.getByText("카카오로 시작하기");
    fireEvent.press(btn);
    fireEvent.press(btn);
    resolve(fail(500));
    await flush();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  test("pending → success → consume 200이면 토큰으로 login, 브라우저는 kakao 시작 주소", async () => {
    fetchMock
      .mockResolvedValueOnce(session)
      .mockResolvedValueOnce(ok({ status: "pending" }))
      .mockResolvedValueOnce(ok({ status: "success" }))
      .mockResolvedValueOnce(ok({ user: { id: 1 }, accessToken: "a", refreshToken: "r" }));
    render(<LoginScreen />);
    fireEvent.press(screen.getByText("카카오로 시작하기"));
    await flush();
    expect(Linking.openURL).toHaveBeenCalledWith("https://api.test/auth/kakao/start?session=s1");
    // 받는 동안엔 버튼 글자 대신 로딩
    expect(screen.queryByText("카카오로 시작하기")).toBeNull();
    await tick();
    expect(mockLogin).not.toHaveBeenCalled();
    await tick();
    expect(fetchMock.mock.calls[3][0]).toBe("https://api.test/auth/session/consume/s1?secret=sec");
    expect(mockLogin).toHaveBeenCalledWith({ user: { id: 1 }, accessToken: "a", refreshToken: "r" });
    expect(Alert.alert).not.toHaveBeenCalled();
  });

  test("consume이 400이면 실패 알림, login 안 함, 버튼이 다시 눌림", async () => {
    fetchMock.mockResolvedValueOnce(session).mockResolvedValueOnce(ok({ status: "success" })).mockResolvedValueOnce(fail(400));
    render(<LoginScreen />);
    fireEvent.press(screen.getByText(/Google/));
    await flush();
    expect(Linking.openURL).toHaveBeenCalledWith("https://api.test/auth/google/start?session=s1");
    await tick();
    expect(Alert.alert).toHaveBeenCalledWith("로그인 실패", "로그인 정보를 받지 못했어요. 다시 시도해주세요.");
    expect(mockLogin).not.toHaveBeenCalled();
    expect(screen.getByText(/Google/)).toBeTruthy();
  });

  test("status가 invalid면 '세션이 만료' 알림", async () => {
    fetchMock.mockResolvedValueOnce(session).mockResolvedValueOnce(ok({ status: "invalid" }));
    render(<LoginScreen />);
    fireEvent.press(screen.getByText("카카오로 시작하기"));
    await flush();
    await tick();
    expect(Alert.alert).toHaveBeenCalledWith("로그인 실패", "세션이 만료되었어요. 다시 시도해주세요.");
    expect(mockLogin).not.toHaveBeenCalled();
  });

  test("status가 error(서버 콜백 실패)면 폴링을 멈추고 '구글 로그인 실패' 알림, 버튼이 다시 눌림", async () => {
    fetchMock.mockResolvedValueOnce(session).mockResolvedValueOnce(ok({ status: "pending" })).mockResolvedValueOnce(ok({ status: "error" }));
    render(<LoginScreen />);
    fireEvent.press(screen.getByText(/Google/));
    await flush();
    await tick();
    expect(Alert.alert).not.toHaveBeenCalled();
    await tick();
    expect(Alert.alert).toHaveBeenCalledWith("구글 로그인 실패", "로그인하지 못했어요. 다시 시도해 주세요.");
    expect(mockLogin).not.toHaveBeenCalled();
    // 더 폴링하지 않음(consume 등 추가 요청 없음)
    await tick();
    await tick();
    expect(fetchMock).toHaveBeenCalledTimes(3);
    // 버튼이 풀려 다시 누르면 새 세션 요청
    fetchMock.mockResolvedValueOnce(fail(500));
    fireEvent.press(screen.getByText(/Google/));
    await flush();
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  test("모르는 status(옛 서버·새 값)는 pending처럼 계속 폴링", async () => {
    fetchMock
      .mockResolvedValueOnce(session)
      .mockResolvedValueOnce(ok({ status: "weird" }))
      .mockResolvedValueOnce(ok({ status: "success" }))
      .mockResolvedValueOnce(ok({ user: { id: 3 }, accessToken: "a", refreshToken: "r" }));
    render(<LoginScreen />);
    fireEvent.press(screen.getByText("카카오로 시작하기"));
    await flush();
    await tick();
    await tick();
    expect(Alert.alert).not.toHaveBeenCalled();
    expect(mockLogin).toHaveBeenCalledTimes(1);
  });

  test("폴링 중 네트워크 오류는 넘기고 계속 폴링해 로그인", async () => {
    fetchMock
      .mockResolvedValueOnce(session)
      .mockRejectedValueOnce(new TypeError("Network request failed"))
      .mockResolvedValueOnce(ok({ status: "success" }))
      .mockResolvedValueOnce(ok({ user: { id: 2 }, accessToken: "a", refreshToken: "r" }));
    render(<LoginScreen />);
    fireEvent.press(screen.getByText("카카오로 시작하기"));
    await flush();
    await tick();
    await tick();
    expect(Alert.alert).not.toHaveBeenCalled();
    expect(mockLogin).toHaveBeenCalledTimes(1);
  });
});

describe("PermissionNoticeScreen", () => {
  test("권한 5가지(위치·알림·사진·마이크·카메라)를 그리고 확인이 onConfirm, 가나 없음", () => {
    const onConfirm = jest.fn();
    render(<PermissionNoticeScreen onConfirm={onConfirm} />);
    for (const name of ["위치", "알림", "사진", "마이크", "카메라"]) expect(screen.getByText(name)).toBeTruthy();
    expect(screen.getByText("음성 번역")).toBeTruthy();
    expect(JSON.stringify(screen.toJSON())).not.toMatch(KANA);
    fireEvent.press(screen.getByText("확인"));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });
});
