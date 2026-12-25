// 리뷰 쓰기 — fetch 목: 장소당 1인 1개(열 때 내 리뷰가 있으면 고치기로), 7일 지나면 못 고친다고 알리고 뒤로,
// 별점·내용 전엔 올리기 비활성, 저장 409·401·500은 알림창(한국어), 성공이면 뒤로(2026-12-24 오토파일럿 화면 테스트 6차)
import React from "react";
import { Alert } from "react-native";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react-native";
import ReviewWriteScreen from "@/screens/home/ReviewWriteScreen";

const mockRefresh = jest.fn(() => Promise.resolve(null as string | null));
jest.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ user: { id: 5 }, accessToken: "tok", refreshAccessToken: mockRefresh }),
}));
jest.mock("expo-image-picker", () => ({ launchImageLibraryAsync: jest.fn(), MediaTypeOptions: { Images: "Images" } }));
const mockNav = { goBack: jest.fn(), navigate: jest.fn() };
let mockParams: Record<string, unknown> = {};
jest.mock("@react-navigation/native", () => ({ useNavigation: () => mockNav, useRoute: () => ({ params: mockParams }) }));

const json = (status: number, body: unknown) =>
  Promise.resolve({ ok: status >= 200 && status < 300, status, json: () => Promise.resolve(body) } as Response);
const DAY = 24 * 60 * 60 * 1000;
const myReview = (ageMs: number) => ({ id: 9, user_id: 5, rating: 4, title: null, content: "라멘이 진했어요", image_urls: [], created_at: new Date(Date.now() - ageMs).toISOString() });

let fetchMock: jest.Mock;
let alertSpy: jest.SpyInstance;
beforeEach(() => {
  jest.clearAllMocks();
  mockParams = { placeId: 1, placeName: "이치란 라멘", placeCategory: null };
  fetchMock = jest.fn();
  global.fetch = fetchMock as unknown as typeof fetch;
  alertSpy = jest.spyOn(Alert, "alert").mockImplementation(() => {});
});
afterEach(() => alertSpy.mockRestore());

// 열 때 장소(GET /places/1)로 내 리뷰를 확인함 — 그 요청이 끝날 때까지 기다림
const renderScreen = async () => {
  render(<ReviewWriteScreen />);
  await waitFor(() => expect(fetchMock).toHaveBeenCalledWith("https://api.test/places/1"));
  await act(async () => {});
};
const fillForm = (stars = 5, text = "직원이 친절했어요") => {
  fireEvent.press(screen.getByLabelText(`별 ${stars}개`));
  fireEvent.changeText(screen.getByPlaceholderText("무엇이 좋았는지, 다음 사람이 알면 좋을 것을 적어 주세요"), text);
};
const postCalls = () => fetchMock.mock.calls.filter(([, init]) => init?.method === "POST" || init?.method === "PATCH");

test("내 리뷰가 없으면 쓰기 — 별점·내용 전엔 올리기를 눌러도 요청 없음", async () => {
  fetchMock.mockImplementation(() => json(200, { reviews: [{ ...myReview(DAY), user_id: 99 }] }));
  await renderScreen();
  expect(screen.getByText("리뷰 쓰기")).toBeTruthy();
  expect(screen.getByText("별을 눌러 골라 주세요")).toBeTruthy();
  fireEvent.press(screen.getByText("리뷰 올리기"));
  expect(postCalls()).toHaveLength(0);
  fireEvent.press(screen.getByLabelText("별 4개"));
  expect(screen.getByText("좋아요")).toBeTruthy();
});

test("장소 확인이 500이어도 쓰기 화면 그대로(올릴 때 서버가 막음)", async () => {
  fetchMock.mockImplementation(() => json(500, { error: "x" }));
  await renderScreen();
  expect(screen.getByText("리뷰 쓰기")).toBeTruthy();
  expect(alertSpy).not.toHaveBeenCalled();
});

test("7일 안에 쓴 내 리뷰가 있으면 고치기로 열리고 내용이 채워짐, 저장은 PATCH", async () => {
  fetchMock.mockImplementation((url: string, init?: RequestInit) =>
    init?.method === "PATCH" ? json(200, { ok: true }) : json(200, { reviews: [myReview(2 * DAY)] })
  );
  await renderScreen();
  expect(screen.getByText("리뷰 고치기")).toBeTruthy();
  expect(screen.getByDisplayValue("라멘이 진했어요")).toBeTruthy();
  expect(screen.getByText("좋아요")).toBeTruthy(); // 4점
  fireEvent.press(screen.getByText("고친 내용 저장"));
  await waitFor(() => expect(mockNav.goBack).toHaveBeenCalledTimes(1));
  const [url, init] = postCalls()[0];
  expect(url).toBe("https://api.test/places/1/reviews/9");
  expect(init.method).toBe("PATCH");
  expect(init.headers.Authorization).toBe("Bearer tok");
});

test("쓴 지 7일이 지난 내 리뷰면 못 고친다고 알리고, 확인을 누르면 뒤로", async () => {
  fetchMock.mockImplementation(() => json(200, { reviews: [myReview(8 * DAY)] }));
  await renderScreen();
  expect(alertSpy).toHaveBeenCalledWith("이미 리뷰를 썼어요", expect.stringContaining("7일이 지나"), expect.any(Array));
  const buttons = alertSpy.mock.calls[0][2] as { text: string; onPress?: () => void }[];
  buttons[0].onPress?.();
  expect(mockNav.goBack).toHaveBeenCalledTimes(1);
  expect(screen.getByText("리뷰 쓰기")).toBeTruthy(); // 고치기로 바꾸지 않음
});

test("새 리뷰 저장 성공이면 POST 후 뒤로", async () => {
  fetchMock.mockImplementation((url: string, init?: RequestInit) => (init?.method === "POST" ? json(201, { id: 1 }) : json(200, { reviews: [] })));
  await renderScreen();
  fillForm(5, "  직원이 친절했어요  ");
  fireEvent.press(screen.getByText("리뷰 올리기"));
  await waitFor(() => expect(mockNav.goBack).toHaveBeenCalledTimes(1));
  const [url, init] = postCalls()[0];
  expect(url).toBe("https://api.test/places/1/reviews");
  expect(JSON.parse(init.body)).toMatchObject({ rating: 5, content: "직원이 친절했어요", image_urls: [] });
});

test("저장이 409(이미 씀)면 서버의 한국어 문구를 알림창으로, 뒤로 가지 않음", async () => {
  fetchMock.mockImplementation((url: string, init?: RequestInit) =>
    init?.method === "POST" ? json(409, { error: "이미 이 장소에 리뷰를 작성하셨습니다" }) : json(200, { reviews: [] })
  );
  await renderScreen();
  fillForm();
  fireEvent.press(screen.getByText("리뷰 올리기"));
  await waitFor(() => expect(alertSpy).toHaveBeenCalledWith("오류", "이미 이 장소에 리뷰를 작성하셨습니다"));
  expect(mockNav.goBack).not.toHaveBeenCalled();
});

test("저장이 500(영어 오류)이면 기본 한국어 문구, 다시 누르면 다시 보내 성공", async () => {
  let fail = true;
  fetchMock.mockImplementation((url: string, init?: RequestInit) => {
    if (init?.method !== "POST") return json(200, { reviews: [] });
    return fail ? json(500, { error: "internal error" }) : json(201, { id: 1 });
  });
  await renderScreen();
  fillForm();
  fireEvent.press(screen.getByText("리뷰 올리기"));
  await waitFor(() => expect(alertSpy).toHaveBeenCalledWith("오류", "리뷰를 올리지 못했어요."));
  fail = false;
  fireEvent.press(screen.getByText("리뷰 올리기"));
  await waitFor(() => expect(mockNav.goBack).toHaveBeenCalledTimes(1));
  expect(postCalls()).toHaveLength(2);
});

test("저장이 401이고 새 토큰을 못 얻으면 로그인 만료 안내", async () => {
  fetchMock.mockImplementation((url: string, init?: RequestInit) => (init?.method === "POST" ? json(401, { error: "unauthorized" }) : json(200, { reviews: [] })));
  await renderScreen();
  fillForm();
  fireEvent.press(screen.getByText("리뷰 올리기"));
  await waitFor(() => expect(alertSpy).toHaveBeenCalledWith("오류", "로그인이 만료됐어요. 다시 로그인해주세요."));
  expect(mockRefresh).toHaveBeenCalledTimes(1);
  expect(mockNav.goBack).not.toHaveBeenCalled();
});

// 디자인 다듬기(2026-12-25): 스크린리더 이름·선택 상태
test("고른 별만 선택됨으로 읽히고, 내용 칸과 사진 추가 칸에 이름이 있음", async () => {
  fetchMock.mockImplementation(() => json(200, { reviews: [] }));
  await renderScreen();
  fireEvent.press(screen.getByLabelText("별 3개"));
  expect(screen.getByLabelText("별 3개").props.accessibilityState).toMatchObject({ selected: true });
  expect(screen.getByLabelText("별 4개").props.accessibilityState?.selected).toBeFalsy();
  expect(screen.getByLabelText("리뷰 내용")).toBeTruthy();
  expect(screen.getByLabelText(/^사진 추가, 0장 \/ 최대 \d+장$/)).toBeTruthy();
});

test("일본어 장소 이름은 숨기고 '이 장소'로 보여 줌", async () => {
  mockParams = { placeId: 1, placeName: "マクドナルド", placeCategory: null };
  fetchMock.mockImplementation(() => json(200, { reviews: [] }));
  await renderScreen();
  expect(screen.getByText("이 장소")).toBeTruthy();
  expect(screen.queryByText("マクドナルド")).toBeNull();
});
