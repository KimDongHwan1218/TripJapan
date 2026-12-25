// 60차: 적게 다뤄진 작은 부품·view — props만으로 로딩·빈·오류 상태
import React from "react";
import { render, fireEvent, act, screen } from "@testing-library/react-native";

jest.mock("@/screens/search/components/CityPager", () => () => null);
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), useNavigation: () => ({ goBack: jest.fn(), navigate: jest.fn() }) }));
jest.mock("@/components/StripBanner", () => ({ StripBannerSlot: () => null }));

import Spinner from "@/components/ui/Spinner";
import { SearchField } from "@/components/mix/SearchField";
import ImageGrid from "@/components/ui/ImageGrid";
import ImageLightbox from "@/components/ui/ImageLightbox";
import { PlaceThumb, timeAgo, PICK_CATEGORIES } from "@/screens/home/components/sections/shared";
import TimeSheet from "@/screens/schedules/components/TimeSheet";
import ProfileEditScreenView from "@/screens/settings/ProfileEditScreen.view";
import SearchHubScreenView from "@/screens/search/SearchHubScreen.view";
import { FlowHeader, DateSummary, CityStep } from "@/screens/schedules/components/AddTripSteps";

describe("Spinner", () => {
  it("onRetry가 없으면 다시 불러오기를 안 그림", () => {
    jest.useFakeTimers();
    render(<Spinner />);
    expect(screen.getByLabelText("불러오는 중")).toBeTruthy();
    act(() => jest.advanceTimersByTime(9000));
    expect(screen.queryByLabelText("다시 불러오기")).toBeNull();
    jest.useRealTimers();
  });
  it("8초 뒤 다시 불러오기가 나오고 누르면 onRetry, 다시 숨김", () => {
    jest.useFakeTimers();
    const onRetry = jest.fn();
    render(<Spinner fullscreen onRetry={onRetry} />);
    expect(screen.queryByLabelText("다시 불러오기")).toBeNull();
    act(() => jest.advanceTimersByTime(8000));
    fireEvent.press(screen.getByLabelText("다시 불러오기"));
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(screen.queryByLabelText("다시 불러오기")).toBeNull();
    jest.useRealTimers();
  });
});

describe("SearchField", () => {
  it("빈 값이면 지우기 버튼 없음, 값이 있으면 지우기로 빈 글자", () => {
    const onChange = jest.fn();
    const { rerender } = render(<SearchField value="" onChangeText={onChange} placeholder="검색" />);
    expect(screen.queryByLabelText("검색어 지우기")).toBeNull();
    rerender(<SearchField value="라멘" onChangeText={onChange} placeholder="검색" />);
    fireEvent.press(screen.getByLabelText("검색어 지우기"));
    expect(onChange).toHaveBeenCalledWith("");
  });
  it("제출하면 onSubmit", () => {
    const onSubmit = jest.fn();
    render(<SearchField value="a" onChangeText={() => {}} placeholder="검색" onSubmit={onSubmit} />);
    fireEvent(screen.getByPlaceholderText("검색"), "submitEditing");
    expect(onSubmit).toHaveBeenCalled();
  });
});

describe("ImageGrid·ImageLightbox", () => {
  it("빈 배열이면 아무것도 안 그림", () => {
    expect(render(<ImageGrid images={[]} />).toJSON()).toBeNull();
  });
  it("한 장이면 크게 보기 한 개", () => {
    render(<ImageGrid images={["https://a/1.jpg"]} />);
    expect(screen.getByLabelText("사진 크게 보기")).toBeTruthy();
  });
  it("다섯 장이면 남은 수를 +로", () => {
    const r = render(<ImageGrid images={["https://a/1.jpg", "https://a/2.jpg", "https://a/3.jpg", "https://a/4.jpg", "https://a/5.jpg"]} />);
    // 너비를 알아야 칸을 그림(onLayout)
    fireEvent(r.root, "layout", { nativeEvent: { layout: { width: 300, height: 0, x: 0, y: 0 } } });
    expect(screen.getByText("+2")).toBeTruthy();
  });
  it("라이트박스: 번호와 닫기", () => {
    const onClose = jest.fn();
    render(<ImageLightbox images={["a", "b", "c"]} visible initialIndex={1} onClose={onClose} />);
    expect(screen.getByText("2 / 3")).toBeTruthy();
    fireEvent.press(screen.getByLabelText("사진 닫기"));
    expect(onClose).toHaveBeenCalled();
  });
});

describe("home sections shared", () => {
  it("timeAgo: 잘못된 값은 빈 글자, 방금·분·시간·어제", () => {
    expect(timeAgo("not a date")).toBe("");
    const now = Date.now();
    const iso = (ms: number) => new Date(now - ms).toISOString();
    expect(timeAgo(iso(10_000))).toBe("방금");
    expect(timeAgo(iso(5 * 60_000))).toBe("5분 전");
    expect(timeAgo(iso(3 * 3600_000))).toBe("3시간 전");
    expect(timeAgo(iso(30 * 3600_000))).toBe("어제");
    expect(timeAgo(iso(10 * 86400_000))).toMatch(/^\d{2}\.\d{2}\.\d{2}$/);
  });
  it("PlaceThumb: 주소 없으면 카테고리 아이콘, 사진이 깨지면 onBroken 후 아이콘", () => {
    const { rerender, UNSAFE_getByType } = render(<PlaceThumb category="cafe" style={{}} />);
    expect(screen.getByText("icon:cafe")).toBeTruthy();
    const onBroken = jest.fn();
    rerender(<PlaceThumb uri="https://x/y.jpg" category="모름" style={{}} onBroken={onBroken} />);
    const { Image } = require("react-native");
    fireEvent(UNSAFE_getByType(Image), "error");
    expect(onBroken).toHaveBeenCalled();
    expect(screen.getByText("icon:location")).toBeTruthy();
  });
  it("PICK_CATEGORIES 첫 칸은 전체(apiKey 없음)", () => {
    expect(PICK_CATEGORIES[0].apiKey).toBe("");
  });
});

describe("TimeSheet", () => {
  it("값이 없으면 10:00, 시간 없음은 null로 저장", () => {
    const onSave = jest.fn();
    render(<TimeSheet visible title="시작 시간" value={null} onClose={() => {}} onSave={onSave} />);
    expect(screen.getByText("10:00 저장")).toBeTruthy();
    fireEvent.press(screen.getByText("시간 없음"));
    expect(onSave).toHaveBeenCalledWith(null);
    fireEvent.press(screen.getByText("10:00 저장"));
    expect(onSave).toHaveBeenLastCalledWith("10:00");
  });
  it("값이 있으면 그 시간", () => {
    render(<TimeSheet visible title="t" value="14:30" onClose={() => {}} onSave={() => {}} />);
    expect(screen.getByText("14:30 저장")).toBeTruthy();
  });
});

describe("ProfileEditScreen.view", () => {
  const base = { nickname: "니루", email: "a@b.c", profileImage: "", uploading: false, saving: false, canSave: true, onChangeNickname: jest.fn(), onPickImage: jest.fn(), onSave: jest.fn(), onBack: jest.fn() };
  it("기본: 이메일·닉네임, 업로드 문구 없음", () => {
    render(<ProfileEditScreenView {...base} />);
    expect(screen.getByText("a@b.c")).toBeTruthy();
    expect(screen.queryByText("사진을 올리는 중이에요")).toBeNull();
  });
  it("업로드 중이면 문구가 보이고 사진 바꾸기가 막힘", () => {
    render(<ProfileEditScreenView {...base} uploading />);
    expect(screen.getByText("사진을 올리는 중이에요")).toBeTruthy();
    fireEvent.press(screen.getByLabelText("프로필 사진 바꾸기"));
    expect(base.onPickImage).not.toHaveBeenCalled();
  });
  it("저장 못 하면 저장 눌러도 onSave 안 부름", () => {
    render(<ProfileEditScreenView {...base} canSave={false} />);
    fireEvent.press(screen.getByText("저장"));
    expect(base.onSave).not.toHaveBeenCalled();
  });
});

describe("SearchHubScreen.view", () => {
  const base = { cities: [], cityIndex: 0, active: true, onCityChange: jest.fn(), tiles: [{ key: "restaurant", label: "맛집" }, { key: "cafe", label: "카페" }, { key: "shopping", label: "쇼핑" }], favorites: [] as any[], onSearch: jest.fn(), onCity: jest.fn(), onTile: jest.fn(), onFavorites: jest.fn(), onPlace: jest.fn() };
  it("저장한 곳이 없으면 그 칸을 안 그림, 타일 누르면 onTile", () => {
    render(<SearchHubScreenView {...base} />);
    expect(screen.queryByLabelText("저장한 곳 더 보기")).toBeNull();
    fireEvent.press(screen.getByLabelText("카페"));
    expect(base.onTile).toHaveBeenCalledWith({ key: "cafe", label: "카페" });
  });
  it("저장한 곳이 있으면 수와 장소, 누르면 onPlace", () => {
    render(<SearchHubScreenView {...base} favorites={[{ id: 7, name: "이치란", thumbnail_url: null, category: "restaurant" } as any]} />);
    expect(screen.getByLabelText("저장한 곳 더 보기")).toBeTruthy();
    fireEvent.press(screen.getByLabelText("이치란"));
    expect(base.onPlace).toHaveBeenCalledWith(7);
  });
});

describe("AddTripSteps", () => {
  it("FlowHeader: 단계 표시와 취소", () => {
    const onCancel = jest.fn();
    render(<FlowHeader step={1} onCancel={onCancel} />);
    expect(screen.getByText(/1 \/ \d/)).toBeTruthy();
    fireEvent.press(screen.getByText("취소"));
    expect(onCancel).toHaveBeenCalled();
  });
  it("DateSummary: 글자 그대로", () => {
    render(<DateSummary label="12.25 - 12.28" />);
    expect(screen.getByText(/12\.25 - 12\.28/)).toBeTruthy();
  });
  it("CityStep: 도쿄를 누르면 onPick", () => {
    const onPick = jest.fn();
    render(<CityStep onPick={onPick} />);
    fireEvent.press(screen.getByText("도쿄"));
    expect(onPick).toHaveBeenCalledWith("Tokyo");
  });
});
