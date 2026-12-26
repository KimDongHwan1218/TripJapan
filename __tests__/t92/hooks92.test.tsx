// 화면 테스트 92차 — 니루톡·리뷰 훅: useEventBoards·eventUntil·eventDday(이벤트 게시판), useMyPosts(내가 쓴 글 쪽 넘김·
// 남의 글 거름·늦은 응답 무시), useReviewWrite(사진 고르기 남은 칸·중복, 올린 사진 재사용, 연타, 떠난 뒤 무시, 인증 헤더)
import { Alert } from "react-native";
import { renderHook, act, waitFor } from "@testing-library/react-native";
import { useEventBoards, eventUntil, eventDday } from "@/screens/community/hooks/useEventBoards";
import { getCategoryLabel } from "@/screens/community/utils/postSelectors";
import { useMyPosts } from "@/screens/community/hooks/useMyPosts";
import { useReviewWrite } from "@/screens/home/hooks/useReviewWrite";
import * as ImagePicker from "expo-image-picker";
import { uploadPhoto } from "@/utils/uploadPhoto";

jest.mock("@/services/community", () => ({ listPosts: jest.fn() }));
const { listPosts: mockListPosts } = jest.requireMock("@/services/community") as { listPosts: jest.Mock };

let mockUser: { id: number } | null = { id: 5 };
const mockRefresh = jest.fn(() => Promise.resolve(null as string | null));
jest.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ user: mockUser, accessToken: "tok", refreshAccessToken: mockRefresh }),
}));
jest.mock("expo-image-picker", () => ({ launchImageLibraryAsync: jest.fn(), MediaTypeOptions: { Images: "Images" } }));
jest.mock("@/utils/uploadPhoto", () => ({ uploadPhoto: jest.fn() }));
const pickMock = ImagePicker.launchImageLibraryAsync as jest.Mock;
const uploadMock = uploadPhoto as jest.Mock;

const json = (status: number, body: unknown) =>
  Promise.resolve({ ok: status >= 200 && status < 300, status, json: () => Promise.resolve(body) } as Response);
let fetchMock: jest.Mock;
let alertSpy: jest.SpyInstance;
const realFetch = global.fetch;
beforeEach(() => {
  jest.clearAllMocks();
  mockUser = { id: 5 };
  fetchMock = jest.fn(() => json(200, []));
  global.fetch = fetchMock as unknown as typeof fetch;
  alertSpy = jest.spyOn(Alert, "alert").mockImplementation(() => {});
});
afterEach(() => alertSpy.mockRestore());
afterAll(() => {
  global.fetch = realFetch;
});

// ───────── 이벤트 게시판 ─────────
const EV = { id: 1, key: "event_photo", title: "사진 자랑", description: null, require_image: true, starts_at: null, ends_at: null };

describe("useEventBoards", () => {
  // 모듈 캐시가 있어 순서가 중요 — 캐시가 빈 경우를 먼저
  test("처음 받기가 응답 실패(500)면 빈 목록(이전 캐시가 있으면 유지 — #824)", async () => {
    fetchMock.mockReturnValueOnce(json(500, { error: "x" }));
    const { result } = renderHook(() => useEventBoards());
    await act(async () => {});
    expect(fetchMock).toHaveBeenCalledWith("https://api.test/community/events");
    expect(result.current).toEqual([]);
  });

  test("배열이 아닌 응답·네트워크 오류도 빈 목록(타비톡은 그대로)", async () => {
    fetchMock.mockReturnValueOnce(json(200, { events: [EV] }));
    const a = renderHook(() => useEventBoards());
    await act(async () => {});
    expect(a.result.current).toEqual([]);
    fetchMock.mockReturnValueOnce(Promise.reject(new Error("Network request failed")));
    const b = renderHook(() => useEventBoards());
    await act(async () => {});
    expect(b.result.current).toEqual([]);
  });

  test("언마운트 뒤 늦게 온 응답은 반영하지 않음(캐시·게시판 이름도 그대로)", async () => {
    let resolve!: (v: Response) => void;
    fetchMock.mockReturnValueOnce(new Promise<Response>((r) => (resolve = r)));
    const { unmount } = renderHook(() => useEventBoards());
    unmount();
    await act(async () => {
      resolve({ ok: true, status: 200, json: () => Promise.resolve([{ ...EV, key: "event_late", title: "늦은 이벤트" }]) } as Response);
    });
    expect(getCategoryLabel("event_late")).toBe("이벤트");
    fetchMock.mockReturnValueOnce(new Promise(() => {}));
    expect(renderHook(() => useEventBoards()).result.current).toEqual([]);
  });

  test("받은 목록을 돌려주고 게시판 이름을 등록(getCategoryLabel)", async () => {
    fetchMock.mockReturnValueOnce(json(200, [EV]));
    const { result } = renderHook(() => useEventBoards());
    await waitFor(() => expect(result.current).toEqual([EV]));
    expect(getCategoryLabel("event_photo")).toBe("사진 자랑");
  });

  test("한 번 받은 뒤엔 다음 화면이 요청 전에 캐시로 바로 그림", () => {
    fetchMock.mockReturnValueOnce(new Promise(() => {}));
    const { result } = renderHook(() => useEventBoards());
    expect(result.current).toEqual([EV]);
  });
});

describe("eventUntil·eventDday", () => {
  test("eventUntil: 마감일을 'M월 D일까지'로, 마감 없으면 null", () => {
    expect(eventUntil({ ends_at: new Date(2026, 11, 31, 12).toISOString() })).toBe("12월 31일까지");
    expect(eventUntil({ ends_at: new Date(2027, 0, 5, 23, 59).toISOString() })).toBe("1월 5일까지");
    expect(eventUntil({ ends_at: null })).toBeNull();
  });

  const now = new Date(2026, 11, 26, 10, 0);
  test("eventDday: 같은 날 마감은 '오늘 마감', 사흘 뒤는 D-3, 다음 날 새벽도 D-1", () => {
    expect(eventDday(new Date(2026, 11, 26, 23, 59).toISOString(), now)).toBe("오늘 마감");
    expect(eventDday(new Date(2026, 11, 29, 0, 0).toISOString(), now)).toBe("D-3");
    expect(eventDday(new Date(2026, 11, 27, 0, 30).toISOString(), now)).toBe("D-1");
  });

  test("eventDday: 마감이 지났거나(같은 날 몇 시간 전 포함) 없으면 null", () => {
    expect(eventDday(new Date(2026, 11, 26, 9, 0).toISOString(), now)).toBeNull();
    expect(eventDday(new Date(2026, 11, 20).toISOString(), now)).toBeNull();
    expect(eventDday(null, now)).toBeNull();
  });

  test("eventDday: 연말을 넘어가는 마감도 날짜 차이로 셈", () => {
    expect(eventDday(new Date(2027, 0, 2, 12).toISOString(), now)).toBe("D-7");
  });
});

// ───────── 내가 쓴 글 ─────────
const post = (id: number, user_id: number | string = 7) => ({ id, user_id, title: `글${id}`, likesCount: 0, commentsCount: 0 });
const page = (from: number, n: number, user_id: number | string = 7) => Array.from({ length: n }, (_, i) => post(from + i, user_id));

describe("useMyPosts", () => {
  test("userId가 없으면 요청하지 않고 빈 목록·로딩 아님", () => {
    const { result } = renderHook(() => useMyPosts(undefined));
    expect(mockListPosts).not.toHaveBeenCalled();
    expect(result.current).toMatchObject({ posts: [], loading: false, error: null });
  });

  test("100개씩 끝까지 받음 — 꽉 찬 쪽 다음 쪽을 더 부르고, 덜 찬 쪽에서 멈춤", async () => {
    mockListPosts.mockResolvedValueOnce(page(1, 100)).mockResolvedValueOnce(page(101, 30));
    const { result } = renderHook(() => useMyPosts("7"));
    expect(result.current.loading).toBe(true);
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(mockListPosts.mock.calls.map((c) => c[0])).toEqual([
      { userId: "7", limit: 100, offset: 0 },
      { userId: "7", limit: 100, offset: 100 },
    ]);
    expect(result.current.posts).toHaveLength(130);
  });

  test("남의 글은 거르고(user_id 숫자/문자 같게), 쪽 경계에서 겹친 글은 한 번만", async () => {
    mockListPosts.mockResolvedValueOnce([post(1, 7), post(2, 8), post(3, "7"), post(1, 7)]);
    const { result } = renderHook(() => useMyPosts("7"));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.posts.map((p) => p.id)).toEqual([1, 3]);
  });

  test("배열이 아닌 쪽(null)이 오면 거기까지만 보여 줌", async () => {
    mockListPosts.mockResolvedValueOnce(page(1, 100)).mockResolvedValueOnce(null);
    const { result } = renderHook(() => useMyPosts("7"));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.posts).toHaveLength(100);
    expect(result.current.error).toBeNull();
  });

  test("안전장치: 1,000개(10쪽)까지만 받음", async () => {
    let n = 0;
    mockListPosts.mockImplementation(() => Promise.resolve(page((n++) * 100 + 1, 100)));
    const { result } = renderHook(() => useMyPosts("7"));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(mockListPosts).toHaveBeenCalledTimes(10);
    expect(result.current.posts).toHaveLength(1000);
    mockListPosts.mockReset();
  });

  test("실패면 한국어 오류·로딩 끔, refresh로 다시 받으면 오류가 지워짐", async () => {
    mockListPosts.mockRejectedValueOnce(new Error("HTTP 500"));
    const { result } = renderHook(() => useMyPosts("7"));
    await waitFor(() => expect(result.current.error).toBe("게시글을 불러오지 못했어요."));
    expect(result.current.loading).toBe(false);
    mockListPosts.mockResolvedValueOnce([post(9)]);
    await act(async () => {
      await result.current.refresh();
    });
    expect(result.current.error).toBeNull();
    expect(result.current.posts.map((p) => p.id)).toEqual([9]);
  });

  test("처음 받기가 늦게 끝나도 나중 refresh 결과를 덮지 않고, 로딩도 마지막 요청이 끝날 때 꺼짐", async () => {
    let first!: (v: unknown) => void;
    mockListPosts.mockReturnValueOnce(new Promise((r) => (first = r)));
    const { result } = renderHook(() => useMyPosts("7"));
    let second!: (v: unknown) => void;
    mockListPosts.mockReturnValueOnce(new Promise((r) => (second = r)));
    act(() => {
      result.current.refresh();
    });
    await act(async () => first([post(1), post(2)]));
    expect(result.current.loading).toBe(true);
    expect(result.current.posts).toEqual([]);
    await act(async () => second([post(2)]));
    expect(result.current.loading).toBe(false);
    expect(result.current.posts.map((p) => p.id)).toEqual([2]);
  });
});

// ───────── 리뷰 쓰기 ─────────
const EXISTING = { id: 9, rating: 4, title: "맛집", content: "진했어요", image_urls: ["https://cdn.example.com/r1.jpg"] };
const placeRoute = (reviews: unknown[] = []) =>
  fetchMock.mockImplementation((url: string) => (url === "https://api.test/places/1" ? json(200, { reviews }) : json(201, { id: 1 })));
const reviewCalls = () => fetchMock.mock.calls.filter((c) => String(c[0]).includes("/reviews"));

describe("useReviewWrite", () => {
  test("existingReview가 있으면 고치기로 열리고 장소 확인 요청은 안 보냄", () => {
    const { result } = renderHook(() => useReviewWrite(1, EXISTING));
    expect(fetchMock).not.toHaveBeenCalled();
    expect(result.current).toMatchObject({ isEditMode: true, rating: 4, title: "맛집", content: "진했어요", images: EXISTING.image_urls, maxImages: 10 });
  });

  test("비로그인이면 장소 확인 요청 없이 새로 쓰기", () => {
    mockUser = null;
    const { result } = renderHook(() => useReviewWrite(1));
    expect(fetchMock).not.toHaveBeenCalled();
    expect(result.current.isEditMode).toBe(false);
  });

  test("확인 중에 이미 쓰기 시작한 내용은 내 리뷰로 덮지 않고, 빈 칸만 채움", async () => {
    let resolve!: (v: Response) => void;
    fetchMock.mockReturnValueOnce(new Promise<Response>((r) => (resolve = r)));
    const { result } = renderHook(() => useReviewWrite(1));
    act(() => result.current.setContent("새로 쓰는 중"));
    const mine = { id: 3, user_id: "5", rating: 2, title: "옛 제목", content: "옛 내용", image_urls: null, created_at: new Date().toISOString() };
    await act(async () => resolve({ ok: true, status: 200, json: () => Promise.resolve({ reviews: [mine] }) } as Response));
    expect(result.current).toMatchObject({ isEditMode: true, rating: 2, title: "옛 제목", content: "새로 쓰는 중", images: [] });
  });

  test("사진 고르기: 남은 칸만큼만 고르게 하고, 같은 사진은 한 번만", async () => {
    placeRoute();
    const { result } = renderHook(() => useReviewWrite(1, { ...EXISTING, image_urls: ["file://a.jpg", "file://b.jpg"] }));
    pickMock.mockResolvedValueOnce({ canceled: false, assets: [{ uri: "file://b.jpg" }, { uri: "file://c.jpg" }] });
    await act(async () => result.current.pickImages());
    expect(pickMock.mock.calls[0][0]).toMatchObject({ allowsMultipleSelection: true, selectionLimit: 8 });
    expect(result.current.images).toEqual(["file://a.jpg", "file://b.jpg", "file://c.jpg"]);
  });

  test("사진 고르기 취소면 그대로, 10장이 차면 고르기 창을 열지 않음", async () => {
    const ten = Array.from({ length: 10 }, (_, i) => `file://${i}.jpg`);
    const { result } = renderHook(() => useReviewWrite(1, { ...EXISTING, image_urls: ten }));
    await act(async () => result.current.pickImages());
    expect(pickMock).not.toHaveBeenCalled();
    act(() => result.current.removeImage("file://3.jpg"));
    expect(result.current.images).toHaveLength(9);
    expect(result.current.images).not.toContain("file://3.jpg");
    pickMock.mockResolvedValueOnce({ canceled: true, assets: [] });
    await act(async () => result.current.pickImages());
    expect(pickMock.mock.calls[0][0].selectionLimit).toBe(1);
    expect(result.current.images).toHaveLength(9);
  });

  test("별점이 없거나 내용이 공백뿐이면 알림만 띄우고 보내지 않음", async () => {
    placeRoute();
    const { result } = renderHook(() => useReviewWrite(1));
    await act(async () => {});
    const onSuccess = jest.fn();
    await act(async () => result.current.submit(onSuccess));
    expect(alertSpy).toHaveBeenLastCalledWith("별점 필요", "별점을 선택해주세요.");
    act(() => {
      result.current.setRating(5);
      result.current.setContent("   ");
    });
    await act(async () => result.current.submit(onSuccess));
    expect(alertSpy).toHaveBeenLastCalledWith("내용 필요", "리뷰 내용을 입력해주세요.");
    expect(reviewCalls()).toHaveLength(0);
    expect(onSuccess).not.toHaveBeenCalled();
  });

  test("새 리뷰 POST: Bearer 토큰, 내용·제목 앞뒤 공백 자름, 빈 제목은 빼고, http 사진은 그대로·폰 사진만 올림", async () => {
    placeRoute();
    uploadMock.mockResolvedValue("post-images/review_1.jpg");
    const { result } = renderHook(() => useReviewWrite(1));
    await act(async () => {});
    act(() => {
      result.current.setRating(5);
      result.current.setTitle("  ");
      result.current.setContent("  친절했어요 ");
    });
    pickMock.mockResolvedValueOnce({ canceled: false, assets: [{ uri: "file://local.jpg" }] });
    await act(async () => result.current.pickImages());
    const onSuccess = jest.fn();
    await act(async () => result.current.submit(onSuccess));
    expect(uploadMock).toHaveBeenCalledTimes(1);
    expect(uploadMock.mock.calls[0][0]).toBe("file://local.jpg");
    expect(uploadMock.mock.calls[0][1]).toMatchObject({ uploadUrlEndpoint: "https://api.test/community/upload-url", body: { kind: "review" }, legacyBucket: "post-images" });
    const [url, init] = reviewCalls()[0];
    expect(url).toBe("https://api.test/places/1/reviews");
    expect(init.method).toBe("POST");
    expect(init.headers).toEqual({ "Content-Type": "application/json", Authorization: "Bearer tok" });
    expect(JSON.parse(init.body)).toEqual({ user_id: 5, rating: 5, content: "친절했어요", image_urls: ["post-images/review_1.jpg"] });
    expect(onSuccess).toHaveBeenCalledTimes(1);
    expect(result.current.loading).toBe(false);
  });

  test("고치기는 PATCH /reviews/:id, 이미 올린 http 사진은 다시 올리지 않음", async () => {
    placeRoute();
    const { result } = renderHook(() => useReviewWrite(1, EXISTING));
    await act(async () => result.current.submit(jest.fn()));
    const [url, init] = reviewCalls()[0];
    expect(url).toBe("https://api.test/places/1/reviews/9");
    expect(init.method).toBe("PATCH");
    expect(JSON.parse(init.body)).toMatchObject({ title: "맛집", image_urls: EXISTING.image_urls });
    expect(uploadMock).not.toHaveBeenCalled();
  });

  test("저장 실패 후 다시 누르면 이미 올린 사진은 재사용(업로드 한 번)", async () => {
    let n = 0;
    fetchMock.mockImplementation((url: string) => {
      if (url === "https://api.test/places/1") return json(200, { reviews: [] });
      return n++ === 0 ? json(500, { message: "server down" }) : json(201, {});
    });
    uploadMock.mockResolvedValue("post-images/x.jpg");
    const { result } = renderHook(() => useReviewWrite(1));
    await act(async () => {});
    act(() => {
      result.current.setRating(3);
      result.current.setContent("좋아요");
    });
    pickMock.mockResolvedValueOnce({ canceled: false, assets: [{ uri: "file://p.jpg" }] });
    await act(async () => result.current.pickImages());
    const onSuccess = jest.fn();
    await act(async () => result.current.submit(onSuccess));
    expect(alertSpy).toHaveBeenLastCalledWith("오류", "리뷰를 올리지 못했어요.");
    await act(async () => result.current.submit(onSuccess));
    expect(uploadMock).toHaveBeenCalledTimes(1);
    expect(reviewCalls()).toHaveLength(2);
    expect(onSuccess).toHaveBeenCalledTimes(1);
  });

  test("서버가 { error } 한국어로 주면 그 문구, 고치기 실패의 기본 문구는 '고치지 못했어요'", async () => {
    fetchMock.mockImplementationOnce(() => json(403, { error: "7일이 지나 수정할 수 없습니다." }));
    const { result } = renderHook(() => useReviewWrite(1, EXISTING));
    await act(async () => result.current.submit(jest.fn()));
    expect(alertSpy).toHaveBeenLastCalledWith("오류", "7일이 지나 수정할 수 없습니다.");
    fetchMock.mockImplementationOnce(() => Promise.resolve({ ok: false, status: 502, json: () => Promise.reject(new Error("JSON Parse error")) } as Response));
    await act(async () => result.current.submit(jest.fn()));
    expect(alertSpy).toHaveBeenLastCalledWith("오류", "리뷰를 고치지 못했어요.");
  });

  test("연타해도 저장 요청은 한 번", async () => {
    let resolve!: (v: Response) => void;
    fetchMock.mockImplementation(() => new Promise<Response>((r) => (resolve = r)));
    const { result } = renderHook(() => useReviewWrite(1, EXISTING));
    const onSuccess = jest.fn();
    let p1!: Promise<void>;
    act(() => {
      p1 = result.current.submit(onSuccess);
      result.current.submit(onSuccess);
    });
    await act(async () => {});
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(result.current.loading).toBe(true);
    await act(async () => {
      resolve({ ok: true, status: 200, json: () => Promise.resolve({}) } as Response);
      await p1;
    });
    expect(onSuccess).toHaveBeenCalledTimes(1);
  });

  test("저장 중 화면을 떠나면 늦게 온 성공·실패를 무시(뒤로·알림 없음)", async () => {
    let resolve!: (v: Response) => void;
    fetchMock.mockImplementation(() => new Promise<Response>((r) => (resolve = r)));
    const { result, unmount } = renderHook(() => useReviewWrite(1, EXISTING));
    const onSuccess = jest.fn();
    let p!: Promise<void>;
    act(() => {
      p = result.current.submit(onSuccess);
    });
    await act(async () => {});
    unmount();
    resolve({ ok: true, status: 200, json: () => Promise.resolve({}) } as Response);
    await p;
    expect(onSuccess).not.toHaveBeenCalled();
    expect(alertSpy).not.toHaveBeenCalled();
  });

  test("401이고 갱신 토큰이 있으면 새 토큰으로 다시 보내 성공", async () => {
    mockRefresh.mockResolvedValueOnce("fresh");
    fetchMock.mockReturnValueOnce(json(401, {})).mockReturnValueOnce(json(200, {}));
    const { result } = renderHook(() => useReviewWrite(1, EXISTING));
    const onSuccess = jest.fn();
    await act(async () => result.current.submit(onSuccess));
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[1][1].headers.Authorization).toBe("Bearer fresh");
    expect(onSuccess).toHaveBeenCalled();
  });
});
