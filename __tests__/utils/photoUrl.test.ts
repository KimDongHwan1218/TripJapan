// 사진 주소 거르기(utils/photoUrl)와 위키미디어 출처(utils/placeImage) — 테스트 18차
import { imgSrc, photoUrl } from "@/utils/photoUrl";
import { commonsCredit, withPlaceImage } from "@/utils/placeImage";

describe("photoUrl", () => {
  it("https 주소는 앞뒤 공백만 떼고 그대로", () => {
    expect(photoUrl("  https://example.com/a.jpg ")).toBe("https://example.com/a.jpg");
    expect(photoUrl("HTTPS://Example.com/a.jpg")).toBe("HTTPS://Example.com/a.jpg");
  });

  it.each([undefined, null, "", "   ", "null", "http://example.com/a.jpg", "/rel/a.jpg", "u1/post/a.jpg", "https://", "https:///a.jpg", "file:///a.jpg"])(
    "그릴 수 없는 값 %p → null",
    (v) => expect(photoUrl(v as string | null | undefined)).toBeNull(),
  );

  it("테스트 더미 dummy.image와 그 하위 도메인은 사진 없음", () => {
    expect(photoUrl("https://dummy.image/place_1.jpg")).toBeNull();
    expect(photoUrl("https://DUMMY.image/place_1.jpg")).toBeNull();
    expect(photoUrl("https://cdn.dummy.image/x.jpg")).toBeNull();
    expect(photoUrl("https://dummy.image:443/x.jpg")).toBeNull();
    expect(photoUrl("https://dummy.image?x=1")).toBeNull();
  });

  it("이름만 비슷한 다른 도메인은 막지 않음", () => {
    expect(photoUrl("https://notdummy.image/x.jpg")).toBe("https://notdummy.image/x.jpg");
    expect(photoUrl("https://dummy.images.com/x.jpg")).toBe("https://dummy.images.com/x.jpg");
  });
});

describe("imgSrc", () => {
  it("위키미디어(commons·upload)에만 User-Agent 머리를 붙임", () => {
    const a = imgSrc("https://upload.wikimedia.org/a.jpg");
    expect(a.headers?.["User-Agent"]).toMatch(/^niru\//);
    expect(imgSrc("https://commons.wikimedia.org/wiki/Special:FilePath/A.jpg").headers).toBeDefined();
  });

  it("다른 주소·비슷한 이름 주소는 uri만", () => {
    expect(imgSrc("https://example.com/a.jpg")).toEqual({ uri: "https://example.com/a.jpg" });
    expect(imgSrc("https://en.wikimedia.org/a.jpg")).toEqual({ uri: "https://en.wikimedia.org/a.jpg" });
    expect(imgSrc("http://upload.wikimedia.org/a.jpg").headers).toBeUndefined();
  });
});

describe("commonsCredit / withPlaceImage", () => {
  const url = "https://commons.wikimedia.org/wiki/Special:FilePath/Bridgestone_Museum.jpg?width=800";

  it("공용 파일명(밑줄=공백)으로 작가·라이선스를 찾고 원본 페이지 주소를 만듦", () => {
    expect(commonsCredit(url)).toEqual({
      author: "david.orban",
      license: "CC BY 2.0",
      pageUrl: "https://commons.wikimedia.org/wiki/File:Bridgestone_Museum.jpg",
    });
  });

  it("퍼센트 인코딩된 파일명도 풀어서 찾음", () => {
    expect(commonsCredit("https://commons.wikimedia.org/wiki/Special:FilePath/Bridgestone%20Museum.jpg")?.author).toBe("david.orban");
  });

  it("표에 없는 파일·공용이 아닌 주소·빈 값·깨진 인코딩은 null", () => {
    expect(commonsCredit("https://commons.wikimedia.org/wiki/Special:FilePath/Not_In_Table_xyz.jpg")).toBeNull();
    expect(commonsCredit("https://example.com/Bridgestone_Museum.jpg")).toBeNull();
    expect(commonsCredit(null)).toBeNull();
    expect(commonsCredit(undefined)).toBeNull();
    expect(commonsCredit("https://commons.wikimedia.org/wiki/Special:FilePath/%E0%A4%A.jpg")).toBeNull();
  });

  it("공용 사진이면 photo_credit을 붙이고, 아니면 같은 객체 그대로", () => {
    const withCredit = withPlaceImage({ id: 1, thumbnail_url: url });
    expect(withCredit.photo_credit?.license).toBe("CC BY 2.0");
    expect(withCredit.id).toBe(1);
    const plain = { id: 2, thumbnail_url: "https://example.com/a.jpg" };
    expect(withPlaceImage(plain)).toBe(plain);
    const none = { id: 3, thumbnail_url: null };
    expect(withPlaceImage(none)).toBe(none);
  });
});
