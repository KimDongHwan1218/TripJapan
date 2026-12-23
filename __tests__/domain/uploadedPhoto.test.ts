// 사진 업로드 응답 → 저장 값(utils/uploadedPhoto, 사진 접근 7절 ③)
import { storedPhotoValue, isDrawableUri } from "@/utils/uploadedPhoto";
import { realProfileImage } from "@/constants/profile";

describe("storedPhotoValue", () => {
  test("새 서버(bucket: user-photos)면 경로만 저장", () => {
    expect(storedPhotoValue({ url: "x", path: "u3/post/abc.jpg", bucket: "user-photos" } as any, "post-images")).toBe("u3/post/abc.jpg");
    expect(storedPhotoValue({ path: "u3/profile/abc.jpg", bucket: "user-photos" }, "profile-images")).toBe("u3/profile/abc.jpg");
  });

  test("bucket 없는 옛 서버 응답이면 예전처럼 공개 주소를 조립", () => {
    expect(storedPhotoValue({ path: "post_1.jpg" }, "post-images")).toBe(
      "https://wwmdmngncknalzfcpejn.supabase.co/storage/v1/object/public/post-images/post_1.jpg"
    );
    // 토큰 없는 프로필 요청 → 서버가 옛 공개 버킷을 줌(bucket이 같거나 없음)
    expect(storedPhotoValue({ path: "profiles/p_1.jpg", bucket: "profile-images" }, "profile-images")).toBe(
      "https://wwmdmngncknalzfcpejn.supabase.co/storage/v1/object/public/profile-images/profiles/p_1.jpg"
    );
  });

  test("path가 없으면 사용자용 문구로 실패(없는 파일 주소를 저장하지 않음)", () => {
    expect(() => storedPhotoValue({ bucket: "user-photos" }, "post-images")).toThrow("사진을 올리지 못했어요");
  });
});

describe("그릴 수 있는 값", () => {
  test("경로는 못 그림, 주소·로컬 파일은 그림", () => {
    expect(isDrawableUri("u3/post/abc.jpg")).toBe(false);
    expect(isDrawableUri("https://a.supabase.co/x.jpg")).toBe(true);
    expect(isDrawableUri("file:///data/x.jpg")).toBe(true);
    expect(isDrawableUri(null)).toBe(false);
  });

  test("realProfileImage는 경로를 기본 그림(null)으로", () => {
    expect(realProfileImage("u3/profile/abc.jpg")).toBeNull();
    expect(realProfileImage("https://a.supabase.co/storage/v1/object/sign/user-photos/u3/profile/abc.jpg?token=t")).not.toBeNull();
  });
});
