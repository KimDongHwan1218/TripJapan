// 작은 상수·설정 모음 — 프로필 사진 판별(constants/profile), 종류 그림(categoryArt), 종류 이름(placeCategories),
// 달력 한국어(config/calendarLocale), 지도 스타일(config/mapStyle). 2026-12-25 오토파일럿(tests-screens-49)
import { realProfileImage } from "@/constants/profile";
import { CATEGORY_ART, categoryArt } from "@/constants/categoryArt";
import { PLACE_CATEGORY_LABEL } from "@/constants/placeCategories";
import { MAP_STYLE } from "@/config/mapStyle";

describe("realProfileImage", () => {
  test("빈 값·null·undefined는 null", () => {
    expect(realProfileImage(null)).toBeNull();
    expect(realProfileImage(undefined)).toBeNull();
    expect(realProfileImage("")).toBeNull();
  });

  test("스킴 없는 버킷 경로는 null, 스킴 있으면 그대로", () => {
    expect(realProfileImage("u1/profile/a.jpg")).toBeNull();
    expect(realProfileImage("/u1/a.jpg")).toBeNull();
    expect(realProfileImage("https://img.test/a.jpg")).toBe("https://img.test/a.jpg");
    expect(realProfileImage("file:///data/a.jpg")).toBe("file:///data/a.jpg");
  });

  test("서버 기본 사진 주소는 null(앞뒤에 무엇이 붙어도)", () => {
    expect(realProfileImage("https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRbFQcO-4Xn3BmOajGASg21cqBAAQvPz7zYpw")).toBeNull();
    expect(realProfileImage("https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRbFQcO-4Xn3BmOajGASg21cqBAAQvPz7zYpw&s=1")).toBeNull();
  });

  test("현재 동작 고정: 앞뒤 공백 있는 주소도 통과하지만 공백을 자르지 않고 돌려줌", () => {
    expect(realProfileImage("  https://img.test/a.jpg ")).toBe("  https://img.test/a.jpg ");
  });

  test("현재 동작 고정: http·'u1:a.jpg'처럼 스킴처럼 보이면 그릴 수 있다고 봄", () => {
    expect(realProfileImage("http://img.test/a.jpg")).toBe("http://img.test/a.jpg");
    expect(realProfileImage("u1:a.jpg")).toBe("u1:a.jpg");
  });
});

describe("categoryArt", () => {
  test("아는 종류는 그 그림, 모르는 종류·빈 값은 관광 그림", () => {
    expect(categoryArt("cafe")).toBe(CATEGORY_ART.cafe);
    expect(categoryArt("hotel")).toBe(CATEGORY_ART.attraction);
    expect(categoryArt(null)).toBe(CATEGORY_ART.attraction);
    expect(categoryArt(undefined)).toBe(CATEGORY_ART.attraction);
    expect(categoryArt("")).toBe(CATEGORY_ART.attraction);
  });

  test("코인락커·충전은 편의시설과 같은 그림", () => {
    expect(categoryArt("locker")).toBe(CATEGORY_ART.facility);
    expect(categoryArt("charging")).toBe(CATEGORY_ART.facility);
  });


  test("현재 동작 고정: 대문자 종류는 못 알아보고 관광 그림", () => {
    expect(categoryArt("CAFE")).toBe(CATEGORY_ART.attraction);
  });
});

test("PLACE_CATEGORY_LABEL: 네 종류, '관광'(관광지 아님)", () => {
  expect(PLACE_CATEGORY_LABEL).toEqual({ attraction: "관광", restaurant: "맛집", cafe: "카페", shopping: "쇼핑" });
});

test("MAP_STYLE은 빈 배열(지도 글자 켜 둠)", () => {
  expect(MAP_STYLE).toEqual([]);
});

test("calendarLocale을 불러오면 달력 기본 언어가 한국어", () => {
  jest.isolateModules(() => {
    require("@/config/calendarLocale");
    const { LocaleConfig } = require("react-native-calendars");
    expect(LocaleConfig.defaultLocale).toBe("ko");
    expect(LocaleConfig.locales.ko.monthNames[9]).toBe("10월");
    expect(LocaleConfig.locales.ko.dayNamesShort).toEqual(["일", "월", "화", "수", "목", "금", "토"]);
    expect(LocaleConfig.locales.ko.today).toBe("오늘");
  });
});
