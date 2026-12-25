// 화면 테스트 57차 — 사진 주소 거르기(photoUrl·imgSrc)와 위키미디어 출처(commonsCredit·withPlaceImage),
// 장소 상세 길찾기·공유·주소 복사(placeActions). 2026-12-25 오토파일럿(tests-screens-57)
import { Share, Clipboard } from "react-native";
import { photoUrl, imgSrc } from "@/utils/photoUrl";
import { commonsCredit, withPlaceImage } from "@/utils/placeImage";

const mockOpenLink = jest.fn();
jest.mock("@/utils/openLink", () => ({ openLink: (u: string) => mockOpenLink(u) }));
import { openDirections, sharePlace, copyAddress, hasCoords } from "@/screens/search/utils/placeActions";

describe("photoUrl", () => {
  it("https 주소는 앞뒤 공백만 걷고 그대로", () => {
    expect(photoUrl("  https://example.com/a.jpg ")).toBe("https://example.com/a.jpg");
  });
  it("비었거나 null·undefined·'null' 문자열은 사진 없음", () => {
    expect(photoUrl("")).toBeNull();
    expect(photoUrl(null)).toBeNull();
    expect(photoUrl(undefined)).toBeNull();
    expect(photoUrl("null")).toBeNull();
  });
  it("http(안드로이드 cleartext 차단)·상대경로·호스트 없음은 사진 없음", () => {
    expect(photoUrl("http://example.com/a.jpg")).toBeNull();
    expect(photoUrl("/images/a.jpg")).toBeNull();
    expect(photoUrl("https:///a.jpg")).toBeNull();
  });
  it("테스트 더미 dummy.image와 그 하위 도메인은 사진 없음(대소문자 무시)", () => {
    expect(photoUrl("https://dummy.image/place_1.jpg")).toBeNull();
    expect(photoUrl("https://cdn.DUMMY.image/place_1.jpg")).toBeNull();
    expect(photoUrl("https://dummy.image:443/x.jpg")).toBeNull();
  });
  it("dummy.image로 끝나지만 다른 도메인(notdummy.image)은 통과", () => {
    expect(photoUrl("https://notdummy.image/a.jpg")).toBe("https://notdummy.image/a.jpg");
  });
  it("대문자 HTTPS도 사진으로 봄", () => {
    expect(photoUrl("HTTPS://example.com/a.jpg")).toBe("HTTPS://example.com/a.jpg");
  });
});

describe("imgSrc", () => {
  it("위키미디어(commons·upload)는 User-Agent를 붙임", () => {
    const a = imgSrc("https://upload.wikimedia.org/x.jpg");
    const b = imgSrc("https://commons.wikimedia.org/wiki/Special:FilePath/x.jpg");
    expect(a.headers?.["User-Agent"]).toMatch(/^niru\/1\.0 /);
    expect(b.headers).toBeDefined();
  });
  it("다른 주소는 uri만", () => {
    expect(imgSrc("https://example.com/x.jpg")).toEqual({ uri: "https://example.com/x.jpg" });
    // 비슷한 이름의 다른 도메인은 붙이지 않음
    expect(imgSrc("https://wikimedia.org.evil.com/x.jpg").headers).toBeUndefined();
  });
});

describe("commonsCredit / withPlaceImage", () => {
  const url = "https://commons.wikimedia.org/wiki/Special:FilePath/Bridgestone_Museum.jpg";
  it("공용 FilePath 주소 → 표의 작가·라이선스·파일 페이지", () => {
    expect(commonsCredit(url)).toEqual({
      author: "david.orban",
      license: "CC BY 2.0",
      pageUrl: "https://commons.wikimedia.org/wiki/File:Bridgestone_Museum.jpg",
    });
  });
  it("쿼리(?width=)가 붙어도 파일명만 봄", () => {
    expect(commonsCredit(`${url}?width=800`)?.author).toBe("david.orban");
  });
  it("표에 없는 파일·다른 주소·깨진 % 인코딩·빈 값은 null", () => {
    expect(commonsCredit("https://commons.wikimedia.org/wiki/Special:FilePath/없는_파일.jpg")).toBeNull();
    expect(commonsCredit("https://example.com/Bridgestone_Museum.jpg")).toBeNull();
    expect(commonsCredit("https://commons.wikimedia.org/wiki/Special:FilePath/%E0%A4%A.jpg")).toBeNull();
    expect(commonsCredit(null)).toBeNull();
    expect(commonsCredit(undefined)).toBeNull();
  });
  it("withPlaceImage — 출처가 있으면 photo_credit을 붙인 새 객체, 없으면 같은 객체", () => {
    const p = { id: 1, thumbnail_url: url };
    const out = withPlaceImage(p);
    expect(out).not.toBe(p);
    expect(out.photo_credit?.license).toBe("CC BY 2.0");
    const q = { id: 2, thumbnail_url: "https://example.com/a.jpg" };
    expect(withPlaceImage(q)).toBe(q);
    const r = { id: 3, thumbnail_url: null };
    expect(withPlaceImage(r)).toBe(r);
  });
});

describe("placeActions", () => {
  const base = { id: 1, name: "浅草寺", name_ko: "센소지", address: "東京都台東区浅草2-3-1", latitude: 35.71, longitude: 139.79 } as any;
  beforeEach(() => mockOpenLink.mockReset());

  it("길찾기 — 좌표가 있으면 좌표로", () => {
    openDirections(base);
    expect(mockOpenLink).toHaveBeenCalledWith("https://www.google.com/maps/dir/?api=1&destination=35.71,139.79");
  });
  it("길찾기 — 좌표가 없으면 이름+주소를 인코딩해서, 주소도 없으면 이름만", () => {
    openDirections({ ...base, latitude: null, longitude: null });
    expect(mockOpenLink).toHaveBeenLastCalledWith(
      `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent("浅草寺 東京都台東区浅草2-3-1")}`
    );
    openDirections({ ...base, latitude: null, longitude: null, address: null });
    expect(mockOpenLink).toHaveBeenLastCalledWith(`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent("浅草寺")}`);
  });
  it("길찾기 — 위도 0도 좌표로 봄(null만 없음)", () => {
    openDirections({ ...base, latitude: 0, longitude: 0 });
    expect(mockOpenLink).toHaveBeenCalledWith("https://www.google.com/maps/dir/?api=1&destination=0,0");
  });
  it("공유 — 한국어 이름 먼저, 주소 원문, 지도 링크", () => {
    const share = jest.spyOn(Share, "share").mockResolvedValue({ action: "sharedAction" } as any);
    sharePlace(base);
    expect(share).toHaveBeenCalledWith({
      message: "센소지\n東京都台東区浅草2-3-1\nhttps://www.google.com/maps/search/?api=1&query=35.71,139.79",
    });
    share.mockRestore();
  });
  it("공유 — 한국어 이름·좌표·주소가 없으면 빈 줄 없이 원래 이름만", () => {
    const share = jest.spyOn(Share, "share").mockResolvedValue({ action: "sharedAction" } as any);
    sharePlace({ ...base, name_ko: null, address: null, latitude: null, longitude: null });
    expect(share).toHaveBeenCalledWith({ message: "浅草寺" });
    share.mockRestore();
  });
  it("공유 — 취소·실패(거부된 Promise)는 삼킴", async () => {
    const share = jest.spyOn(Share, "share").mockRejectedValue(new Error("cancel"));
    expect(() => sharePlace(base)).not.toThrow();
    await Promise.resolve();
    share.mockRestore();
  });
  it("주소 복사 — 주소, 없으면 이름", () => {
    const set = jest.spyOn(Clipboard, "setString").mockImplementation(() => {});
    copyAddress(base);
    expect(set).toHaveBeenLastCalledWith("東京都台東区浅草2-3-1");
    copyAddress({ ...base, address: "" });
    expect(set).toHaveBeenLastCalledWith("浅草寺");
    set.mockRestore();
  });
  it("hasCoords — 둘 다 있어야 true", () => {
    expect(hasCoords(base)).toBe(true);
    expect(hasCoords({ ...base, longitude: null })).toBe(false);
    expect(hasCoords({ ...base, latitude: undefined })).toBe(false);
  });
});
