// 사진 업로드 응답 → 저장 값(utils/uploadedPhoto, 사진 접근 7절 ③)
import { storedPhotoValue, isDrawableUri, isSignedPhotoUrl, stripSignedPhotos } from "@/utils/uploadedPhoto";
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

// 니루톡 글 목록 기기 저장본(사용자 #354 선택 ①) — 만료될 서명 주소만 빈 칸으로
describe("stripSignedPhotos", () => {
  const SIGNED = "https://a.supabase.co/storage/v1/object/sign/user-photos/u3/post/abc.jpg?token=t";
  const PUBLIC = "https://a.supabase.co/storage/v1/object/public/post-images/post_1.jpg";

  test("isSignedPhotoUrl: sign 주소만 참", () => {
    expect(isSignedPhotoUrl(SIGNED)).toBe(true);
    expect(isSignedPhotoUrl(PUBLIC)).toBe(false);
    expect(isSignedPhotoUrl(null)).toBe(false);
    expect(isSignedPhotoUrl("")).toBe(false);
  });

  test("글 사진·작성자 사진·여행후기 리뷰 사진의 서명 주소는 \"\", 칸 수와 공개 주소·장소 사진은 그대로", () => {
    const posts = [
      {
        id: 1,
        title: "t",
        image_urls: [SIGNED, PUBLIC],
        profile_image_url: SIGNED,
        place_reviews: [{ id: 9, image_urls: [SIGNED], place_thumbnail_url: PUBLIC }],
      },
      { id: 2, image_urls: [], profile_image_url: PUBLIC },
    ];
    const out = stripSignedPhotos(posts);
    expect(out[0].image_urls).toEqual(["", PUBLIC]);
    expect(out[0].profile_image_url).toBe("");
    expect(out[0].place_reviews).toEqual([{ id: 9, image_urls: [""], place_thumbnail_url: PUBLIC }]);
    expect(out[0].title).toBe("t");
    expect(out[1]).toEqual(posts[1]);
    // 원본은 건드리지 않음(화면 상태의 글 목록은 서명 주소 그대로 써야 함)
    expect(posts[0].image_urls[0]).toBe(SIGNED);
    expect(isDrawableUri(out[0].image_urls[0])).toBe(false);
  });

  test("칸이 없거나 이상한 값이어도 깨지지 않음", () => {
    expect(stripSignedPhotos([{ id: 3 } as any])).toEqual([{ id: 3 }]);
    expect(stripSignedPhotos([{ image_urls: null, place_reviews: [null] } as any])).toEqual([{ image_urls: null, place_reviews: [null] }]);
  });
});
