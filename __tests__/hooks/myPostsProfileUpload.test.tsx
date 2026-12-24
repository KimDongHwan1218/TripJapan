// 내가 쓴 글 훅(useMyPosts)·프로필 사진 올리기(useProfileUpload) — 2026-12-24 오토파일럿(tests-screens-20)
// useMyPosts: 50개 넘는 글이 잘리던 버그(23회차)·남의 글이 섞이던 버그·쪽 경계 중복·늦게 온 옛 응답이 덮던 버그(53회차)를 고정.
// useProfileUpload: 저장된 토큰을 붙여 보내고, 옛 서버용 공개 버킷 이름·오류 문구를 그대로 넘기는지.
import { renderHook, act, waitFor } from "@testing-library/react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { Post } from "@/contexts/CommunityContext";

jest.mock("@/services/community", () => ({ listPosts: jest.fn() }));
jest.mock("@/utils/uploadPhoto", () => ({ uploadPhoto: jest.fn() }));
import { listPosts } from "@/services/community";
import { uploadPhoto } from "@/utils/uploadPhoto";
import { useMyPosts } from "@/screens/community/hooks/useMyPosts";
import { uploadProfileImage } from "@/screens/settings/hooks/useProfileUpload";

const listMock = listPosts as jest.Mock;
const uploadMock = uploadPhoto as jest.Mock;
const post = (id: number, user_id: number | string = 7) => ({ id, user_id, title: `글 ${id}` }) as unknown as Post;
const range = (from: number, n: number, uid: number | string = 7) => Array.from({ length: n }, (_, i) => post(from + i, uid));

beforeEach(() => {
  listMock.mockReset();
  uploadMock.mockReset();
});

describe("useMyPosts", () => {
  it("userId가 없으면 부르지 않고 빈 목록", () => {
    const { result } = renderHook(() => useMyPosts(undefined));
    expect(listMock).not.toHaveBeenCalled();
    expect(result.current).toMatchObject({ posts: [], loading: false, error: null });
  });

  it("100개씩 끝까지 받음(50개에서 잘리지 않음)", async () => {
    listMock.mockResolvedValueOnce(range(1, 100)).mockResolvedValueOnce(range(101, 100)).mockResolvedValueOnce(range(201, 20));
    const { result } = renderHook(() => useMyPosts("7"));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(listMock).toHaveBeenCalledTimes(3);
    expect(listMock.mock.calls.map((c) => c[0])).toEqual([
      { userId: "7", limit: 100, offset: 0 },
      { userId: "7", limit: 100, offset: 100 },
      { userId: "7", limit: 100, offset: 200 },
    ]);
    expect(result.current.posts).toHaveLength(220);
  });

  it("안전 상한 1,000개에서 멈춤", async () => {
    let n = 0;
    listMock.mockImplementation(async () => range((n++) * 100 + 1, 100));
    const { result } = renderHook(() => useMyPosts("7"));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(listMock).toHaveBeenCalledTimes(10);
    expect(result.current.posts).toHaveLength(1000);
  });

  it("남의 글은 거르고(숫자·문자 id 섞여도), 쪽 경계 중복은 한 번만", async () => {
    listMock.mockResolvedValueOnce([post(1, 7), post(2, "7"), post(3, 99), post(1, 7)]);
    const { result } = renderHook(() => useMyPosts("7"));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.posts.map((p) => p.id)).toEqual([1, 2]);
  });

  it("서버가 null(실패)을 주면 거기서 멈추고 받은 만큼 보여 줌", async () => {
    listMock.mockResolvedValueOnce(range(1, 100)).mockResolvedValueOnce(null);
    const { result } = renderHook(() => useMyPosts("7"));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.posts).toHaveLength(100);
    expect(result.current.error).toBeNull();
  });

  it("던지면 오류 문구, 다시 부르면 오류가 지워지고 목록이 옴", async () => {
    listMock.mockRejectedValueOnce(new Error("down"));
    const { result } = renderHook(() => useMyPosts("7"));
    await waitFor(() => expect(result.current.error).toBe("게시글을 불러오지 못했어요."));
    expect(result.current.loading).toBe(false);
    listMock.mockResolvedValueOnce([post(5)]);
    await act(() => result.current.refresh());
    expect(result.current.error).toBeNull();
    expect(result.current.posts.map((p) => p.id)).toEqual([5]);
  });

  it("늦게 온 처음 응답이 새로고침 결과를 덮지 않고, 로딩도 마지막 요청이 끝날 때 꺼짐", async () => {
    let resolveFirst!: (v: Post[]) => void;
    listMock.mockImplementationOnce(() => new Promise((r) => (resolveFirst = r)));
    const { result } = renderHook(() => useMyPosts("7"));
    expect(result.current.loading).toBe(true);
    let resolveSecond!: (v: Post[]) => void;
    listMock.mockImplementationOnce(() => new Promise((r) => (resolveSecond = r)));
    let p!: Promise<void>;
    act(() => {
      p = result.current.refresh();
    });
    // 처음 요청이 먼저 끝나도 반영·로딩 끄기 모두 안 함
    await act(async () => resolveFirst([post(1), post(2)]));
    expect(result.current.posts).toEqual([]);
    expect(result.current.loading).toBe(true);
    await act(async () => {
      resolveSecond([post(2)]);
      await p;
    });
    expect(result.current.posts.map((x) => x.id)).toEqual([2]);
    expect(result.current.loading).toBe(false);
  });
});

describe("uploadProfileImage", () => {
  const fetchMock = jest.fn();
  beforeEach(async () => {
    fetchMock.mockReset().mockResolvedValue({ ok: true, status: 200 });
    global.fetch = fetchMock as unknown as typeof fetch;
    await AsyncStorage.clear();
  });

  it("업로드 주소·파일 이름·공개 버킷·오류 문구를 넘기고 결과를 돌려줌", async () => {
    uploadMock.mockResolvedValue("u1/profile/a.jpg");
    await expect(uploadProfileImage(3, "file:///a.jpg")).resolves.toBe("u1/profile/a.jpg");
    const [uri, opts] = uploadMock.mock.calls[0];
    expect(uri).toBe("file:///a.jpg");
    expect(opts.uploadUrlEndpoint).toBe("https://api.test/profiles/upload-url");
    expect(opts.body.filename).toMatch(/^profile_3_\d+\.jpg$/);
    expect(opts.legacyBucket).toBe("profile-images");
    expect(opts.messages.presignFailed(403)).toBe("업로드 URL 발급 실패: 403");
    expect(opts.messages.putFailed(500)).toBe("이미지 업로드 실패: 500");
  });

  it("저장된 토큰이 있으면 send가 Authorization을 붙이고 원래 헤더는 지킴", async () => {
    await AsyncStorage.setItem("accessToken", "tok");
    uploadMock.mockImplementation(async (_u, opts) => {
      await opts.send("https://x/presign", { method: "POST", headers: { "Content-Type": "application/json" } });
      return "ok";
    });
    await uploadProfileImage(3, "file:///a.jpg");
    expect(fetchMock).toHaveBeenCalledWith("https://x/presign", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer tok" },
    });
  });

  it("토큰이 없으면 Authorization 없이 보냄", async () => {
    uploadMock.mockImplementation(async (_u, opts) => {
      await opts.send("https://x/presign", { method: "POST", headers: {} });
      return "ok";
    });
    await uploadProfileImage(3, "file:///a.jpg");
    expect(fetchMock.mock.calls[0][1].headers).toEqual({});
  });

  it("업로드가 실패하면 그 오류를 그대로 던짐", async () => {
    const err = new Error("이미지 업로드 실패: 500");
    uploadMock.mockRejectedValue(err);
    jest.spyOn(console, "error").mockImplementation(() => {});
    await expect(uploadProfileImage(3, "file:///a.jpg")).rejects.toBe(err);
  });
});
