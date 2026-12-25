// 사진 업로드 응답 → 저장 값·그릴 수 있는 주소·서명 주소 걸러내기(utils/uploadedPhoto) — 순수 함수.
// 비공개 버킷이면 path만, 옛 응답이면 공개 주소 조립, 서명 주소는 저장 전에 빈 칸. 2026-12-25 오토파일럿(tests-screens-48)
import { isDrawableUri, isSignedPhotoUrl, storedPhotoValue, stripSignedPhotos } from "@/utils/uploadedPhoto";

const PUB = "https://wwmdmngncknalzfcpejn.supabase.co/storage/v1/object/public";
const SIGNED = "https://x.supabase.co/storage/v1/object/sign/user-photos/u1/a.jpg?token=t";

describe("storedPhotoValue", () => {
  test("새 비공개 버킷(bucket이 옛 버킷과 다름)이면 path만(앞뒤 공백 잘라)", () => {
    expect(storedPhotoValue({ path: "  u1/post/a.jpg ", bucket: "user-photos" }, "post-images")).toBe("u1/post/a.jpg");
  });

  test("bucket이 없으면 옛 공개 주소를 조립", () => {
    expect(storedPhotoValue({ path: "u1/a.jpg" }, "profile-images")).toBe(`${PUB}/profile-images/u1/a.jpg`);
  });

  test("bucket이 옛 버킷과 같거나 빈 글자·문자열 아님이면 공개 주소", () => {
    expect(storedPhotoValue({ path: "p.jpg", bucket: "post-images" }, "post-images")).toBe(`${PUB}/post-images/p.jpg`);
    expect(storedPhotoValue({ path: "p.jpg", bucket: "" }, "post-images")).toBe(`${PUB}/post-images/p.jpg`);
    expect(storedPhotoValue({ path: "p.jpg", bucket: 3 }, "post-images")).toBe(`${PUB}/post-images/p.jpg`);
  });

  test("path가 없거나 공백·문자열 아님이면 한국어 오류", () => {
    for (const res of [{}, { path: "   " }, { path: 12 }, { path: null }]) {
      expect(() => storedPhotoValue(res, "post-images")).toThrow("사진을 올리지 못했어요. 잠시 후 다시 해 주세요.");
    }
  });

  test("현재 동작 고정: path가 '/'로 시작하면 공개 주소에 '//'가 생김(앞 슬래시를 안 지움)", () => {
    expect(storedPhotoValue({ path: "/u1/a.jpg" }, "post-images")).toBe(`${PUB}/post-images//u1/a.jpg`);
  });
});

describe("isDrawableUri", () => {
  test("스킴이 있는 주소만 그릴 수 있음(https·file·content·data, 앞 공백 허용)", () => {
    for (const u of ["https://a/b.jpg", "file:///x.jpg", "content://media/1", "data:image/png;base64,AA", "  http://a"]) {
      expect(isDrawableUri(u)).toBe(true);
    }
  });

  test("저장 경로·빈 값·null·undefined는 못 그림", () => {
    for (const u of ["u1/post/a.jpg", "", "   ", null, undefined]) expect(isDrawableUri(u)).toBe(false);
  });

  test("현재 동작 고정: 'abc:def'처럼 콜론이 들어간 경로도 스킴으로 보고 그릴 수 있다고 함", () => {
    expect(isDrawableUri("u1:photo.jpg")).toBe(true);
  });
});

describe("isSignedPhotoUrl", () => {
  test("/storage/v1/object/sign/ 이 들어가면 서명 주소", () => {
    expect(isSignedPhotoUrl(SIGNED)).toBe(true);
    expect(isSignedPhotoUrl(`${PUB}/post-images/a.jpg`)).toBe(false);
    expect(isSignedPhotoUrl(null)).toBe(false);
    expect(isSignedPhotoUrl(undefined)).toBe(false);
  });

  test("현재 동작 고정: 호스트는 보지 않음(아무 도메인이든 경로만 맞으면 서명 주소)", () => {
    expect(isSignedPhotoUrl("https://evil.example/storage/v1/object/sign/a")).toBe(true);
  });
});

describe("stripSignedPhotos", () => {
  test("image_urls 서명 주소만 빈 칸, 칸 수·공개 주소 유지", () => {
    const out = stripSignedPhotos([{ image_urls: [SIGNED, `${PUB}/post-images/a.jpg`] }]);
    expect(out[0].image_urls).toEqual(["", `${PUB}/post-images/a.jpg`]);
  });

  test("profile_image_url·place_reviews[].image_urls도 걸러냄, 다른 필드 유지", () => {
    const post = { id: 1, profile_image_url: SIGNED, place_thumbnail_url: SIGNED, place_reviews: [{ id: 9, image_urls: [SIGNED] }] };
    const [out] = stripSignedPhotos([post]);
    expect(out.profile_image_url).toBe("");
    expect(out.place_reviews).toEqual([{ id: 9, image_urls: [""] }]);
    // 장소 사진은 만료가 없다고 보고 그대로 둠
    expect((out as any).place_thumbnail_url).toBe(SIGNED);
    expect((out as any).id).toBe(1);
  });

  test("원본은 바꾸지 않음(새 객체)", () => {
    const post = { image_urls: [SIGNED] };
    const [out] = stripSignedPhotos([post]);
    expect(out).not.toBe(post);
    expect(post.image_urls).toEqual([SIGNED]);
  });

  test("없는 필드는 새로 만들지 않음, null·문자열 원소는 그대로 통과", () => {
    const out = stripSignedPhotos([{ title: "x" } as any, null as any, "s" as any]);
    expect(out[0]).toEqual({ title: "x" });
    expect("image_urls" in out[0]).toBe(false);
    expect(out[1]).toBeNull();
    expect(out[2]).toBe("s");
  });

  test("현재 동작 고정: image_urls가 배열이 아닌 서명 주소 문자열 하나면 걸러지지 않고 남음", () => {
    const [out] = stripSignedPhotos([{ image_urls: SIGNED }]);
    expect(out.image_urls).toBe(SIGNED);
  });

  test("place_reviews 원소가 null이면 그대로, image_urls가 없으면 undefined 키가 생김", () => {
    const [out] = stripSignedPhotos([{ place_reviews: [null, { id: 2 }] }]);
    expect((out.place_reviews as any[])[0]).toBeNull();
    expect((out.place_reviews as any[])[1]).toEqual({ id: 2, image_urls: undefined });
  });
});
