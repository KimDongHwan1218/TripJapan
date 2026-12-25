// 리뷰 쓰기 훅(screens/home/hooks/useReviewWrite) — useAuth·fetch·authFetch·uploadPhoto·이미지 피커 목으로:
// 열 때 내 리뷰 확인(7일 안이면 고치기, 지나면 알림), 별점·내용 검사, 작성 POST·수정 PATCH 본문, 사진 재사용,
// 서버 { error } 문구, 연타 막기, 떠난 뒤 늦은 성공 무시, 사진 남은 칸·중복. 2026-12-25 오토파일럿(tests-screens-46)
import { Alert } from "react-native";
import { renderHook, act, waitFor } from "@testing-library/react-native";
import * as ImagePicker from "expo-image-picker";
import { useReviewWrite } from "@/screens/home/hooks/useReviewWrite";

let mockUser: any = { id: "5" };
const mockRefresh = jest.fn(async () => null);
jest.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ user: mockUser, accessToken: "tok", refreshAccessToken: mockRefresh }),
}));
jest.mock("expo-image-picker", () => ({ launchImageLibraryAsync: jest.fn(), MediaTypeOptions: { Images: "Images" } }));
const mockAuthFetch = jest.fn();
jest.mock("@/utils/authFetch", () => ({ authFetch: (...a: unknown[]) => mockAuthFetch(...a) }));
const mockUpload = jest.fn();
jest.mock("@/utils/uploadPhoto", () => ({ uploadPhoto: (...a: unknown[]) => mockUpload(...a) }));

const launch = ImagePicker.launchImageLibraryAsync as jest.Mock;
const ok = (body: unknown = {}) => ({ ok: true, status: 200, json: async () => body }) as unknown as Response;
const fail = (status: number, body: unknown) => ({ ok: false, status, json: async () => body }) as unknown as Response;
const existing = { id: 11, rating: 4, title: "좋음", content: "맛있어요", image_urls: ["https://img/a.jpg"] };
let alert: jest.SpyInstance;

beforeEach(() => {
  jest.clearAllMocks();
  mockUser = { id: "5" };
  alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  (global as any).fetch = jest.fn(async () => ok({ reviews: [] }));
  mockAuthFetch.mockResolvedValue(ok());
});

test("기존 리뷰를 넘기면 고치기 모드·초기값, 내 리뷰 확인 요청은 안 함", () => {
  const { result } = renderHook(() => useReviewWrite(1, existing));
  expect(result.current.isEditMode).toBe(true);
  expect(result.current.rating).toBe(4);
  expect(result.current.content).toBe("맛있어요");
  expect(result.current.maxImages).toBe(10);
  expect(global.fetch).not.toHaveBeenCalled();
});

test("비로그인이면 내 리뷰 확인 요청 안 함", () => {
  mockUser = null;
  renderHook(() => useReviewWrite(1));
  expect(global.fetch).not.toHaveBeenCalled();
});

test("열 때 7일 안에 쓴 내 리뷰가 있으면 고치기 모드로 채움", async () => {
  (global.fetch as jest.Mock).mockResolvedValue(
    ok({ reviews: [{ id: 9, user_id: 5, rating: 3, title: null, content: "보통", image_urls: [], created_at: new Date().toISOString() }] })
  );
  const { result } = renderHook(() => useReviewWrite(77));
  await waitFor(() => expect(result.current.isEditMode).toBe(true));
  expect(global.fetch).toHaveBeenCalledWith("https://api.test/places/77");
  expect(result.current.rating).toBe(3);
  expect(result.current.content).toBe("보통");
});

test("7일이 지난 내 리뷰면 알림, 확인 누르면 onAlreadyWritten — 고치기 모드는 아님", async () => {
  const old = new Date(Date.now() - 8 * 24 * 3600 * 1000).toISOString();
  (global.fetch as jest.Mock).mockResolvedValue(ok({ reviews: [{ id: 9, user_id: "5", rating: 3, content: "x", created_at: old }] }));
  const onAlready = jest.fn();
  const { result } = renderHook(() => useReviewWrite(1, undefined, onAlready));
  await waitFor(() => expect(alert).toHaveBeenCalled());
  expect(alert.mock.calls[0][0]).toBe("이미 리뷰를 썼어요");
  (alert.mock.calls[0][2] as { onPress: () => void }[])[0].onPress();
  expect(onAlready).toHaveBeenCalledTimes(1);
  expect(result.current.isEditMode).toBe(false);
});

test("확인하는 사이 이미 쓴 내용은 남김", async () => {
  let resolve!: (r: Response) => void;
  (global.fetch as jest.Mock).mockReturnValue(new Promise((r) => (resolve = r)));
  const { result } = renderHook(() => useReviewWrite(1));
  act(() => result.current.setContent("새로 쓰는 중"));
  await act(async () => {
    resolve(ok({ reviews: [{ id: 9, user_id: 5, rating: 2, content: "옛 내용", created_at: new Date().toISOString() }] }));
  });
  await waitFor(() => expect(result.current.isEditMode).toBe(true));
  expect(result.current.content).toBe("새로 쓰는 중");
  expect(result.current.rating).toBe(2);
});

test("별점 0이면 '별점 필요', 내용 공백이면 '내용 필요' — 요청 없음", async () => {
  const { result } = renderHook(() => useReviewWrite(1));
  const onSuccess = jest.fn();
  await act(async () => result.current.submit(onSuccess));
  expect(alert).toHaveBeenLastCalledWith("별점 필요", "별점을 선택해주세요.");
  act(() => {
    result.current.setRating(5);
    result.current.setContent("   ");
  });
  await act(async () => result.current.submit(onSuccess));
  expect(alert).toHaveBeenLastCalledWith("내용 필요", "리뷰 내용을 입력해주세요.");
  expect(mockAuthFetch).not.toHaveBeenCalled();
  expect(onSuccess).not.toHaveBeenCalled();
});

test("새로 쓰기: POST, trim한 본문·빈 제목은 빠짐, 토큰과 refresh를 넘김", async () => {
  const { result } = renderHook(() => useReviewWrite(3));
  act(() => {
    result.current.setRating(5);
    result.current.setTitle("  ");
    result.current.setContent("  최고  ");
  });
  const onSuccess = jest.fn();
  await act(async () => result.current.submit(onSuccess));
  const [url, init, auth, refresh] = mockAuthFetch.mock.calls[0];
  expect(url).toBe("https://api.test/places/3/reviews");
  expect(init.method).toBe("POST");
  expect(JSON.parse(init.body)).toEqual({ user_id: "5", rating: 5, content: "최고", image_urls: [] });
  expect(auth).toEqual({ token: "tok" });
  expect(refresh).toBe(mockRefresh);
  expect(onSuccess).toHaveBeenCalledTimes(1);
  expect(result.current.loading).toBe(false);
});

test("고치기: PATCH /reviews/:id, http 사진은 올리지 않고 그대로", async () => {
  const { result } = renderHook(() => useReviewWrite(3, existing));
  await act(async () => result.current.submit(jest.fn()));
  const [url, init] = mockAuthFetch.mock.calls[0];
  expect(url).toBe("https://api.test/places/3/reviews/11");
  expect(init.method).toBe("PATCH");
  expect(JSON.parse(init.body).image_urls).toEqual(["https://img/a.jpg"]);
  expect(mockUpload).not.toHaveBeenCalled();
});

test("현재 동작 고정: 기존 리뷰 사진이 http 주소가 아닌 저장 경로(u1/…)면 다시 올리려 함", async () => {
  mockUpload.mockResolvedValue("u1/review/again.jpg");
  const { result } = renderHook(() => useReviewWrite(3, { ...existing, image_urls: ["u1/review/old.jpg"] }));
  await act(async () => result.current.submit(jest.fn()));
  expect(mockUpload).toHaveBeenCalledWith("u1/review/old.jpg", expect.objectContaining({ legacyBucket: "post-images" }));
});

test("저장 실패 후 다시 누르면 이미 올린 사진은 재사용", async () => {
  launch.mockResolvedValue({ canceled: false, assets: [{ uri: "file:///1.jpg" }] });
  mockUpload.mockResolvedValue("u1/review/1.jpg");
  mockAuthFetch.mockResolvedValueOnce(fail(500, { error: "서버가 잠시 아파요" }));
  const { result } = renderHook(() => useReviewWrite(3));
  await act(async () => result.current.pickImages());
  act(() => {
    result.current.setRating(4);
    result.current.setContent("좋아요");
  });
  await act(async () => result.current.submit(jest.fn()));
  expect(alert).toHaveBeenLastCalledWith("오류", "서버가 잠시 아파요");
  await act(async () => result.current.submit(jest.fn()));
  expect(mockUpload).toHaveBeenCalledTimes(1);
  expect(mockUpload.mock.calls[0][1]).toEqual(
    expect.objectContaining({ uploadUrlEndpoint: "https://api.test/community/upload-url", body: expect.objectContaining({ kind: "review" }) })
  );
  expect(JSON.parse(mockAuthFetch.mock.calls[1][1].body).image_urls).toEqual(["u1/review/1.jpg"]);
});

test("서버 오류에 한글 문구가 없으면 기본 문구(작성/고치기 구분)", async () => {
  mockAuthFetch.mockResolvedValue(fail(409, null));
  const { result } = renderHook(() => useReviewWrite(3, existing));
  await act(async () => result.current.submit(jest.fn()));
  expect(alert).toHaveBeenLastCalledWith("오류", "리뷰를 고치지 못했어요.");
});

test("재시도 못 한 401이면 로그인 만료 안내", async () => {
  mockAuthFetch.mockResolvedValue(fail(401, {}));
  const { result } = renderHook(() => useReviewWrite(3, existing));
  await act(async () => result.current.submit(jest.fn()));
  expect(alert).toHaveBeenLastCalledWith("오류", "로그인이 만료됐어요. 다시 로그인해주세요.");
});

test("연타: 저장 중 두 번째 submit은 무시", async () => {
  let resolve!: (r: Response) => void;
  mockAuthFetch.mockReturnValue(new Promise((r) => (resolve = r)));
  const { result } = renderHook(() => useReviewWrite(3, existing));
  let first!: Promise<void>;
  act(() => {
    first = result.current.submit(jest.fn());
  });
  await act(async () => result.current.submit(jest.fn()));
  await act(async () => {
    resolve(ok());
    await first;
  });
  expect(mockAuthFetch).toHaveBeenCalledTimes(1);
});

test("저장 중 화면을 떠나면 늦은 성공·실패 모두 무시", async () => {
  let resolve!: (r: Response) => void;
  mockAuthFetch.mockReturnValue(new Promise((r) => (resolve = r)));
  const onSuccess = jest.fn();
  const { result, unmount } = renderHook(() => useReviewWrite(3, existing));
  let p!: Promise<void>;
  act(() => {
    p = result.current.submit(onSuccess);
  });
  unmount();
  await act(async () => {
    resolve(ok());
    await p;
  });
  expect(onSuccess).not.toHaveBeenCalled();
});

test("사진: 남은 칸만큼 고르게, 같은 사진은 한 번만, 10장 차면 피커 안 엶, 지우기", async () => {
  const nine = Array.from({ length: 9 }, (_, i) => `https://img/${i}.jpg`);
  launch.mockResolvedValue({ canceled: false, assets: [{ uri: "https://img/0.jpg" }, { uri: "file:///new.jpg" }] });
  const { result } = renderHook(() => useReviewWrite(3, { ...existing, image_urls: nine }));
  await act(async () => result.current.pickImages());
  expect(launch.mock.calls[0][0]).toEqual(expect.objectContaining({ selectionLimit: 1, allowsMultipleSelection: true }));
  expect(result.current.images).toHaveLength(10);
  expect(result.current.images[9]).toBe("file:///new.jpg");
  await act(async () => result.current.pickImages());
  expect(launch).toHaveBeenCalledTimes(1);
  act(() => result.current.removeImage("https://img/0.jpg"));
  expect(result.current.images).toHaveLength(9);
});
