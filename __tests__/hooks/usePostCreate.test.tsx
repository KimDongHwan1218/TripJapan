// 글쓰기 훅(screens/community/hooks/usePostCreate) — 화면 테스트(PostCreateScreen.test)가 다루지 않는 갈래만.
// 사진: 뒤에 붙이기(고치기 모드의 원래 사진 유지)·남은 칸만큼·같은 사진 두 번 안 들어감·다 찼으면 창 안 엶, 번호로 지우기.
// 저장: 일부 사진만 실패하면 저장 요청 없이 '사진 일부' 안내, 다시 누르면 올린 사진은 재사용·순서 유지,
// 연타는 한 번만, 제목·본문 공백만이면 막힘, 네트워크 오류는 한국어, 성공 응답이 JSON이 아니면(502 HTML) 알림.
// 2026-12-24 오토파일럿(tests-screens-22)
import { Alert } from "react-native";
import { renderHook, act } from "@testing-library/react-native";
import * as ImagePicker from "expo-image-picker";

jest.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ accessToken: "tok", refreshAccessToken: jest.fn(async () => null) }) }));
jest.mock("expo-image-picker", () => ({ launchImageLibraryAsync: jest.fn(), MediaTypeOptions: { Images: "Images" } }));
const mockUpload = jest.fn();
jest.mock("@/utils/uploadPhoto", () => ({ uploadPhoto: (...a: unknown[]) => mockUpload(...a) }));

import { usePostCreate } from "@/screens/community/hooks/usePostCreate";

const ok = (body: unknown) => ({ ok: true, status: 200, json: async () => body });
const fetchMock = jest.fn();
const pick = ImagePicker.launchImageLibraryAsync as jest.Mock;
const assets = (uris: string[]) => ({ canceled: false, assets: uris.map((uri) => ({ uri })) });
const params = (over: Partial<Parameters<ReturnType<typeof usePostCreate>["submitPost"]>[0]> = {}) => ({
  userId: 7,
  boardType: "자유",
  title: " 제목 ",
  body: " 본문 ",
  onSuccess: jest.fn(),
  ...over,
});

beforeEach(() => {
  jest.clearAllMocks();
  fetchMock.mockReset();
  global.fetch = fetchMock as unknown as typeof fetch;
  jest.spyOn(Alert, "alert").mockImplementation(() => {});
});

describe("사진 고르기", () => {
  it("고치기 모드의 원래 사진 뒤에 붙이고, 같은 사진은 한 번만, 남은 칸만큼만", async () => {
    const init = Array.from({ length: 7 }, (_, i) => `https://x/${i}.jpg`);
    const { result } = renderHook(() => usePostCreate(init));
    pick.mockResolvedValueOnce(assets(["https://x/1.jpg", "file:///a.jpg", "file:///b.jpg", "file:///c.jpg", "file:///d.jpg"]));
    await act(async () => {
      await result.current.pickImages();
    });
    expect(pick.mock.calls[0][0].selectionLimit).toBe(3);
    expect(result.current.images.slice(0, 7)).toEqual(init);
    expect(result.current.images.slice(7)).toEqual(["file:///a.jpg", "file:///b.jpg", "file:///c.jpg"]);
  });

  it("10장이면 창을 열지 않음, 번호로 지우면 그 자리만 빠짐", async () => {
    const init = Array.from({ length: 10 }, (_, i) => `https://x/${i}.jpg`);
    const { result } = renderHook(() => usePostCreate(init));
    await act(async () => {
      await result.current.pickImages();
    });
    expect(pick).not.toHaveBeenCalled();
    act(() => result.current.removeImage(0));
    expect(result.current.images[0]).toBe("https://x/1.jpg");
    expect(result.current.images).toHaveLength(9);
  });

  it("고르기를 취소하면 그대로", async () => {
    const { result } = renderHook(() => usePostCreate());
    pick.mockResolvedValueOnce({ canceled: true, assets: [] });
    await act(async () => {
      await result.current.pickImages();
    });
    expect(result.current.images).toEqual([]);
  });
});

describe("올리기", () => {
  it("제목이나 본문이 공백뿐이면 요청 없이 입력 오류", async () => {
    const { result } = renderHook(() => usePostCreate());
    await act(async () => {
      await result.current.submitPost(params({ body: "   " }));
    });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(Alert.alert).toHaveBeenCalledWith("입력 오류", expect.any(String));
  });

  it("사진 하나만 실패하면 저장 안 함 → 다시 누르면 실패한 것만 다시 올리고 순서대로 저장", async () => {
    const { result } = renderHook(() => usePostCreate(["https://x/keep.jpg"]));
    pick.mockResolvedValueOnce(assets(["file:///a.jpg", "file:///b.jpg"]));
    await act(async () => {
      await result.current.pickImages();
    });
    mockUpload.mockImplementation(async (uri: string) => {
      if (uri === "file:///b.jpg" && mockUpload.mock.calls.length <= 2) throw new Error("이미지 업로드 실패");
      return uri.replace("file:///", "u7/post/");
    });
    fetchMock.mockResolvedValue(ok({ id: 1 }));
    const p1 = params();
    await act(async () => {
      await result.current.submitPost(p1);
    });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(Alert.alert).toHaveBeenCalledWith("글을 올리지 못했어요", "사진 일부를 올리지 못했어요. 다시 눌러 주세요.");
    expect(result.current.loading).toBe(false);

    const p2 = params();
    await act(async () => {
      await result.current.submitPost(p2);
    });
    expect(mockUpload.mock.calls.map((c) => c[0])).toEqual(["file:///a.jpg", "file:///b.jpg", "file:///b.jpg"]);
    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body).toEqual({ user_id: 7, category: "자유", title: "제목", content: "본문", image_urls: ["https://x/keep.jpg", "u7/post/a.jpg", "u7/post/b.jpg"] });
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe("Bearer tok");
    expect(p2.onSuccess).toHaveBeenCalledWith({ id: 1 });
    expect(result.current.images).toEqual(["https://x/keep.jpg", "file:///a.jpg", "file:///b.jpg"]); // 미리보기는 로컬 그대로
  });

  it("연타해도 저장 요청은 하나", async () => {
    let resolve: (v: unknown) => void = () => {};
    fetchMock.mockImplementation(() => new Promise((r) => (resolve = r)));
    const { result } = renderHook(() => usePostCreate());
    const p = params();
    let first: Promise<void> = Promise.resolve();
    act(() => {
      first = result.current.submitPost(p);
    });
    await act(async () => {
      await result.current.submitPost(p);
    });
    expect(result.current.loading).toBe(true);
    await act(async () => {
      resolve(ok({ id: 2 }));
      await first;
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(p.onSuccess).toHaveBeenCalledTimes(1);
    expect(result.current.loading).toBe(false);
  });

  it("고치기(editPostId)는 PATCH, 본문에 user_id 없음", async () => {
    fetchMock.mockResolvedValue(ok({ id: 5 }));
    const { result } = renderHook(() => usePostCreate());
    await act(async () => {
      await result.current.submitPost(params({ editPostId: 5 }));
    });
    expect(fetchMock.mock.calls[0][0]).toBe("https://api.test/community/posts/5");
    expect(fetchMock.mock.calls[0][1].method).toBe("PATCH");
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).user_id).toBeUndefined();
  });

  it("네트워크 오류면 영어 대신 한국어", async () => {
    fetchMock.mockRejectedValue(new TypeError("Network request failed"));
    const { result } = renderHook(() => usePostCreate());
    const p = params();
    await act(async () => {
      await result.current.submitPost(p);
    });
    expect((Alert.alert as jest.Mock).mock.calls[0][1]).not.toMatch(/Network/);
    expect(p.onSuccess).not.toHaveBeenCalled();
  });

  it("응답 본문이 JSON이 아니면(502 HTML) 영어 파싱 오류 대신 한국어 알림", async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 502, json: async () => { throw new SyntaxError("JSON Parse error: Unexpected character: <"); } });
    const { result } = renderHook(() => usePostCreate());
    await act(async () => {
      await result.current.submitPost(params());
    });
    expect((Alert.alert as jest.Mock).mock.calls[0][1]).not.toMatch(/JSON|Parse/);
    expect(result.current.loading).toBe(false);
  });
});
