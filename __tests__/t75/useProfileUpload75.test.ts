// 75차: uploadProfileImage — uploadPhoto에 넘기는 설정, send가 토큰을 붙이는지, 실패 전파
import AsyncStorage from "@react-native-async-storage/async-storage";

const mockUploadPhoto = jest.fn();
jest.mock("@/utils/uploadPhoto", () => ({ uploadPhoto: (...a: unknown[]) => mockUploadPhoto(...a) }));

import { uploadProfileImage } from "@/screens/settings/hooks/useProfileUpload";

type Opts = {
  uploadUrlEndpoint: string;
  body: { filename: string };
  legacyBucket: string;
  send: (url: string, init: { method?: string; headers?: Record<string, string> }) => Promise<unknown>;
  messages: { presignFailed: (s: number) => string; putFailed: (s: number) => string };
};

const mockFetch = jest.fn();
(global as unknown as { fetch: jest.Mock }).fetch = mockFetch;

beforeEach(async () => {
  mockUploadPhoto.mockReset();
  mockFetch.mockReset().mockResolvedValue({ ok: true });
  await AsyncStorage.clear();
  jest.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => (console.error as jest.Mock).mockRestore());

describe("uploadProfileImage", () => {
  it("업로드 주소·파일 이름·옛 버킷·오류 문구를 넘기고 결과를 돌려줌", async () => {
    jest.spyOn(Date, "now").mockReturnValue(1234);
    mockUploadPhoto.mockResolvedValue("profiles/u.jpg");
    await expect(uploadProfileImage(42, "file:///a.jpg")).resolves.toBe("profiles/u.jpg");
    const [uri, opts] = mockUploadPhoto.mock.calls[0] as [string, Opts];
    expect(uri).toBe("file:///a.jpg");
    expect(opts.uploadUrlEndpoint).toBe("https://api.test/profiles/upload-url");
    expect(opts.body).toEqual({ filename: "profile_42_1234.jpg" });
    expect(opts.legacyBucket).toBe("profile-images");
    expect(opts.messages.presignFailed(500)).toBe("업로드 URL 발급 실패: 500");
    expect(opts.messages.putFailed(403)).toBe("이미지 업로드 실패: 403");
    (Date.now as jest.Mock).mockRestore();
  });

  it("토큰이 있으면 send가 Authorization을 붙이고 기존 헤더를 지킴", async () => {
    await AsyncStorage.setItem("accessToken", "tok");
    mockUploadPhoto.mockImplementation(async (_u: string, o: Opts) => {
      await o.send("https://up", { method: "POST", headers: { "Content-Type": "application/json" } });
      return "p";
    });
    await uploadProfileImage(1, "u");
    expect(mockFetch).toHaveBeenCalledWith("https://up", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer tok" },
    });
  });

  it("토큰이 없으면 Authorization 없이 보냄", async () => {
    mockUploadPhoto.mockImplementation(async (_u: string, o: Opts) => {
      await o.send("https://up", { headers: { A: "1" } });
      return "p";
    });
    await uploadProfileImage(1, "u");
    expect(mockFetch.mock.calls[0][1].headers).toEqual({ A: "1" });
  });

  it("토큰 읽기가 실패해도 업로드는 진행(토큰 없이)", async () => {
    jest.spyOn(AsyncStorage, "getItem").mockRejectedValueOnce(new Error("io"));
    mockUploadPhoto.mockImplementation(async (_u: string, o: Opts) => {
      await o.send("https://up", {});
      return "p";
    });
    await expect(uploadProfileImage(1, "u")).resolves.toBe("p");
    expect(mockFetch.mock.calls[0][1].headers).toEqual({});
  });

  it("업로드 실패는 기록하고 그대로 던짐", async () => {
    const err = new Error("이미지 업로드 실패: 500");
    mockUploadPhoto.mockRejectedValue(err);
    await expect(uploadProfileImage(1, "u")).rejects.toBe(err);
    expect(console.error).toHaveBeenCalledWith("프로필 이미지 업로드 실패", err);
  });
});
