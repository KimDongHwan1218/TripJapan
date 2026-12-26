// 사진 한 장 올리기(utils/uploadPhoto) — 업로드 주소 받기 실패·PUT 실패·성공
import { uploadPhoto, UPLOAD_FAILED_MESSAGE, UPLOAD_TIMEOUT_MS, type SendFn } from "@/utils/uploadPhoto";

function res(status: number, json?: unknown): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => json,
    blob: async () => ({ size: 3 }),
  } as unknown as Response;
}

const realFetch = global.fetch;
let fetchMock: jest.Mock;

beforeEach(() => {
  fetchMock = jest.fn();
  global.fetch = fetchMock as unknown as typeof fetch;
});
afterAll(() => {
  global.fetch = realFetch;
});

const base = { uploadUrlEndpoint: "https://api.test/community/upload-url", body: { filename: "a.jpg", kind: "post" }, legacyBucket: "post-images" as const };

describe("uploadPhoto", () => {
  test("업로드 주소 요청이 실패하면 기본 문구, PUT은 하지 않음", async () => {
    const send = jest.fn<ReturnType<SendFn>, Parameters<SendFn>>(async () => res(401));
    await expect(uploadPhoto("file:///a.jpg", { ...base, send })).rejects.toThrow(UPLOAD_FAILED_MESSAGE);
    expect(fetchMock).not.toHaveBeenCalled();
    // 요청 모양: POST + JSON 본문
    const [url, init] = send.mock.calls[0];
    expect(url).toBe(base.uploadUrlEndpoint);
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body as string)).toEqual(base.body);
  });

  test("업로드 주소 실패 문구를 인자로 바꿀 수 있음(프로필)", async () => {
    const send = jest.fn(async () => res(500));
    await expect(
      uploadPhoto("file:///a.jpg", { ...base, send, messages: { presignFailed: (s) => `업로드 URL 발급 실패: ${s}` } })
    ).rejects.toThrow("업로드 URL 발급 실패: 500");
  });

  test("응답은 성공인데 주소가 없으면 기본 문구", async () => {
    const send = jest.fn(async () => res(200, { path: "x.jpg" }));
    await expect(uploadPhoto("file:///a.jpg", { ...base, send })).rejects.toThrow(UPLOAD_FAILED_MESSAGE);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("PUT이 실패하면 기본 문구 또는 인자로 준 문구", async () => {
    const send = jest.fn(async () => res(200, { url: "https://storage.test/put", path: "u1/post/a.jpg", bucket: "user-photos" }));
    fetchMock.mockImplementation(async (url: string) => (url === "file:///a.jpg" ? res(200) : res(403)));
    await expect(uploadPhoto("file:///a.jpg", { ...base, send })).rejects.toThrow(UPLOAD_FAILED_MESSAGE);
    await expect(
      uploadPhoto("file:///a.jpg", { ...base, send, messages: { putFailed: () => "이미지 업로드 실패" } })
    ).rejects.toThrow("이미지 업로드 실패");
  });

  test("성공: 받은 주소로 jpeg PUT, 새 서버면 경로만 돌려줌", async () => {
    const send = jest.fn(async () => res(200, { url: "https://storage.test/put", path: "u1/post/a.jpg", bucket: "user-photos" }));
    fetchMock.mockImplementation(async () => res(200));
    await expect(uploadPhoto("file:///a.jpg", { ...base, send })).resolves.toBe("u1/post/a.jpg");
    expect(fetchMock).toHaveBeenNthCalledWith(1, "file:///a.jpg");
    const [putUrl, putInit] = fetchMock.mock.calls[1];
    expect(putUrl).toBe("https://storage.test/put");
    expect(putInit).toMatchObject({ method: "PUT", headers: { "Content-Type": "image/jpeg" }, body: { size: 3 } });
  });

  test("성공: bucket 없는 옛 서버면 옛 공개 버킷 주소", async () => {
    const send = jest.fn(async () => res(200, { url: "https://storage.test/put", path: "profiles/p.jpg" }));
    fetchMock.mockImplementation(async () => res(200));
    await expect(uploadPhoto("file:///a.jpg", { ...base, send, legacyBucket: "profile-images" })).resolves.toBe(
      "https://wwmdmngncknalzfcpejn.supabase.co/storage/v1/object/public/profile-images/profiles/p.jpg"
    );
  });

  test("PUT이 응답 없이 멈추면 시간 제한 뒤 안내 문구로 끝남(영영 '올리는 중' 아님)", async () => {
    jest.useFakeTimers();
    try {
      const send = jest.fn(async () => res(200, { url: "https://storage.test/put", path: "u1/post/a.jpg", bucket: "user-photos" }));
      fetchMock.mockImplementation((url: string, init?: RequestInit) =>
        url === "file:///a.jpg"
          ? Promise.resolve(res(200))
          : new Promise((_, reject) => init?.signal?.addEventListener("abort", () => reject(new Error("Aborted"))))
      );
      const p = uploadPhoto("file:///a.jpg", { ...base, send });
      const settled = expect(p).rejects.toThrow(UPLOAD_FAILED_MESSAGE);
      await jest.advanceTimersByTimeAsync(UPLOAD_TIMEOUT_MS);
      await settled;
    } finally {
      jest.useRealTimers();
    }
  });
});
