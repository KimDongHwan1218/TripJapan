// 79차 — utils/photoUrl: 그려질 수 있는 사진 주소만 통과(photoUrl), 위키미디어만 User-Agent 붙이기(imgSrc)
import { photoUrl, imgSrc } from "@/utils/photoUrl";

describe("photoUrl — 사진 없음으로 보는 값", () => {
  it.each([
    ["undefined", undefined],
    ["null", null],
    ["빈 문자열", ""],
    ["공백만", "   "],
    ["'null' 문자열", "null"],
    ["http(cleartext 차단)", "http://example.com/a.jpg"],
    ["상대경로", "/images/a.jpg"],
    ["https://만", "https://"],
    ["슬래시 세 개", "https:///a.jpg"],
    ["data URI", "data:image/png;base64,AAAA"],
    ["file 주소", "file:///sdcard/a.jpg"],
  ])("%s → null", (_label, v) => {
    expect(photoUrl(v as string | null | undefined)).toBeNull();
  });

  it("테스트 더미 dummy.image → null", () => {
    expect(photoUrl("https://dummy.image/place_1.jpg")).toBeNull();
  });

  it("더미 호스트 대문자·하위 도메인·포트도 null", () => {
    expect(photoUrl("https://DUMMY.IMAGE/place_2.jpg")).toBeNull();
    expect(photoUrl("https://cdn.dummy.image/p.jpg")).toBeNull();
    expect(photoUrl("https://dummy.image:443/p.jpg")).toBeNull();
    expect(photoUrl("https://dummy.image?x=1")).toBeNull();
  });
});

describe("photoUrl — 통과하는 값", () => {
  it("정상 https 주소는 그대로", () => {
    const u = "https://upload.wikimedia.org/wikipedia/commons/a/ab/X.jpg";
    expect(photoUrl(u)).toBe(u);
  });

  it("앞뒤 공백은 잘라서 돌려준다", () => {
    expect(photoUrl("  https://a.com/x.jpg \n")).toBe("https://a.com/x.jpg");
  });

  it("스킴 대문자 HTTPS도 통과하고 원래 글자 그대로", () => {
    expect(photoUrl("HTTPS://a.com/x.jpg")).toBe("HTTPS://a.com/x.jpg");
  });

  it("더미 이름을 앞에 단 다른 도메인(dummy.image.example.com)은 통과 — 끝이 일치할 때만 거름", () => {
    expect(photoUrl("https://dummy.image.example.com/x.jpg")).toBe("https://dummy.image.example.com/x.jpg");
  });

  it("비슷한 이름(notdummy.image)은 통과 — '.dummy.image'로 끝나야 거름", () => {
    expect(photoUrl("https://notdummy.image/x.jpg")).toBe("https://notdummy.image/x.jpg");
  });

  it("(현재 동작) userinfo가 붙은 더미 주소 user@dummy.image는 거르지 못한다", () => {
    expect(photoUrl("https://user@dummy.image/x.jpg")).toBe("https://user@dummy.image/x.jpg");
  });
});

describe("imgSrc — 위키미디어만 User-Agent", () => {
  it("commons.wikimedia.org는 헤더를 붙인다", () => {
    const src = imgSrc("https://commons.wikimedia.org/wiki/Special:FilePath/A.jpg");
    expect(src.headers?.["User-Agent"]).toMatch(/^niru\/1\.0 \(https:\/\/github\.com\//);
  });

  it("upload.wikimedia.org도 헤더를 붙인다", () => {
    expect(imgSrc("https://upload.wikimedia.org/x.jpg").headers).toBeDefined();
  });

  it("다른 위키 도메인(ko.wikipedia.org)은 헤더 없음", () => {
    expect(imgSrc("https://ko.wikipedia.org/x.jpg")).toEqual({ uri: "https://ko.wikipedia.org/x.jpg" });
  });

  it("http 위키미디어는 헤더 없음(https만 일치)", () => {
    expect(imgSrc("http://commons.wikimedia.org/x.jpg").headers).toBeUndefined();
  });

  it("uri는 바꾸지 않는다", () => {
    const u = "https://upload.wikimedia.org/a b.jpg";
    expect(imgSrc(u).uri).toBe(u);
  });
});
