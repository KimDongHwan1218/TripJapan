// 91차: 유튜버 분류 매핑, 장소 길찾기·공유·주소 복사(placeActions), 최근 번역(useRecentTranslations·recentDayLabel),
// 번역 방향 막대(LanguageBar), 내 위치(useMyLocation), 다른 탭으로 돌아가기(useReturnToTab)
import React from "react";
import { BackHandler, Clipboard, Share } from "react-native";
import { act, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Location from "expo-location";
import { mapYoutuberCategoryToAppCategory } from "@/screens/search/utils/mapYoutuberCategory";
import { copyAddress, hasCoords, openDirections, sharePlace } from "@/screens/search/utils/placeActions";
import {
  addRecentTranslation,
  recentDayLabel,
  useRecentTranslations,
} from "@/screens/home/translation/hooks/useRecentTranslations";
import LanguageBar from "@/screens/home/translation/components/LanguageBar";
import { useMyLocation } from "@/hooks/useMyLocation";
import { useReturnToTab } from "@/hooks/useReturnToTab";

jest.mock("@/utils/openLink", () => ({ openLink: jest.fn() }));
const { openLink } = jest.requireMock("@/utils/openLink");

jest.mock("expo-location", () => ({
  Accuracy: { Balanced: 3 },
  requestForegroundPermissionsAsync: jest.fn(),
  getLastKnownPositionAsync: jest.fn(),
  getCurrentPositionAsync: jest.fn(),
}));
const loc = Location as jest.Mocked<typeof Location>;

const mockNav = { dispatch: jest.fn(), getParent: jest.fn() };
const mockRoute: { params?: any } = { params: undefined };
jest.mock("@react-navigation/native", () => {
  const R = jest.requireActual("react");
  return {
    ...jest.requireActual("@react-navigation/native"),
    useNavigation: () => mockNav,
    useRoute: () => mockRoute,
    // 포커스 효과는 바로 effect로 돌림(포커스 = 마운트)
    useFocusEffect: (cb: () => void | (() => void)) => R.useEffect(cb, [cb]),
  };
});

beforeEach(() => jest.clearAllMocks());

describe("mapYoutuberCategoryToAppCategory", () => {
  it("null·빈 값은 restaurant", () => {
    expect(mapYoutuberCategoryToAppCategory(null)).toBe("restaurant");
    expect(mapYoutuberCategoryToAppCategory("")).toBe("restaurant");
  });
  it("카페·디저트류는 cafe", () => {
    for (const s of ["카페", "디저트 맛집", "커피", "파르페", "크레이프", "팥토스트"]) {
      expect(mapYoutuberCategoryToAppCategory(s)).toBe("cafe");
    }
  });
  it("온천·료칸·성지순례·공항·관광은 attraction", () => {
    for (const s of ["온천", "료칸", "성지순례", "공항", "관광지"]) expect(mapYoutuberCategoryToAppCategory(s)).toBe("attraction");
  });
  it("쇼핑·돈키호테·굿즈·잡화는 shopping", () => {
    for (const s of ["쇼핑", "돈키호테", "굿즈샵", "잡화"]) expect(mapYoutuberCategoryToAppCategory(s)).toBe("shopping");
  });
  it("카페가 먼저 걸림(카페+쇼핑 → cafe), 모르는 말은 restaurant", () => {
    expect(mapYoutuberCategoryToAppCategory("카페/쇼핑")).toBe("cafe");
    expect(mapYoutuberCategoryToAppCategory("라멘")).toBe("restaurant");
  });
});

describe("placeActions", () => {
  const base = { name: "東京タワー", name_ko: "도쿄 타워", address: "東京都港区", latitude: 35.65, longitude: 139.74 } as any;

  it("좌표가 있으면 좌표로 길찾기", () => {
    openDirections(base);
    expect(openLink).toHaveBeenCalledWith("https://www.google.com/maps/dir/?api=1&destination=35.65,139.74");
  });
  it("좌표가 없으면 이름+주소를 인코딩해 길찾기, 주소 없으면 이름만", () => {
    openDirections({ ...base, latitude: null, longitude: null });
    expect(openLink).toHaveBeenLastCalledWith(
      `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent("東京タワー 東京都港区")}`,
    );
    openDirections({ ...base, latitude: null, address: null });
    expect(openLink).toHaveBeenLastCalledWith(`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent("東京タワー")}`);
  });
  it("위도 0도 좌표로 봄(null만 없음)", () => {
    expect(hasCoords({ ...base, latitude: 0, longitude: 0 })).toBe(true);
    expect(hasCoords({ ...base, longitude: null })).toBe(false);
  });
  it("공유는 한국어 이름·주소·지도 주소를 줄바꿈으로", () => {
    const spy = jest.spyOn(Share, "share").mockResolvedValue({ action: "sharedAction" } as any);
    sharePlace(base);
    expect(spy).toHaveBeenCalledWith({
      message: "도쿄 타워\n東京都港区\nhttps://www.google.com/maps/search/?api=1&query=35.65,139.74",
    });
  });
  it("한국어 이름·좌표·주소가 없으면 원래 이름만, 공유 실패는 삼킴", async () => {
    const spy = jest.spyOn(Share, "share").mockRejectedValue(new Error("x"));
    sharePlace({ name: "A", name_ko: null, address: null, latitude: null, longitude: null } as any);
    expect(spy).toHaveBeenCalledWith({ message: "A" });
    await act(async () => {});
  });
  it("주소 복사는 주소, 없으면 이름", () => {
    const spy = jest.spyOn(Clipboard, "setString").mockImplementation(() => {});
    copyAddress(base);
    expect(spy).toHaveBeenLastCalledWith("東京都港区");
    copyAddress({ ...base, address: "" });
    expect(spy).toHaveBeenLastCalledWith("東京タワー");
  });
});

describe("recentDayLabel", () => {
  const now = new Date(2026, 11, 26, 9, 0).getTime();
  it("같은 날은 오늘, 미래도 오늘", () => {
    expect(recentDayLabel(new Date(2026, 11, 26, 0, 1).getTime(), now)).toBe("오늘");
    expect(recentDayLabel(now + 3600_000, now)).toBe("오늘");
  });
  it("자정 넘으면 어제(24시간 안 됐어도)", () => {
    expect(recentDayLabel(new Date(2026, 11, 25, 23, 59).getTime(), now)).toBe("어제");
  });
  it("그 앞은 N일 전, 달 넘어가도", () => {
    expect(recentDayLabel(new Date(2026, 11, 23, 12).getTime(), now)).toBe("3일 전");
    expect(recentDayLabel(new Date(2026, 10, 26, 12).getTime(), now)).toBe("30일 전");
  });
});

describe("useRecentTranslations", () => {
  // 모듈 캐시가 테스트 사이에 남으므로 순서대로 쌓아 가며 확인
  beforeAll(async () => {
    await AsyncStorage.setItem(
      "recentTranslations:v1",
      JSON.stringify([{ text: "저장된", result: "保存", source: "ko", at: 1 }]),
    );
  });

  it("처음엔 폰에 저장된 목록을 읽음", async () => {
    const { result } = renderHook(() => useRecentTranslations());
    await waitFor(() => expect(result.current.recent.map((r) => r.text)).toEqual(["저장된"]));
  });

  it("빈 글·빈 결과는 기록 안 함, 앞뒤 공백은 잘라 맨 앞에", async () => {
    const { result } = renderHook(() => useRecentTranslations());
    await waitFor(() => expect(result.current.recent).toHaveLength(1));
    await act(async () => {
      await result.current.add({ text: "   ", result: "x", source: "ko" });
      await result.current.add({ text: "안녕", result: "", source: "ko" });
      await result.current.add({ text: "  안녕  ", result: "こんにちは", source: "ko" });
    });
    expect(result.current.recent.map((r) => r.text)).toEqual(["안녕", "저장된"]);
    expect(JSON.parse((await AsyncStorage.getItem("recentTranslations:v1"))!)[0].text).toBe("안녕");
  });

  it("같은 문장은 맨 앞으로 옮기고 최대 5개, 다른 화면의 훅도 같이 바뀜", async () => {
    const a = renderHook(() => useRecentTranslations());
    const b = renderHook(() => useRecentTranslations());
    await act(async () => {
      for (const t of ["1", "2", "3", "4"]) await addRecentTranslation({ text: t, result: "r", source: "ja" });
      await addRecentTranslation({ text: "안녕", result: "こんにちは", source: "ko" });
    });
    expect(a.result.current.recent.map((r) => r.text)).toEqual(["안녕", "4", "3", "2", "1"]);
    expect(b.result.current.recent).toBe(a.result.current.recent);
  });

  it("언마운트한 훅은 더 안 받음", async () => {
    const a = renderHook(() => useRecentTranslations());
    const before = a.result.current.recent;
    a.unmount();
    await act(async () => {
      await addRecentTranslation({ text: "새거", result: "r", source: "ko" });
    });
    expect(a.result.current.recent).toBe(before);
  });
});

describe("LanguageBar", () => {
  it("일본어→한국어 방향과 바꾸기 라벨", () => {
    const onSwap = jest.fn();
    render(<LanguageBar source="ja" onSwap={onSwap} />);
    const texts = screen.getAllByText(/어$/).map((t) => t.props.children);
    expect(texts).toEqual(["일본어", "한국어"]);
    fireEvent.press(screen.getByLabelText("한국어에서 일본어로 번역 방향 바꾸기"));
    expect(onSwap).toHaveBeenCalledTimes(1);
  });
  it("한국어 출발이면 순서가 뒤바뀜", () => {
    render(<LanguageBar source="ko" onSwap={jest.fn()} />);
    expect(screen.getAllByText(/어$/).map((t) => t.props.children)).toEqual(["한국어", "일본어"]);
    expect(screen.getByLabelText("일본어에서 한국어로 번역 방향 바꾸기")).toBeTruthy();
    expect(screen.getByText("icon:swap-horizontal")).toBeTruthy();
  });
});

describe("useMyLocation", () => {
  const pos = (lat: number, lng: number) => ({ coords: { latitude: lat, longitude: lng } }) as any;

  it("마지막 위치를 소수 넷째 자리로 반올림", async () => {
    loc.requestForegroundPermissionsAsync.mockResolvedValue({ status: "granted" } as any);
    loc.getLastKnownPositionAsync.mockResolvedValue(pos(35.681236, 139.767125));
    const { result } = renderHook(() => useMyLocation());
    await waitFor(() => expect(result.current).toEqual({ latitude: 35.6812, longitude: 139.7671 }));
    expect(loc.getLastKnownPositionAsync).toHaveBeenCalledWith({ maxAge: 300000 });
    expect(loc.getCurrentPositionAsync).not.toHaveBeenCalled();
  });
  it("마지막 위치가 없으면 현재 위치(Balanced)", async () => {
    loc.requestForegroundPermissionsAsync.mockResolvedValue({ status: "granted" } as any);
    loc.getLastKnownPositionAsync.mockResolvedValue(null);
    loc.getCurrentPositionAsync.mockResolvedValue(pos(34.70001, 135.49999));
    const { result } = renderHook(() => useMyLocation());
    await waitFor(() => expect(result.current).toEqual({ latitude: 34.7, longitude: 135.5 }));
    expect(loc.getCurrentPositionAsync).toHaveBeenCalledWith({ accuracy: 3 });
  });
  it("권한 거부면 null, 위치를 묻지 않음", async () => {
    loc.requestForegroundPermissionsAsync.mockResolvedValue({ status: "denied" } as any);
    const { result } = renderHook(() => useMyLocation());
    await act(async () => {});
    expect(result.current).toBeNull();
    expect(loc.getLastKnownPositionAsync).not.toHaveBeenCalled();
  });
  it("위치 오류는 삼키고 null", async () => {
    loc.requestForegroundPermissionsAsync.mockResolvedValue({ status: "granted" } as any);
    loc.getLastKnownPositionAsync.mockRejectedValue(new Error("off"));
    const { result } = renderHook(() => useMyLocation());
    await act(async () => {});
    expect(result.current).toBeNull();
  });
  it("enabled=false면 권한도 안 물음", async () => {
    renderHook(() => useMyLocation(false));
    await act(async () => {});
    expect(loc.requestForegroundPermissionsAsync).not.toHaveBeenCalled();
  });
});

describe("useReturnToTab", () => {
  afterEach(() => {
    mockRoute.params = undefined;
  });

  it("returnTo가 없으면 null, 뒤로 버튼도 안 가로챔", () => {
    const spy = jest.spyOn(BackHandler, "addEventListener");
    const { result } = renderHook(() => useReturnToTab());
    expect(result.current).toBeNull();
    expect(spy).not.toHaveBeenCalled();
  });

  it("returnTo가 있으면 스택에서 빼고 그 탭으로", () => {
    const parent = { navigate: jest.fn() };
    mockNav.getParent.mockReturnValue(parent);
    mockRoute.params = { returnTo: "내 정보" };
    const { result } = renderHook(() => useReturnToTab());
    act(() => result.current!());
    expect(mockNav.dispatch).toHaveBeenCalledWith(expect.objectContaining({ type: "POP" }));
    expect(parent.navigate).toHaveBeenCalledWith("내 정보");
  });

  it("폰 뒤로 버튼도 같게 처리하고 true(기본 동작 막음), 언마운트하면 해제", () => {
    const remove = jest.fn();
    let handler: (() => boolean) | undefined;
    jest.spyOn(BackHandler, "addEventListener").mockImplementation((_e, h: any) => {
      handler = h;
      return { remove } as any;
    });
    const parent = { navigate: jest.fn() };
    mockNav.getParent.mockReturnValue(parent);
    mockRoute.params = { returnTo: "둘러보기" };
    const { unmount } = renderHook(() => useReturnToTab());
    expect(handler!()).toBe(true);
    expect(parent.navigate).toHaveBeenCalledWith("둘러보기");
    unmount();
    expect(remove).toHaveBeenCalled();
  });

  it("enabled=false면 뒤로 버튼은 안 가로채지만 함수는 돌려줌", () => {
    const spy = jest.spyOn(BackHandler, "addEventListener");
    mockRoute.params = { returnTo: "니루톡" };
    const { result } = renderHook(() => useReturnToTab(false));
    expect(typeof result.current).toBe("function");
    expect(spy).not.toHaveBeenCalled();
  });

  it("부모가 없어도 pop만 하고 죽지 않음", () => {
    mockNav.getParent.mockReturnValue(undefined);
    mockRoute.params = { returnTo: "오늘" };
    const { result } = renderHook(() => useReturnToTab());
    expect(() => act(() => result.current!())).not.toThrow();
    expect(mockNav.dispatch).toHaveBeenCalled();
  });
});
