// 글쓰기 훅(screens/community/hooks/usePostCreate) — useAuth·authFetch·uploadPhoto·이미지 피커 목으로:
// 사진 고르기(뒤에 붙임·10장·중복), 지우기, 제목·내용 검사, 등록 POST·수정 PATCH 본문, 일부 실패 후 재사용,
// 서버 오류 문구, 연타 막기. 2026-12-25 오토파일럿(tests-screens-47)
import { Alert } from "react-native";
import { renderHook, act } from "@testing-library/react-native";
import * as ImagePicker from "expo-image-picker";
import { usePostCreate } from "@/screens/community/hooks/usePostCreate";

const mockRefresh = jest.fn(async () => null);
jest.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ accessToken: "tok", refreshAccessToken: mockRefresh }),
}));
jest.mock("expo-image-picker", () => ({ launchImageLibraryAsync: jest.fn(), MediaTypeOptions: { Images: "Images" } }));
const mockAuthFetch = jest.fn();
jest.mock("@/utils/authFetch", () => ({ authFetch: (...a: unknown[]) => mockAuthFetch(...a) }));
const mockUpload = jest.fn();
jest.mock("@/utils/uploadPhoto", () => ({ uploadPhoto: (...a: unknown[]) => mockUpload(...a) }));

const launch = ImagePicker.launchImageLibraryAsync as jest.Mock;
const ok = (body: unknown = {}) => ({ ok: true, status: 200, json: async () => body }) as unknown as Response;
const fail = (status: number, body: unknown) => ({ ok: false, status, json: async () => body }) as unknown as Response;
let alert: jest.SpyInstance;

const params = (over: Record<string, unknown> = {}) => ({
  userId: 7,
  boardType: "자유",
  title: " 제목 ",
  body: " 본문 ",
  onSuccess: jest.fn(),
  ...over,
});

beforeEach(() => {
  jest.clearAllMocks();
  alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  mockAuthFetch.mockResolvedValue(ok({ id: 1 }));
  mockUpload.mockImplementation(async (uri: string) => `u1/post/${uri.split("/").pop()}`);
});

test("처음엔 넘긴 사진 그대로, loading false", () => {
  const { result } = renderHook(() => usePostCreate(["https://img/a.jpg"]));
  expect(result.current.images).toEqual(["https://img/a.jpg"]);
  expect(result.current.loading).toBe(false);
});

test("고른 사진은 뒤에 붙고 이미 있는 건 빠짐, 남은 칸만큼만 고르게 함", async () => {
  launch.mockResolvedValue({ canceled: false, assets: [{ uri: "file:///a.jpg" }, { uri: "file:///b.jpg" }] });
  const { result } = renderHook(() => usePostCreate(["file:///a.jpg"]));
  await act(async () => result.current.pickImages());
  expect(launch.mock.calls[0][0]).toMatchObject({ allowsMultipleSelection: true, selectionLimit: 9 });
  expect(result.current.images).toEqual(["file:///a.jpg", "file:///b.jpg"]);
});

test("10장이면 피커를 안 엶, 취소하면 그대로", async () => {
  const ten = Array.from({ length: 10 }, (_, i) => `file:///${i}.jpg`);
  const { result } = renderHook(() => usePostCreate(ten));
  await act(async () => result.current.pickImages());
  expect(launch).not.toHaveBeenCalled();

  launch.mockResolvedValue({ canceled: true, assets: [] });
  const r2 = renderHook(() => usePostCreate(["file:///x.jpg"]));
  await act(async () => r2.result.current.pickImages());
  expect(r2.result.current.images).toEqual(["file:///x.jpg"]);
});

test("removeImage는 그 자리 하나만 뺌", () => {
  const { result } = renderHook(() => usePostCreate(["a", "b", "c"]));
  act(() => result.current.removeImage(1));
  expect(result.current.images).toEqual(["a", "c"]);
});

test("제목이나 내용이 공백뿐이면 '입력 오류', 요청 없음", async () => {
  const { result } = renderHook(() => usePostCreate());
  await act(async () => result.current.submitPost(params({ title: "  " })));
  await act(async () => result.current.submitPost(params({ body: "" })));
  expect(alert).toHaveBeenCalledTimes(2);
  expect(alert).toHaveBeenLastCalledWith("입력 오류", "제목과 내용을 모두 입력해주세요.");
  expect(mockAuthFetch).not.toHaveBeenCalled();
});

test("등록은 POST /community/posts — user_id·trim·올린 경로, http 주소는 다시 안 올림", async () => {
  const p = params();
  const { result } = renderHook(() => usePostCreate(["https://img/old.jpg", "file:///new.jpg"]));
  await act(async () => result.current.submitPost(p));
  expect(mockUpload).toHaveBeenCalledTimes(1);
  expect(mockUpload.mock.calls[0][0]).toBe("file:///new.jpg");
  expect(mockUpload.mock.calls[0][1]).toMatchObject({ uploadUrlEndpoint: "https://api.test/community/upload-url", legacyBucket: "post-images" });
  const [url, init] = mockAuthFetch.mock.calls[0];
  expect(url).toBe("https://api.test/community/posts");
  expect(init.method).toBe("POST");
  expect(JSON.parse(init.body)).toEqual({
    user_id: 7,
    category: "자유",
    title: "제목",
    content: "본문",
    image_urls: ["https://img/old.jpg", "u1/post/new.jpg"],
  });
  expect(mockAuthFetch.mock.calls[0][2]).toEqual({ token: "tok" });
  expect(p.onSuccess).toHaveBeenCalledWith({ id: 1 });
  expect(result.current.loading).toBe(false);
});

test("수정은 PATCH /community/posts/:id — user_id 없음", async () => {
  const { result } = renderHook(() => usePostCreate());
  await act(async () => result.current.submitPost(params({ editPostId: 33 })));
  const [url, init] = mockAuthFetch.mock.calls[0];
  expect(url).toBe("https://api.test/community/posts/33");
  expect(init.method).toBe("PATCH");
  expect(JSON.parse(init.body)).not.toHaveProperty("user_id");
});

test("사진 일부 실패면 안내, 다시 누르면 올라간 건 재사용하고 실패한 것만 다시 올림", async () => {
  mockUpload.mockImplementation(async (uri: string) => {
    if (uri.includes("b")) throw new Error("x");
    return `u1/${uri.slice(-5)}`;
  });
  const p = params();
  const { result } = renderHook(() => usePostCreate(["file:///a.jpg", "file:///b.jpg"]));
  await act(async () => result.current.submitPost(p));
  expect(alert).toHaveBeenLastCalledWith("글을 올리지 못했어요", "사진 일부를 올리지 못했어요. 다시 눌러 주세요.");
  expect(mockAuthFetch).not.toHaveBeenCalled();

  mockUpload.mockClear();
  mockUpload.mockResolvedValue("u1/b.jpg");
  await act(async () => result.current.submitPost(p));
  expect(mockUpload).toHaveBeenCalledTimes(1);
  expect(mockUpload.mock.calls[0][0]).toBe("file:///b.jpg");
  expect(JSON.parse(mockAuthFetch.mock.calls[0][1].body).image_urls).toEqual(["u1/a.jpg", "u1/b.jpg"]);
  expect(p.onSuccess).toHaveBeenCalledTimes(1);
});

test("서버 실패: 한글 message면 그대로, 없으면 '게시글 저장 실패', 영어면 기본 문구", async () => {
  const { result } = renderHook(() => usePostCreate());
  mockAuthFetch.mockResolvedValueOnce(fail(400, { message: "금지어가 있어요" }));
  await act(async () => result.current.submitPost(params()));
  expect(alert).toHaveBeenLastCalledWith("글을 올리지 못했어요", "금지어가 있어요");
  mockAuthFetch.mockResolvedValueOnce(fail(500, {}));
  await act(async () => result.current.submitPost(params()));
  expect(alert).toHaveBeenLastCalledWith("글을 올리지 못했어요", "게시글 저장 실패");
  mockAuthFetch.mockResolvedValueOnce(fail(500, { message: "Internal error" }));
  await act(async () => result.current.submitPost(params()));
  expect(alert).toHaveBeenLastCalledWith("글을 올리지 못했어요", "잠시 후 다시 시도해 주세요.");
});

test("연타하면 요청은 하나", async () => {
  let resolve!: (r: Response) => void;
  mockAuthFetch.mockReturnValueOnce(new Promise((r) => (resolve = r)));
  const p = params();
  const { result } = renderHook(() => usePostCreate());
  await act(async () => {
    result.current.submitPost(p);
    result.current.submitPost(p);
  });
  expect(result.current.loading).toBe(true);
  await act(async () => resolve(ok({ id: 2 })));
  expect(mockAuthFetch).toHaveBeenCalledTimes(1);
  expect(p.onSuccess).toHaveBeenCalledTimes(1);
  expect(result.current.loading).toBe(false);
});

test("현재 동작 고정: 수정 모드 기존 사진이 저장 경로(u1/…)면 http가 아니라서 다시 올리려 함", async () => {
  const { result } = renderHook(() => usePostCreate(["u1/post/old.jpg"]));
  await act(async () => result.current.submitPost(params({ editPostId: 5 })));
  expect(mockUpload).toHaveBeenCalledWith("u1/post/old.jpg", expect.anything());
});
