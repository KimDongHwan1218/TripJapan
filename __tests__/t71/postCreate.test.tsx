// 71차: 니루톡 글쓰기 훅(usePostCreate) — 사진 고르기 남은 칸·중복·취소, 입력 검증, 업로드 재사용·일부 실패,
// POST/PATCH 본문, 서버 오류 문구(한글·영어·JSON 깨짐), 토큰 ref, 연타 위주. 코드 동작은 바꾸지 않음.
import { Alert } from "react-native";
import { renderHook, act } from "@testing-library/react-native";

jest.mock("@/config/env", () => ({ ENV: { API_BASE_URL: "http://api" } }));
jest.mock("@/contexts/AuthContext", () => ({ useAuth: jest.fn() }));
jest.mock("@/utils/authFetch", () => ({ authFetch: jest.fn() }));
jest.mock("@/utils/uploadPhoto", () => ({ uploadPhoto: jest.fn() }));
jest.mock("expo-image-picker", () => ({
  launchImageLibraryAsync: jest.fn(),
  MediaTypeOptions: { Images: "Images" },
}));

import * as ImagePicker from "expo-image-picker";
import { useAuth } from "@/contexts/AuthContext";
import { authFetch } from "@/utils/authFetch";
import { uploadPhoto } from "@/utils/uploadPhoto";
import { usePostCreate } from "@/screens/community/hooks/usePostCreate";

const mAuth = useAuth as jest.Mock;
const mAuthFetch = authFetch as jest.Mock;
const mUpload = uploadPhoto as jest.Mock;
const mPick = ImagePicker.launchImageLibraryAsync as jest.Mock;

const res = (body: any, ok = true, status = ok ? 200 : 500) => ({ ok, status, json: jest.fn(async () => body) });
const picked = (...uris: string[]) => ({ canceled: false, assets: uris.map((uri) => ({ uri })) });
const local = (n: number) => Array.from({ length: n }, (_, i) => `file:///p${i}.jpg`);

let alertSpy: jest.SpyInstance;
let refresh: jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
  refresh = jest.fn(async () => null);
  mAuth.mockReturnValue({ accessToken: "tok", refreshAccessToken: refresh });
  alertSpy = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  mAuthFetch.mockResolvedValue(res({ id: 1 }));
  mUpload.mockImplementation(async (uri: string) => `u1/post/${uri.split("/").pop()}`);
});
afterEach(() => alertSpy.mockRestore());

const mount = (initial?: string[]) => renderHook(() => usePostCreate(initial));
const submit = async (hook: ReturnType<typeof mount>, over: Partial<Parameters<ReturnType<typeof usePostCreate>["submitPost"]>[0]> = {}) => {
  const onSuccess = jest.fn();
  await act(async () => {
    await hook.result.current.submitPost({ userId: 9, boardType: "free", title: "제목", body: "내용", onSuccess, ...over });
  });
  return onSuccess;
};

describe("처음 값", () => {
  it("인자 없이 부르면 사진 없음·로딩 아님", () => {
    const { result } = mount();
    expect(result.current.images).toEqual([]);
    expect(result.current.loading).toBe(false);
  });

  it("수정 모드의 기존 사진을 그대로 씀", () => {
    const { result } = mount(["http://x/1.jpg", "http://x/2.jpg"]);
    expect(result.current.images).toEqual(["http://x/1.jpg", "http://x/2.jpg"]);
  });
});

describe("사진 고르기", () => {
  it("남은 칸만큼 selectionLimit, 여러 장·품질 0.8", async () => {
    mPick.mockResolvedValue({ canceled: true, assets: [] });
    const { result } = mount(local(3));
    await act(async () => { await result.current.pickImages(); });
    expect(mPick).toHaveBeenCalledWith({ mediaTypes: "Images", allowsMultipleSelection: true, selectionLimit: 7, quality: 0.8 });
  });

  it("빈 상태에선 10장까지 고를 수 있음", async () => {
    mPick.mockResolvedValue({ canceled: true, assets: [] });
    const { result } = mount();
    await act(async () => { await result.current.pickImages(); });
    expect(mPick.mock.calls[0][0].selectionLimit).toBe(10);
  });

  it("10장 꽉 차면 고르기 창을 열지 않음", async () => {
    const { result } = mount(local(10));
    await act(async () => { await result.current.pickImages(); });
    expect(mPick).not.toHaveBeenCalled();
  });

  it("취소하면 그대로", async () => {
    mPick.mockResolvedValue({ canceled: true, assets: [] });
    const { result } = mount(["http://x/1.jpg"]);
    await act(async () => { await result.current.pickImages(); });
    expect(result.current.images).toEqual(["http://x/1.jpg"]);
  });

  it("고른 사진은 기존 뒤에 붙음(원래 글 사진 유지)", async () => {
    mPick.mockResolvedValue(picked("file:///a.jpg", "file:///b.jpg"));
    const { result } = mount(["http://x/1.jpg"]);
    await act(async () => { await result.current.pickImages(); });
    expect(result.current.images).toEqual(["http://x/1.jpg", "file:///a.jpg", "file:///b.jpg"]);
  });

  it("다시 고르면 앞서 고른 사진 뒤에 이어 붙임", async () => {
    const { result } = mount();
    mPick.mockResolvedValueOnce(picked("file:///a.jpg"));
    await act(async () => { await result.current.pickImages(); });
    mPick.mockResolvedValueOnce(picked("file:///b.jpg"));
    await act(async () => { await result.current.pickImages(); });
    expect(result.current.images).toEqual(["file:///a.jpg", "file:///b.jpg"]);
  });

  it("이미 있는 사진을 또 고르면 한 번만", async () => {
    mPick.mockResolvedValue(picked("file:///a.jpg", "file:///b.jpg"));
    const { result } = mount(["file:///a.jpg"]);
    await act(async () => { await result.current.pickImages(); });
    expect(result.current.images).toEqual(["file:///a.jpg", "file:///b.jpg"]);
  });

  it("고르기 창이 제한보다 많이 돌려줘도 10장에서 자름", async () => {
    mPick.mockResolvedValue(picked(...local(12).map((u) => u.replace("p", "n"))));
    const { result } = mount(local(8));
    await act(async () => { await result.current.pickImages(); });
    expect(result.current.images).toHaveLength(10);
    expect(result.current.images.slice(0, 8)).toEqual(local(8));
  });

});

describe("사진 빼기", () => {
  it("가운데 사진을 빼면 나머지 순서 유지", () => {
    const { result } = mount(["a", "b", "c"]);
    act(() => result.current.removeImage(1));
    expect(result.current.images).toEqual(["a", "c"]);
  });

  it("10장에서 한 장 빼면 다시 고를 수 있음(남은 1칸)", async () => {
    mPick.mockResolvedValue({ canceled: true, assets: [] });
    const { result } = mount(local(10));
    act(() => result.current.removeImage(0));
    await act(async () => { await result.current.pickImages(); });
    expect(mPick.mock.calls[0][0].selectionLimit).toBe(1);
  });
});

describe("입력 검증", () => {
  it.each([
    ["빈 제목", "", "내용"],
    ["공백·줄바꿈 내용", "제목", " \n\t "],
  ])("%s이면 알림만 띄우고 보내지 않음", async (_n, title, body) => {
    const hook = mount();
    const onSuccess = await submit(hook, { title, body });
    expect(alertSpy).toHaveBeenCalledWith("입력 오류", "제목과 내용을 모두 입력해주세요.");
    expect(mAuthFetch).not.toHaveBeenCalled();
    expect(onSuccess).not.toHaveBeenCalled();
    expect(hook.result.current.loading).toBe(false);
  });
});

describe("저장", () => {
  it("새 글은 POST, 제목·내용 다듬고 user_id·category 포함, 응답을 onSuccess로", async () => {
    mAuthFetch.mockResolvedValue(res({ id: 42, title: "제목" }));
    const hook = mount();
    const onSuccess = await submit(hook, { title: "  제목 ", body: " 내용\n" });
    expect(mAuthFetch).toHaveBeenCalledTimes(1);
    const [url, init, auth, ref] = mAuthFetch.mock.calls[0];
    expect(url).toBe("http://api/community/posts");
    expect(init.method).toBe("POST");
    expect(init.headers).toEqual({ "Content-Type": "application/json" });
    expect(JSON.parse(init.body)).toEqual({ user_id: 9, category: "free", title: "제목", content: "내용", image_urls: [] });
    expect(auth).toEqual({ token: "tok" });
    expect(ref).toBe(refresh);
    expect(onSuccess).toHaveBeenCalledWith({ id: 42, title: "제목" });
    expect(alertSpy).not.toHaveBeenCalled();
  });

  it("userId가 없으면 user_id 없이 보냄", async () => {
    const hook = mount();
    await submit(hook, { userId: undefined });
    expect(JSON.parse(mAuthFetch.mock.calls[0][1].body)).not.toHaveProperty("user_id");
  });

  it("editPostId가 있으면 PATCH, user_id 없음", async () => {
    const hook = mount(["http://x/1.jpg"]);
    await submit(hook, { editPostId: 17 });
    const [url, init] = mAuthFetch.mock.calls[0];
    expect(url).toBe("http://api/community/posts/17");
    expect(init.method).toBe("PATCH");
    expect(JSON.parse(init.body)).toEqual({ category: "free", title: "제목", content: "내용", image_urls: ["http://x/1.jpg"] });
  });

  it("editPostId가 0이면(거짓 값) 새 글 POST로 감", async () => {
    const hook = mount();
    await submit(hook, { editPostId: 0 });
    expect(mAuthFetch.mock.calls[0][0]).toBe("http://api/community/posts");
    expect(mAuthFetch.mock.calls[0][1].method).toBe("POST");
  });

  it("http 사진은 올리지 않고 기기 사진만 올림, 순서 유지", async () => {
    const hook = mount(["http://x/1.jpg", "file:///a.jpg", "file:///b.jpg"]);
    await submit(hook);
    expect(mUpload).toHaveBeenCalledTimes(2);
    expect(JSON.parse(mAuthFetch.mock.calls[0][1].body).image_urls).toEqual(["http://x/1.jpg", "u1/post/a.jpg", "u1/post/b.jpg"]);
  });

  it("업로드 옵션: 주소·kind·옛 버킷·파일 이름 형식, PUT 실패 문구", async () => {
    const hook = mount(["file:///a.jpg"]);
    await submit(hook);
    const [uri, opts] = mUpload.mock.calls[0];
    expect(uri).toBe("file:///a.jpg");
    expect(opts.uploadUrlEndpoint).toBe("http://api/community/upload-url");
    expect(opts.body.kind).toBe("post");
    expect(opts.body.filename).toMatch(/^post_\d+_[a-z0-9]+\.jpg$/);
    expect(opts.legacyBucket).toBe("post-images");
    expect(opts.messages.putFailed()).toBe("이미지 업로드 실패");
  });

  it("업로드에 넘긴 send는 같은 auth 객체로 authFetch를 부름", async () => {
    mUpload.mockImplementation(async (_uri: string, opts: any) => {
      await opts.send("http://up", { method: "PUT" });
      return "u1/post/a.jpg";
    });
    const hook = mount(["file:///a.jpg"]);
    await submit(hook);
    expect(mAuthFetch).toHaveBeenCalledTimes(2);
    expect(mAuthFetch.mock.calls[0][0]).toBe("http://up");
    // 업로드 중 갱신된 토큰을 저장 요청이 이어 쓰도록 같은 객체
    expect(mAuthFetch.mock.calls[0][2]).toBe(mAuthFetch.mock.calls[1][2]);
  });

  it("일부 사진 업로드 실패하면 저장하지 않고 다시 누르라는 안내", async () => {
    mUpload.mockImplementation(async (uri: string) => {
      if (uri.endsWith("b.jpg")) throw new Error("x");
      return `u1/post/${uri.split("/").pop()}`;
    });
    const hook = mount(["file:///a.jpg", "file:///b.jpg"]);
    const onSuccess = await submit(hook);
    expect(mAuthFetch).not.toHaveBeenCalled();
    expect(onSuccess).not.toHaveBeenCalled();
    expect(alertSpy).toHaveBeenCalledWith("글을 올리지 못했어요", "사진 일부를 올리지 못했어요. 다시 눌러 주세요.");
    expect(hook.result.current.loading).toBe(false);
  });

  it("다시 누르면 이미 올린 사진은 재사용하고 실패한 것만 다시 올림", async () => {
    let failB = true;
    mUpload.mockImplementation(async (uri: string) => {
      if (uri.endsWith("b.jpg") && failB) throw new Error("x");
      return `u1/post/${uri.split("/").pop()}`;
    });
    const hook = mount(["file:///a.jpg", "file:///b.jpg"]);
    await submit(hook);
    failB = false;
    mUpload.mockClear();
    await submit(hook);
    expect(mUpload).toHaveBeenCalledTimes(1);
    expect(mUpload.mock.calls[0][0]).toBe("file:///b.jpg");
    expect(JSON.parse(mAuthFetch.mock.calls[0][1].body).image_urls).toEqual(["u1/post/a.jpg", "u1/post/b.jpg"]);
  });

  it("저장 실패 뒤 다시 누르면 업로드는 재사용", async () => {
    mAuthFetch.mockResolvedValueOnce(res({ message: "잠시 후 다시" }, false));
    const hook = mount(["file:///a.jpg"]);
    await submit(hook);
    await submit(hook);
    expect(mUpload).toHaveBeenCalledTimes(1);
    expect(mAuthFetch).toHaveBeenCalledTimes(2);
  });

  it("서버가 한글 message를 주면 그대로 알림", async () => {
    mAuthFetch.mockResolvedValue(res({ message: "금지된 단어가 있어요" }, false, 400));
    const hook = mount();
    const onSuccess = await submit(hook);
    expect(alertSpy).toHaveBeenCalledWith("글을 올리지 못했어요", "금지된 단어가 있어요");
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it("영어 message면 기본 문구", async () => {
    mAuthFetch.mockResolvedValue(res({ message: "Invalid token" }, false, 401));
    const hook = mount();
    await submit(hook);
    expect(alertSpy).toHaveBeenCalledWith("글을 올리지 못했어요", "잠시 후 다시 시도해 주세요.");
  });

  it("message가 없으면 '게시글 저장 실패'(한글이라 그대로)", async () => {
    mAuthFetch.mockResolvedValue(res(null, false));
    const hook = mount();
    await submit(hook);
    expect(alertSpy).toHaveBeenCalledWith("글을 올리지 못했어요", "게시글 저장 실패");
  });

  it("응답 JSON이 깨지면(잠든 서버 HTML) 기본 문구", async () => {
    mAuthFetch.mockResolvedValue({ ok: false, status: 502, json: jest.fn(async () => { throw new SyntaxError("JSON Parse error"); }) });
    const hook = mount();
    await submit(hook);
    expect(alertSpy).toHaveBeenCalledWith("글을 올리지 못했어요", "잠시 후 다시 시도해 주세요.");
  });

  it("네트워크 예외(영어)도 기본 문구", async () => {
    mAuthFetch.mockRejectedValue(new TypeError("Network request failed"));
    const hook = mount();
    await submit(hook);
    expect(alertSpy).toHaveBeenCalledWith("글을 올리지 못했어요", "잠시 후 다시 시도해 주세요.");
    expect(hook.result.current.loading).toBe(false);
  });

  it("비로그인(토큰 null)이어도 보내고 auth.token은 null", async () => {
    mAuth.mockReturnValue({ accessToken: null, refreshAccessToken: refresh });
    const hook = mount();
    await submit(hook);
    expect(mAuthFetch.mock.calls[0][2]).toEqual({ token: null });
  });

  it("다시 그린 뒤 바뀐 토큰을 저장 때 씀(ref)", async () => {
    const hook = mount();
    mAuth.mockReturnValue({ accessToken: "new", refreshAccessToken: refresh });
    hook.rerender(undefined);
    await submit(hook);
    expect(mAuthFetch.mock.calls[0][2]).toEqual({ token: "new" });
  });
});

describe("로딩·연타", () => {
  it("저장 중엔 loading=true, 끝나면 false", async () => {
    let resolve!: (v: any) => void;
    mAuthFetch.mockReturnValue(new Promise((r) => (resolve = r)));
    const { result } = mount();
    let p!: Promise<void>;
    act(() => {
      p = result.current.submitPost({ userId: 9, boardType: "free", title: "a", body: "b", onSuccess: jest.fn() });
    });
    expect(result.current.loading).toBe(true);
    await act(async () => {
      resolve(res({ id: 1 }));
      await p;
    });
    expect(result.current.loading).toBe(false);
  });

  it("연타해도 한 번만 보냄", async () => {
    let resolve!: (v: any) => void;
    mAuthFetch.mockReturnValue(new Promise((r) => (resolve = r)));
    const { result } = mount();
    const onSuccess = jest.fn();
    const args = { userId: 9, boardType: "free", title: "a", body: "b", onSuccess };
    let p1!: Promise<void>;
    await act(async () => {
      p1 = result.current.submitPost(args);
      await result.current.submitPost(args);
    });
    await act(async () => {
      resolve(res({ id: 1 }));
      await p1;
    });
    expect(mAuthFetch).toHaveBeenCalledTimes(1);
    expect(onSuccess).toHaveBeenCalledTimes(1);
  });

  it("실패 뒤엔 다시 누를 수 있음(busy 풀림)", async () => {
    mAuthFetch.mockRejectedValueOnce(new Error("x")).mockResolvedValueOnce(res({ id: 2 }));
    const hook = mount();
    await submit(hook);
    const onSuccess = await submit(hook);
    expect(onSuccess).toHaveBeenCalledWith({ id: 2 });
  });

  it("검증 실패는 busy를 잡지 않아 바로 다시 보낼 수 있음", async () => {
    const hook = mount();
    await submit(hook, { title: "" });
    const onSuccess = await submit(hook);
    expect(onSuccess).toHaveBeenCalled();
  });
});
