// 62차: 리뷰 쓰기 훅(useReviewWrite), 지도 위 끌어올리는 시트(SnapSheet), 오류 경계(ErrorBoundary)
import React from "react";
import { Alert, Text, Animated } from "react-native";
import { render, renderHook, act, fireEvent } from "@testing-library/react-native";

jest.mock("@/contexts/AuthContext", () => ({ useAuth: jest.fn() }));
jest.mock("@/utils/uploadPhoto", () => ({ uploadPhoto: jest.fn() }));
jest.mock("expo-image-picker", () => ({ launchImageLibraryAsync: jest.fn(), MediaTypeOptions: { Images: "Images" } }));

import * as ImagePicker from "expo-image-picker";
import { useAuth } from "@/contexts/AuthContext";
import { uploadPhoto } from "@/utils/uploadPhoto";
import { useReviewWrite } from "@/screens/home/hooks/useReviewWrite";
import { SnapSheet } from "@/components/mix/SnapSheet";
import ErrorBoundary from "@/components/ErrorBoundary";

const res = (status: number, body: any = {}) => ({ ok: status >= 200 && status < 300, status, json: async () => body }) as any;
const DAY = 24 * 60 * 60 * 1000;

afterEach(() => {
  jest.restoreAllMocks();
  jest.clearAllMocks();
});

describe("useReviewWrite", () => {
  const refreshAccessToken = jest.fn(async () => null);
  let fetchMock: jest.Mock;
  beforeEach(() => {
    (useAuth as jest.Mock).mockReturnValue({ user: { id: 7 }, accessToken: "tok", refreshAccessToken });
    fetchMock = jest.fn();
    (global as any).fetch = fetchMock;
  });
  const flush = () => act(async () => {});

  it("열 때 내 리뷰가 없으면 새로 쓰기", async () => {
    fetchMock.mockResolvedValue(res(200, { reviews: [{ id: 1, user_id: 8, created_at: new Date().toISOString() }] }));
    const { result } = renderHook(() => useReviewWrite(3));
    await flush();
    expect(fetchMock).toHaveBeenCalledWith("https://api.test/places/3");
    expect(result.current.isEditMode).toBe(false);
    expect(result.current.rating).toBe(0);
  });
  it("7일 안에 쓴 내 리뷰가 있으면 고치기로 바꾸고 내용 채움(문자열 id도 같음)", async () => {
    fetchMock.mockResolvedValue(
      res(200, { reviews: [{ id: 9, user_id: "7", rating: 4, title: null, content: "좋아요", image_urls: null, created_at: new Date(Date.now() - DAY).toISOString() }] })
    );
    const { result } = renderHook(() => useReviewWrite(3));
    await flush();
    expect(result.current).toMatchObject({ isEditMode: true, rating: 4, title: "", content: "좋아요", images: [] });
  });
  it("확인 중 이미 쓴 내용은 덮지 않음", async () => {
    let resolve!: (v: any) => void;
    fetchMock.mockReturnValue(new Promise((r) => (resolve = r)));
    const { result } = renderHook(() => useReviewWrite(3));
    act(() => result.current.setContent("내가 쓰던 글"));
    await act(async () => resolve(res(200, { reviews: [{ id: 9, user_id: 7, rating: 2, content: "옛 글", created_at: new Date().toISOString() }] })));
    expect(result.current.content).toBe("내가 쓰던 글");
    expect(result.current.rating).toBe(2);
    expect(result.current.isEditMode).toBe(true);
  });
  it("7일이 지난 내 리뷰면 알리고 확인 시 onAlreadyWritten", async () => {
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    const onAlready = jest.fn();
    fetchMock.mockResolvedValue(res(200, { reviews: [{ id: 9, user_id: 7, rating: 4, content: "x", created_at: new Date(Date.now() - 7 * DAY - 1000).toISOString() }] }));
    const { result } = renderHook(() => useReviewWrite(3, undefined, onAlready));
    await flush();
    expect(alert.mock.calls[0][0]).toBe("이미 리뷰를 썼어요");
    expect(result.current.isEditMode).toBe(false);
    (alert.mock.calls[0][2] as any[])[0].onPress();
    expect(onAlready).toHaveBeenCalled();
  });
  it("확인 실패(500·네트워크)는 조용히 새로 쓰기", async () => {
    fetchMock.mockResolvedValueOnce(res(500));
    const a = renderHook(() => useReviewWrite(3));
    await flush();
    expect(a.result.current.isEditMode).toBe(false);
    fetchMock.mockRejectedValueOnce(new Error("net"));
    const b = renderHook(() => useReviewWrite(4));
    await flush();
    expect(b.result.current.isEditMode).toBe(false);
  });
  it("existingReview가 있거나 비로그인이면 확인 요청 안 함", async () => {
    renderHook(() => useReviewWrite(3, { id: 1, rating: 5, title: "t", content: "c", image_urls: [] }));
    (useAuth as jest.Mock).mockReturnValue({ user: null, accessToken: null, refreshAccessToken });
    renderHook(() => useReviewWrite(3));
    await flush();
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("별점 0·빈 내용이면 막음", async () => {
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    const { result } = renderHook(() => useReviewWrite(3, { id: 1, rating: 0, title: null, content: "", image_urls: [] }));
    const ok = jest.fn();
    await act(async () => result.current.submit(ok));
    act(() => result.current.setRating(3));
    act(() => result.current.setContent("   "));
    await act(async () => result.current.submit(ok));
    expect(alert.mock.calls.map((c) => c[0])).toEqual(["별점 필요", "내용 필요"]);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(ok).not.toHaveBeenCalled();
  });
  it("새로 쓰기 성공: POST·토큰·다듬은 내용, 빈 제목은 빠짐", async () => {
    fetchMock.mockResolvedValueOnce(res(200, { reviews: [] })).mockResolvedValueOnce(res(201));
    const { result } = renderHook(() => useReviewWrite(3));
    await flush();
    act(() => result.current.setRating(5));
    act(() => result.current.setContent("  맛있어요 "));
    act(() => result.current.setTitle("  "));
    const ok = jest.fn();
    await act(async () => result.current.submit(ok));
    const [url, init] = fetchMock.mock.calls[1];
    expect(url).toBe("https://api.test/places/3/reviews");
    expect(init.method).toBe("POST");
    expect(init.headers.Authorization).toBe("Bearer tok");
    expect(JSON.parse(init.body)).toEqual({ user_id: 7, rating: 5, content: "맛있어요", image_urls: [] });
    expect(ok).toHaveBeenCalled();
    expect(result.current.loading).toBe(false);
  });
  it("고치기는 PATCH, http 사진은 다시 안 올리고 로컬 사진만 올림", async () => {
    (uploadPhoto as jest.Mock).mockResolvedValue("u7/review/a.jpg");
    fetchMock.mockResolvedValue(res(200));
    const { result } = renderHook(() =>
      useReviewWrite(3, { id: 11, rating: 4, title: "t", content: "c", image_urls: ["https://x/1.jpg", "file://a.jpg"] })
    );
    await act(async () => result.current.submit(jest.fn()));
    expect(uploadPhoto).toHaveBeenCalledTimes(1);
    expect((uploadPhoto as jest.Mock).mock.calls[0][0]).toBe("file://a.jpg");
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.test/places/3/reviews/11");
    expect(init.method).toBe("PATCH");
    expect(JSON.parse(init.body).image_urls).toEqual(["https://x/1.jpg", "u7/review/a.jpg"]);
  });
  it("저장 실패 후 다시 누르면 이미 올린 사진은 재사용", async () => {
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    (uploadPhoto as jest.Mock).mockResolvedValue("u7/review/a.jpg");
    fetchMock.mockResolvedValueOnce(res(500, {})).mockResolvedValueOnce(res(200));
    const { result } = renderHook(() => useReviewWrite(3, { id: 11, rating: 4, title: null, content: "c", image_urls: ["file://a.jpg"] }));
    await act(async () => result.current.submit(jest.fn()));
    expect(alert.mock.calls[0]).toEqual(["오류", "리뷰를 고치지 못했어요."]);
    const ok = jest.fn();
    await act(async () => result.current.submit(ok));
    expect(uploadPhoto).toHaveBeenCalledTimes(1);
    expect(ok).toHaveBeenCalled();
  });
  it("서버 { error } 한국어 문구를 그대로 보여 줌(409)", async () => {
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    fetchMock.mockResolvedValueOnce(res(200, { reviews: [] })).mockResolvedValueOnce(res(409, { error: "이미 이 장소에 리뷰를 작성하셨습니다" }));
    const { result } = renderHook(() => useReviewWrite(3));
    await flush();
    act(() => result.current.setRating(3));
    act(() => result.current.setContent("x"));
    await act(async () => result.current.submit(jest.fn()));
    expect(alert.mock.calls[0]).toEqual(["오류", "이미 이 장소에 리뷰를 작성하셨습니다"]);
  });
  it("401이고 새 토큰을 못 얻으면 로그인 만료 안내", async () => {
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    fetchMock.mockResolvedValue(res(401));
    const { result } = renderHook(() => useReviewWrite(3, { id: 11, rating: 4, title: null, content: "c", image_urls: [] }));
    await act(async () => result.current.submit(jest.fn()));
    expect(refreshAccessToken).toHaveBeenCalled();
    expect(alert.mock.calls[0]).toEqual(["오류", "로그인이 만료됐어요. 다시 로그인해주세요."]);
  });
  it("저장 중 연타는 한 번만 보냄", async () => {
    let resolve!: (v: any) => void;
    fetchMock.mockReturnValue(new Promise((r) => (resolve = r)));
    const { result } = renderHook(() => useReviewWrite(3, { id: 11, rating: 4, title: null, content: "c", image_urls: [] }));
    await act(async () => {
      result.current.submit(jest.fn());
      result.current.submit(jest.fn());
    });
    expect(result.current.loading).toBe(true);
    await act(async () => resolve(res(200)));
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it("저장 중 떠나면 늦은 성공·실패 모두 무시", async () => {
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    let resolve!: (v: any) => void;
    fetchMock.mockReturnValue(new Promise((r) => (resolve = r)));
    const ok = jest.fn();
    const { result, unmount } = renderHook(() => useReviewWrite(3, { id: 11, rating: 4, title: null, content: "c", image_urls: [] }));
    await act(async () => {
      result.current.submit(ok);
    });
    unmount();
    await act(async () => resolve(res(500)));
    expect(ok).not.toHaveBeenCalled();
    expect(alert).not.toHaveBeenCalled();
  });
  it("사진: 남은 칸만큼만 고르게, 중복 제외, 10장이면 열지 않음, 빼기", async () => {
    const ten = Array.from({ length: 9 }, (_, i) => `file://${i}.jpg`);
    const { result } = renderHook(() => useReviewWrite(3, { id: 1, rating: 1, title: null, content: "c", image_urls: ten }));
    (ImagePicker.launchImageLibraryAsync as jest.Mock).mockResolvedValue({ canceled: false, assets: [{ uri: "file://0.jpg" }, { uri: "file://new.jpg" }] });
    await act(async () => result.current.pickImages());
    expect((ImagePicker.launchImageLibraryAsync as jest.Mock).mock.calls[0][0].selectionLimit).toBe(1);
    expect(result.current.images).toHaveLength(10);
    expect(result.current.images[9]).toBe("file://new.jpg");
    await act(async () => result.current.pickImages());
    expect(ImagePicker.launchImageLibraryAsync).toHaveBeenCalledTimes(1);
    act(() => result.current.removeImage("file://new.jpg"));
    expect(result.current.images).toHaveLength(9);
    expect(result.current.maxImages).toBe(10);
  });
});

describe("SnapSheet", () => {
  const sheetStyle = (r: ReturnType<typeof render>) => {
    const node = r.UNSAFE_getAllByType(Animated.View)[0];
    const flat = Object.assign({}, ...[node.props.style].flat(Infinity).filter(Boolean));
    return flat;
  };

  it("높이 h × high로 시트 높이, 헤더·내용을 그림", () => {
    const r = render(
      <SnapSheet h={1000} header={<Text>헤더</Text>}>
        <Text>내용</Text>
      </SnapSheet>
    );
    expect(r.getByText("헤더")).toBeTruthy();
    expect(r.getByText("내용")).toBeTruthy();
    expect(sheetStyle(r).height).toBe(850);
  });
  it("높이를 재기 전(h=0)에도 그려짐(높이 0)", () => {
    const r = render(
      <SnapSheet h={0}>
        <Text>내용</Text>
      </SnapSheet>
    );
    expect(sheetStyle(r).height).toBe(0);
    r.rerender(
      <SnapSheet h={800} high={0.5}>
        <Text>내용</Text>
      </SnapSheet>
    );
    expect(sheetStyle(r).height).toBe(400);
  });
  it("level을 바꾸면 그 단계로 spring", () => {
    const spring = jest.spyOn(Animated, "spring").mockReturnValue({ start: jest.fn() } as any);
    const r = render(
      <SnapSheet h={1000} level={1}>
        <Text>x</Text>
      </SnapSheet>
    );
    r.rerender(
      <SnapSheet h={1000} level={2}>
        <Text>x</Text>
      </SnapSheet>
    );
    const vals = spring.mock.calls.map((c) => (c[1] as any).toValue);
    // 중간 = 850-450 = 400, 내림 = 850-160 = 690
    expect(vals).toEqual([400, 690]);
  });
});

describe("ErrorBoundary", () => {
  let shouldThrow = true;
  const Boom = () => {
    if (shouldThrow) throw new Error("boom");
    return <Text>정상 화면</Text>;
  };

  it("오류가 없으면 자식을 그대로", () => {
    const r = render(
      <ErrorBoundary>
        <Text>안녕</Text>
      </ErrorBoundary>
    );
    expect(r.getByText("안녕")).toBeTruthy();
  });
  it("자식이 던지면 복구 화면, 다시 시도하면 자식을 다시 그림", () => {
    jest.spyOn(console, "error").mockImplementation(() => {});
    shouldThrow = true;
    const r = render(
      <ErrorBoundary>
        <Boom />
      </ErrorBoundary>
    );
    expect(r.getByText("문제가 생겼어요")).toBeTruthy();
    expect(console.error).toHaveBeenCalledWith("ErrorBoundary caught an error", expect.any(Error));
    shouldThrow = false;
    fireEvent.press(r.getByText("다시 시도"));
    expect(r.getByText("정상 화면")).toBeTruthy();
  });
  it("다시 시도해도 또 던지면 다시 복구 화면", () => {
    jest.spyOn(console, "error").mockImplementation(() => {});
    shouldThrow = true;
    const r = render(
      <ErrorBoundary>
        <Boom />
      </ErrorBoundary>
    );
    fireEvent.press(r.getByText("다시 시도"));
    expect(r.getByText("문제가 생겼어요")).toBeTruthy();
  });
});
