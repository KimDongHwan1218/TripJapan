// 70차: 리뷰 쓰기 훅(useReviewWrite) — 열 때 내 리뷰 확인(7일 경계·확인 실패), 사진 고르기 남은 칸·중복,
// 저장 검증·업로드 재사용·만료 토큰·서버 오류 문구·화면 떠남·연타 위주. 코드 동작은 바꾸지 않음.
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
import { useReviewWrite } from "@/screens/home/hooks/useReviewWrite";

const mAuth = useAuth as jest.Mock;
const mAuthFetch = authFetch as jest.Mock;
const mUpload = uploadPhoto as jest.Mock;
const mPick = ImagePicker.launchImageLibraryAsync as jest.Mock;

const DAY = 24 * 60 * 60 * 1000;
const res = (body: any, ok = true, status = ok ? 200 : 500) => ({ ok, status, json: jest.fn(async () => body) });
const existing = { id: 7, rating: 4, title: "좋아요", content: "맛있음", image_urls: ["http://x/1.jpg"] };

let fetchMock: jest.Mock;
let alertSpy: jest.SpyInstance;

beforeEach(() => {
  jest.clearAllMocks();
  mAuth.mockReturnValue({ user: { id: 9 }, accessToken: "tok", refreshAccessToken: jest.fn() });
  fetchMock = jest.fn(async () => res({ reviews: [] }));
  (global as any).fetch = fetchMock;
  alertSpy = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  mAuthFetch.mockResolvedValue(res({ id: 1 }));
  mUpload.mockImplementation(async (uri: string) => `http://cdn/${uri.split("/").pop()}`);
});
afterEach(() => alertSpy.mockRestore());

const mount = async (placeId = 5, ex?: any, onAlready?: () => void) => {
  const hook = renderHook(() => useReviewWrite(placeId, ex, onAlready));
  await act(async () => {});
  return hook;
};

describe("열 때 내 리뷰 확인", () => {
  it("existingReview가 있으면 고치기, 칸을 채우고 확인 요청 없음", async () => {
    const { result } = await mount(5, existing);
    expect(result.current.isEditMode).toBe(true);
    expect(result.current.rating).toBe(4);
    expect(result.current.title).toBe("좋아요");
    expect(result.current.images).toEqual(["http://x/1.jpg"]);
    expect(fetchMock).not.toHaveBeenCalled();
  });


  it("비로그인이면 확인하지 않고 새로 쓰기", async () => {
    mAuth.mockReturnValue({ user: null, accessToken: null, refreshAccessToken: jest.fn() });
    const { result } = await mount();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(result.current.isEditMode).toBe(false);
    expect(result.current.maxImages).toBe(10);
  });

  it("내 리뷰가 없으면 새로 쓰기", async () => {
    fetchMock.mockResolvedValue(res({ reviews: [{ id: 1, user_id: 99, created_at: new Date().toISOString() }] }));
    const { result } = await mount(5);
    expect(fetchMock).toHaveBeenCalledWith("http://api/places/5");
    expect(result.current.isEditMode).toBe(false);
  });

  it("7일 안의 내 리뷰(문자 id도 같게 봄)면 고치기로 바꾸고 칸을 채움", async () => {
    fetchMock.mockResolvedValue(
      res({ reviews: [{ id: 3, user_id: "9", rating: 5, title: null, content: null, created_at: new Date(Date.now() - DAY).toISOString() }] }),
    );
    const { result } = await mount(5);
    expect(result.current.isEditMode).toBe(true);
    expect(result.current.rating).toBe(5);
    expect(result.current.title).toBe("");
    expect(result.current.content).toBe("");
    expect(result.current.images).toEqual([]);
  });

  it("딱 7일이 지난 리뷰면 고칠 수 없다고 알리고, 확인을 누르면 onAlreadyWritten", async () => {
    const onAlready = jest.fn();
    fetchMock.mockResolvedValue(res({ reviews: [{ id: 3, user_id: 9, rating: 5, created_at: new Date(Date.now() - 7 * DAY).toISOString() }] }));
    const { result } = await mount(5, undefined, onAlready);
    expect(result.current.isEditMode).toBe(false);
    const [titleTxt, msg, buttons] = alertSpy.mock.calls[0];
    expect(titleTxt).toBe("이미 리뷰를 썼어요");
    expect(msg).toContain("7일");
    buttons[0].onPress();
    expect(onAlready).toHaveBeenCalledTimes(1);
  });


  it.each([
    ["응답 실패", () => res(null, false, 500)],
    ["reviews 칸 없음", () => res({})],
  ])("%s면 새로 쓰기 그대로", async (_l, make) => {
    fetchMock.mockResolvedValue(make());
    const { result } = await mount();
    expect(result.current.isEditMode).toBe(false);
    expect(alertSpy).not.toHaveBeenCalled();
  });


  it("확인하는 사이 쓴 내용은 그대로 두고 빈 칸만 채움", async () => {
    let resolve!: (v: any) => void;
    fetchMock.mockImplementation(() => new Promise((r) => (resolve = r)));
    const { result } = renderHook(() => useReviewWrite(5));
    act(() => {
      result.current.setContent("내가 쓴 글");
      result.current.setRating(2);
    });
    await act(async () =>
      resolve(res({ reviews: [{ id: 3, user_id: 9, rating: 5, title: "옛 제목", content: "옛 글", image_urls: ["http://o.jpg"], created_at: new Date().toISOString() }] })),
    );
    expect(result.current.content).toBe("내가 쓴 글");
    expect(result.current.rating).toBe(2);
    expect(result.current.title).toBe("옛 제목");
    expect(result.current.images).toEqual(["http://o.jpg"]);
  });
});

describe("사진 고르기", () => {
  it("남은 칸만큼만 고르게 하고, 같은 사진은 한 번만", async () => {
    const { result } = await mount(5, { ...existing, image_urls: ["a", "b", "c"] });
    mPick.mockResolvedValue({ canceled: false, assets: [{ uri: "b" }, { uri: "d" }, { uri: "d" }] });
    await act(() => result.current.pickImages());
    expect(mPick.mock.calls[0][0]).toMatchObject({ selectionLimit: 7, allowsMultipleSelection: true });
    expect(result.current.images).toEqual(["a", "b", "c", "d", "d"]);
  });

  it("10장이 차 있으면 고르기 창을 열지 않음", async () => {
    const ten = Array.from({ length: 10 }, (_, i) => `p${i}`);
    const { result } = await mount(5, { ...existing, image_urls: ten });
    await act(() => result.current.pickImages());
    expect(mPick).not.toHaveBeenCalled();
  });

  it("취소하면 그대로", async () => {
    const { result } = await mount(5, existing);
    mPick.mockResolvedValue({ canceled: true, assets: [] });
    await act(() => result.current.pickImages());
    expect(result.current.images).toEqual(["http://x/1.jpg"]);
  });

  it("사진 빼기", async () => {
    const { result } = await mount(5, { ...existing, image_urls: ["a", "b"] });
    act(() => result.current.removeImage("a"));
    expect(result.current.images).toEqual(["b"]);
    act(() => result.current.removeImage("zzz"));
    expect(result.current.images).toEqual(["b"]);
  });
});

describe("저장", () => {
  it("별점이 0이면 막음", async () => {
    const { result } = await mount();
    act(() => result.current.setContent("글"));
    await act(() => result.current.submit(jest.fn()));
    expect(alertSpy).toHaveBeenCalledWith("별점 필요", "별점을 선택해주세요.");
    expect(mAuthFetch).not.toHaveBeenCalled();
  });

  it("내용이 공백뿐이면 막음", async () => {
    const { result } = await mount();
    act(() => {
      result.current.setRating(3);
      result.current.setContent("   ");
    });
    await act(() => result.current.submit(jest.fn()));
    expect(alertSpy).toHaveBeenCalledWith("내용 필요", "리뷰 내용을 입력해주세요.");
    expect(mAuthFetch).not.toHaveBeenCalled();
  });

  it("새로 쓰기는 POST, 공백 제목은 빼고 내용은 다듬어 보냄", async () => {
    const { result } = await mount(5);
    act(() => {
      result.current.setRating(5);
      result.current.setTitle("   ");
      result.current.setContent("  최고  ");
    });
    const ok = jest.fn();
    await act(() => result.current.submit(ok));
    const [url, init, auth] = mAuthFetch.mock.calls[0];
    expect(url).toBe("http://api/places/5/reviews");
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body)).toEqual({ user_id: 9, rating: 5, content: "최고", image_urls: [] });
    expect(auth).toEqual({ token: "tok" });
    expect(ok).toHaveBeenCalledTimes(1);
    expect(result.current.loading).toBe(false);
  });

  it("고치기는 PATCH, 리뷰 id 주소로", async () => {
    const { result } = await mount(5, existing);
    await act(() => result.current.submit(jest.fn()));
    const [url, init] = mAuthFetch.mock.calls[0];
    expect(url).toBe("http://api/places/5/reviews/7");
    expect(init.method).toBe("PATCH");
    expect(JSON.parse(init.body)).toMatchObject({ rating: 4, title: "좋아요", image_urls: ["http://x/1.jpg"] });
  });


  it("http 사진은 그대로, 기기 사진만 올리고 순서 유지", async () => {
    const { result } = await mount(5, { ...existing, image_urls: ["file:///a.jpg", "http://x/1.jpg", "file:///b.jpg"] });
    await act(() => result.current.submit(jest.fn()));
    expect(mUpload).toHaveBeenCalledTimes(2);
    const [uri, opts] = mUpload.mock.calls[0];
    expect(uri).toBe("file:///a.jpg");
    expect(opts).toMatchObject({ uploadUrlEndpoint: "http://api/community/upload-url", legacyBucket: "post-images" });
    expect(opts.body.kind).toBe("review");
    expect(opts.body.filename).toMatch(/^review_5_\d+_[a-z0-9]*\.jpg$/);
    expect(JSON.parse(mAuthFetch.mock.calls[0][1].body).image_urls).toEqual(["http://cdn/a.jpg", "http://x/1.jpg", "http://cdn/b.jpg"]);
  });

  it("저장이 실패해 다시 눌러도 이미 올린 사진은 다시 올리지 않음", async () => {
    mAuthFetch.mockResolvedValueOnce(res({ error: "잠시 후 다시 시도해주세요." }, false, 500)).mockResolvedValueOnce(res({ id: 1 }));
    const { result } = await mount(5, { ...existing, image_urls: ["file:///a.jpg"] });
    await act(() => result.current.submit(jest.fn()));
    const ok = jest.fn();
    await act(() => result.current.submit(ok));
    expect(mUpload).toHaveBeenCalledTimes(1);
    expect(ok).toHaveBeenCalledTimes(1);
  });

  it("사진 올리기가 실패하면 한글 메시지는 그대로, 리뷰는 보내지 않음", async () => {
    mUpload.mockRejectedValue(new Error("사진을 올리지 못했어요."));
    const { result } = await mount(5, { ...existing, image_urls: ["file:///a.jpg"] });
    await act(() => result.current.submit(jest.fn()));
    expect(alertSpy).toHaveBeenCalledWith("오류", "사진을 올리지 못했어요.");
    expect(mAuthFetch).not.toHaveBeenCalled();
  });

  it.each([
    ["{ error } 한글이면 그대로", { error: "이미 이 장소에 리뷰를 작성하셨습니다" }, "이미 이 장소에 리뷰를 작성하셨습니다"],
    ["영어 메시지면 기본 문구", { message: "conflict" }, "리뷰를 고치지 못했어요."],
    ["본문이 없으면 기본 문구", null, "리뷰를 고치지 못했어요."],
  ])("서버 오류 %s", async (_l, body, expected) => {
    mAuthFetch.mockResolvedValue(res(body, false, 409));
    const { result } = await mount(5, existing);
    const ok = jest.fn();
    await act(() => result.current.submit(ok));
    expect(alertSpy).toHaveBeenCalledWith("오류", expected);
    expect(ok).not.toHaveBeenCalled();
    expect(result.current.loading).toBe(false);
  });

  it("새로 쓰기 실패의 기본 문구는 '올리지'", async () => {
    mAuthFetch.mockResolvedValue({ ok: false, status: 500, json: jest.fn(async () => { throw new Error("bad json"); }) });
    const { result } = await mount(5);
    act(() => {
      result.current.setRating(1);
      result.current.setContent("글");
    });
    await act(() => result.current.submit(jest.fn()));
    expect(alertSpy).toHaveBeenCalledWith("오류", "리뷰를 올리지 못했어요.");
  });

  it("401인데 새 토큰을 못 얻었으면 로그인 만료 안내", async () => {
    mAuthFetch.mockResolvedValue(res({ error: "유효하지 않거나 만료된 토큰입니다." }, false, 401));
    const { result } = await mount(5, existing);
    await act(() => result.current.submit(jest.fn()));
    expect(alertSpy).toHaveBeenCalledWith("오류", "로그인이 만료됐어요. 다시 로그인해주세요.");
  });

  it("401이어도 토큰이 갱신됐으면 서버 문구를 보여 줌", async () => {
    mAuthFetch.mockImplementation(async (_u: string, _i: any, auth: { token: string | null }) => {
      auth.token = "new";
      return res({ error: "권한이 없어요." }, false, 401);
    });
    const { result } = await mount(5, existing);
    await act(() => result.current.submit(jest.fn()));
    expect(alertSpy).toHaveBeenCalledWith("오류", "권한이 없어요.");
  });

  it("저장 중 화면을 떠나면 늦은 성공·실패를 무시", async () => {
    let resolve!: (v: any) => void;
    mAuthFetch.mockImplementation(() => new Promise((r) => (resolve = r)));
    const { result, unmount } = await mount(5, existing);
    const ok = jest.fn();
    let p: Promise<void>;
    act(() => {
      p = result.current.submit(ok);
    });
    unmount();
    await act(async () => {
      resolve(res({ id: 1 }));
      await p;
    });
    expect(ok).not.toHaveBeenCalled();
    expect(alertSpy).not.toHaveBeenCalled();
  });

  it("저장 중 다시 눌러도 한 번만 보냄, 끝나면 다시 누를 수 있음", async () => {
    let resolve!: (v: any) => void;
    mAuthFetch.mockImplementationOnce(() => new Promise((r) => (resolve = r)));
    const { result } = await mount(5, existing);
    let p: Promise<void>;
    act(() => {
      p = result.current.submit(jest.fn());
    });
    expect(result.current.loading).toBe(true);
    await act(() => result.current.submit(jest.fn()));
    expect(mAuthFetch).toHaveBeenCalledTimes(1);
    await act(async () => {
      resolve(res({ id: 1 }));
      await p;
    });
    await act(() => result.current.submit(jest.fn()));
    expect(mAuthFetch).toHaveBeenCalledTimes(2);
  });
});
