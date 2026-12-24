// 리뷰 쓰기 훅(screens/home/hooks/useReviewWrite) — 화면 테스트(ReviewWriteScreen.test)가 다루지 않는 갈래만.
// 사진: 남은 칸만큼만 고르기·같은 사진 두 번 안 들어감·10장 넘치면 자름, 다 찼으면 고르기 창 안 엶, 고르기 취소.
// 저장: 연타는 한 번만, 이미 올린 사진(http)은 다시 안 올림, 저장이 실패해 다시 누르면 올린 사진 재사용,
// 사진 올리기 실패면 저장 요청 없이 알림, 네트워크 오류, 저장 중 화면을 떠나면 onSuccess·알림 없음,
// 내 리뷰 확인 중 이미 쓰기 시작했으면 쓴 내용 유지, 비로그인이면 확인 안 함. 2026-12-24 오토파일럿(tests-screens-22)
import { Alert } from "react-native";
import { renderHook, act, waitFor } from "@testing-library/react-native";
import * as ImagePicker from "expo-image-picker";

let mockUser: { id: number } | null = { id: 7 };
jest.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ user: mockUser, accessToken: "tok", refreshAccessToken: jest.fn(async () => null) }),
}));
jest.mock("expo-image-picker", () => ({ launchImageLibraryAsync: jest.fn(), MediaTypeOptions: { Images: "Images" } }));
const mockUpload = jest.fn();
jest.mock("@/utils/uploadPhoto", () => ({ uploadPhoto: (...a: unknown[]) => mockUpload(...a) }));

import { useReviewWrite } from "@/screens/home/hooks/useReviewWrite";

const ok = (body: unknown) => ({ ok: true, status: 200, json: async () => body });
const fail = (status: number, body: unknown = {}) => ({ ok: false, status, json: async () => body });
const fetchMock = jest.fn();
const pick = ImagePicker.launchImageLibraryAsync as jest.Mock;
const assets = (uris: string[]) => ({ canceled: false, assets: uris.map((uri) => ({ uri })) });
const posts = () => fetchMock.mock.calls.filter((c) => c[1]?.method === "POST" || c[1]?.method === "PATCH");

beforeEach(() => {
  jest.clearAllMocks();
  mockUser = { id: 7 };
  fetchMock.mockReset();
  global.fetch = fetchMock as unknown as typeof fetch;
  jest.spyOn(Alert, "alert").mockImplementation(() => {});
});

describe("사진 고르기", () => {
  const existing = { id: 1, rating: 4, title: null, content: "c", image_urls: Array.from({ length: 8 }, (_, i) => `https://x/${i}.jpg`) };

  it("남은 칸(2)만큼만 고르게 하고, 이미 있는 사진은 다시 안 넣고 10장에서 자름", async () => {
    const { result } = renderHook(() => useReviewWrite(5, existing));
    pick.mockResolvedValueOnce(assets(["https://x/0.jpg", "file:///a.jpg", "file:///b.jpg", "file:///c.jpg"]));
    await act(async () => {
      await result.current.pickImages();
    });
    expect(pick.mock.calls[0][0].selectionLimit).toBe(2);
    expect(result.current.images).toHaveLength(10);
    expect(result.current.images.filter((u) => u === "https://x/0.jpg")).toHaveLength(1);
    expect(result.current.images.slice(8)).toEqual(["file:///a.jpg", "file:///b.jpg"]);
  });

  it("10장이 다 찼으면 고르기 창을 열지 않음, 지우면 다시 열림", async () => {
    const full = { ...existing, image_urls: Array.from({ length: 10 }, (_, i) => `https://x/${i}.jpg`) };
    const { result } = renderHook(() => useReviewWrite(5, full));
    await act(async () => {
      await result.current.pickImages();
    });
    expect(pick).not.toHaveBeenCalled();
    act(() => result.current.removeImage("https://x/3.jpg"));
    expect(result.current.images).toHaveLength(9);
    pick.mockResolvedValueOnce({ canceled: true, assets: [] });
    await act(async () => {
      await result.current.pickImages();
    });
    expect(pick.mock.calls[0][0].selectionLimit).toBe(1);
    expect(result.current.images).toHaveLength(9); // 취소면 그대로
  });
});

describe("저장", () => {
  const fill = (r: { current: ReturnType<typeof useReviewWrite> }) =>
    act(() => {
      r.current.setRating(5);
      r.current.setContent("  좋아요  ");
    });

  it("연타해도 저장 요청은 하나", async () => {
    fetchMock.mockImplementation(async (u: string, init?: RequestInit) => (init?.method ? ok({ id: 1 }) : fail(404)));
    const { result } = renderHook(() => useReviewWrite(5));
    await fill(result);
    const onSuccess = jest.fn();
    await act(async () => {
      await Promise.all([result.current.submit(onSuccess), result.current.submit(onSuccess)]);
    });
    expect(posts()).toHaveLength(1);
    expect(onSuccess).toHaveBeenCalledTimes(1);
    const body = JSON.parse(posts()[0][1].body);
    expect(body).toMatchObject({ user_id: 7, rating: 5, content: "좋아요", image_urls: [] });
    expect(body.title).toBeUndefined(); // 빈 제목은 안 보냄
    expect(posts()[0][1].headers.Authorization).toBe("Bearer tok");
  });

  it("저장 500 뒤 다시 누르면 올린 사진은 재사용(한 번만 올림), http 사진은 안 올림", async () => {
    const existing = { id: 3, rating: 4, title: "t", content: "c", image_urls: ["https://x/old.jpg"] };
    mockUpload.mockResolvedValue("u7/review/new.jpg");
    let n = 0;
    fetchMock.mockImplementation(async () => (++n === 1 ? fail(500, { error: "Internal Server Error" }) : ok({})));
    const { result } = renderHook(() => useReviewWrite(5, existing));
    pick.mockResolvedValueOnce(assets(["file:///new.jpg"]));
    await act(async () => {
      await result.current.pickImages();
    });
    const onSuccess = jest.fn();
    await act(async () => {
      await result.current.submit(onSuccess);
    });
    expect(onSuccess).not.toHaveBeenCalled();
    expect(Alert.alert).toHaveBeenCalledWith("오류", expect.any(String));
    expect(result.current.loading).toBe(false);
    await act(async () => {
      await result.current.submit(onSuccess);
    });
    expect(mockUpload).toHaveBeenCalledTimes(1);
    expect(mockUpload.mock.calls[0][0]).toBe("file:///new.jpg");
    expect(onSuccess).toHaveBeenCalledTimes(1);
    const last = fetchMock.mock.calls[fetchMock.mock.calls.length - 1];
    expect(last[0]).toBe("https://api.test/places/5/reviews/3");
    expect(last[1].method).toBe("PATCH");
    expect(JSON.parse(last[1].body).image_urls).toEqual(["https://x/old.jpg", "u7/review/new.jpg"]);
  });

  it("사진 올리기가 실패하면 저장 요청 없이 알림", async () => {
    mockUpload.mockRejectedValue(new Error("사진을 올리지 못했어요. 잠시 후 다시 해 주세요."));
    fetchMock.mockResolvedValue(fail(404));
    const { result } = renderHook(() => useReviewWrite(5));
    pick.mockResolvedValueOnce(assets(["file:///a.jpg"]));
    await act(async () => {
      await result.current.pickImages();
    });
    await fill(result);
    await act(async () => {
      await result.current.submit(jest.fn());
    });
    expect(posts()).toHaveLength(0);
    expect(Alert.alert).toHaveBeenCalledWith("오류", "사진을 올리지 못했어요. 잠시 후 다시 해 주세요.");
  });

  it("네트워크 오류면 영어 대신 한국어 기본 문구", async () => {
    fetchMock.mockImplementation(async (u: string, init?: RequestInit) => {
      if (init?.method) throw new TypeError("Network request failed");
      return fail(404);
    });
    const { result } = renderHook(() => useReviewWrite(5));
    await fill(result);
    await act(async () => {
      await result.current.submit(jest.fn());
    });
    const msg = (Alert.alert as jest.Mock).mock.calls[0][1];
    expect(msg).not.toMatch(/Network request failed/);
    expect(result.current.loading).toBe(false);
  });

  it("저장 중 화면을 떠나면 늦게 온 성공·실패 모두 무시", async () => {
    let resolve: (v: unknown) => void = () => {};
    fetchMock.mockImplementation((u: string, init?: RequestInit) => (init?.method ? new Promise((r) => (resolve = r)) : Promise.resolve(fail(404))));
    const { result, unmount } = renderHook(() => useReviewWrite(5));
    await fill(result);
    const onSuccess = jest.fn();
    let p: Promise<void> = Promise.resolve();
    act(() => {
      p = result.current.submit(onSuccess);
    });
    unmount();
    await act(async () => {
      resolve(ok({}));
      await p;
    });
    expect(onSuccess).not.toHaveBeenCalled();
    expect(Alert.alert).not.toHaveBeenCalled();
  });
});

describe("열 때 내 리뷰 확인", () => {
  it("확인하는 사이 이미 쓴 별점·내용은 그대로, 비어 있는 칸만 채우고 고치기 모드", async () => {
    let resolve: (v: unknown) => void = () => {};
    fetchMock.mockImplementation(() => new Promise((r) => (resolve = r)));
    const { result } = renderHook(() => useReviewWrite(5));
    act(() => {
      result.current.setRating(2);
      result.current.setContent("새로 쓰는 중");
    });
    await act(async () => {
      resolve(ok({ reviews: [{ id: 9, user_id: "7", rating: 5, title: "옛 제목", content: "옛 내용", image_urls: ["https://x/1.jpg"], created_at: new Date().toISOString() }] }));
    });
    await waitFor(() => expect(result.current.isEditMode).toBe(true));
    expect(result.current.rating).toBe(2);
    expect(result.current.content).toBe("새로 쓰는 중");
    expect(result.current.title).toBe("옛 제목");
    expect(result.current.images).toEqual(["https://x/1.jpg"]);
  });

  it("남의 리뷰만 있으면 쓰기 모드 그대로", async () => {
    fetchMock.mockResolvedValue(ok({ reviews: [{ id: 9, user_id: 8, rating: 5, content: "x", created_at: new Date().toISOString() }] }));
    const { result } = renderHook(() => useReviewWrite(5));
    await act(async () => {});
    expect(result.current.isEditMode).toBe(false);
    expect(Alert.alert).not.toHaveBeenCalled();
  });

  it("비로그인이면 확인 요청을 보내지 않음, 리뷰 목록이 없는 응답도 문제없음", async () => {
    mockUser = null;
    renderHook(() => useReviewWrite(5));
    await act(async () => {});
    expect(fetchMock).not.toHaveBeenCalled();
    mockUser = { id: 7 };
    fetchMock.mockResolvedValue(ok({}));
    const { result } = renderHook(() => useReviewWrite(6));
    await act(async () => {});
    expect(result.current.isEditMode).toBe(false);
  });
});
