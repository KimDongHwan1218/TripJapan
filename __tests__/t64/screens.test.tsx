// 64차: 번역 방향 막대(LanguageBar), 이벤트 게시판 훅(useEventBoards·eventUntil·eventDday), 프로필 훅(useProfile),
// 최근 번역(useRecentTranslations·recentDayLabel), 애니 성지 훅(fetchAnimeSpots·firstUrl), 여행 만들기 단계(AddTripSteps)
import React from "react";
import { Text as RNText, Pressable } from "react-native";
import { render, renderHook, act, fireEvent } from "@testing-library/react-native";

jest.mock("@/utils/sessionFetch", () => ({ sessionFetch: jest.fn() }));
jest.mock("@/services/community", () => ({ listPosts: jest.fn() }));
jest.mock("react-native-calendars", () => {
  const { Pressable, Text } = require("react-native");
  return {
    Calendar: (p: any) => (
      <Pressable testID="calendar" onPress={() => p.onDayPress({ dateString: "2027-01-05" })}>
        <Text>{`min:${p.minDate}`}</Text>
      </Pressable>
    ),
  };
});

import { sessionFetch } from "@/utils/sessionFetch";
import { listPosts } from "@/services/community";
import LanguageBar from "@/screens/home/translation/components/LanguageBar";
import { useProfile } from "@/screens/community/hooks/useProfile";
import { fetchAnimeSpots, firstUrl, useAnimeSpots } from "@/screens/search/hooks/useAnimeSpots";
import { invalidateCachedQuery } from "@/hooks/useCachedQuery";
import { FlowHeader, CityStep, DateStep, DateSummary } from "@/screens/schedules/components/AddTripSteps";
import { CITY_AREAS, CITY_META } from "@/constants/cities";

const flush = () => act(async () => {});
const res = (ok: boolean, body: any, status = ok ? 200 : 500) => ({ ok, status, json: async () => body }) as any;

afterEach(() => {
  jest.restoreAllMocks();
  jest.clearAllMocks();
});

describe("LanguageBar", () => {
  it("일본어→한국어 방향을 이름으로 보여 줌", () => {
    const { getAllByText } = render(<LanguageBar source="ja" onSwap={() => {}} />);
    const texts = getAllByText(/어$/).map((t) => t.props.children);
    expect(texts).toEqual(["일본어", "한국어"]);
  });
  it("한국어→일본어 방향이면 순서가 바뀜", () => {
    const { getAllByText } = render(<LanguageBar source="ko" onSwap={() => {}} />);
    expect(getAllByText(/어$/).map((t) => t.props.children)).toEqual(["한국어", "일본어"]);
  });
  it("가운데 버튼 접근성 이름은 반대 방향으로 바꾼다는 뜻", () => {
    const { getByLabelText } = render(<LanguageBar source="ja" onSwap={() => {}} />);
    expect(getByLabelText("한국어에서 일본어로 번역 방향 바꾸기")).toBeTruthy();
  });
  it("버튼을 누르면 onSwap 한 번", () => {
    const onSwap = jest.fn();
    const { getByLabelText } = render(<LanguageBar source="ko" onSwap={onSwap} />);
    fireEvent.press(getByLabelText("일본어에서 한국어로 번역 방향 바꾸기"));
    expect(onSwap).toHaveBeenCalledTimes(1);
  });
});

describe("useEventBoards", () => {
  // 모듈 캐시가 있어 테스트마다 새로 불러옴
  const load = () => {
    let mod: typeof import("@/screens/community/hooks/useEventBoards");
    let sel: typeof import("@/screens/community/utils/postSelectors");
    const R = require("react");
    jest.isolateModules(() => {
      jest.doMock("react", () => R);
      mod = require("@/screens/community/hooks/useEventBoards");
      sel = require("@/screens/community/utils/postSelectors");
    });
    return { mod: mod!, sel: sel! };
  };
  const ev = { id: 1, key: "event_photo", title: "사진 자랑", description: null, require_image: true, starts_at: null, ends_at: null };

  it("처음엔 빈 목록, 받으면 목록", async () => {
    jest.spyOn(global, "fetch" as any).mockResolvedValue(res(true, [ev]));
    const { mod } = load();
    const { result } = renderHook(() => mod.useEventBoards());
    expect(result.current).toEqual([]);
    await flush();
    expect(result.current).toEqual([ev]);
    expect((global.fetch as jest.Mock).mock.calls[0][0]).toBe("https://api.test/community/events");
  });
  it("받은 이벤트 이름이 게시판 라벨로 등록됨", async () => {
    jest.spyOn(global, "fetch" as any).mockResolvedValue(res(true, [ev]));
    const { mod, sel } = load();
    expect(sel.getCategoryLabel("event_photo")).toBe("이벤트");
    renderHook(() => mod.useEventBoards());
    await flush();
    expect(sel.getCategoryLabel("event_photo")).toBe("사진 자랑");
  });
  it("서버 오류면 빈 목록 그대로", async () => {
    jest.spyOn(global, "fetch" as any).mockResolvedValue(res(false, { error: "x" }));
    const { mod } = load();
    const { result } = renderHook(() => mod.useEventBoards());
    await flush();
    expect(result.current).toEqual([]);
  });
  it("네트워크 오류도 조용히 빈 목록", async () => {
    jest.spyOn(global, "fetch" as any).mockRejectedValue(new Error("net"));
    const { mod } = load();
    const { result } = renderHook(() => mod.useEventBoards());
    await flush();
    expect(result.current).toEqual([]);
  });
  it("배열이 아닌 응답은 무시", async () => {
    jest.spyOn(global, "fetch" as any).mockResolvedValue(res(true, { events: [ev] }));
    const { mod } = load();
    const { result } = renderHook(() => mod.useEventBoards());
    await flush();
    expect(result.current).toEqual([]);
  });
  it("한 번 받은 뒤 새로 쓰는 화면은 캐시로 바로 보임", async () => {
    jest.spyOn(global, "fetch" as any).mockResolvedValue(res(true, [ev]));
    const { mod } = load();
    renderHook(() => mod.useEventBoards());
    await flush();
    (global.fetch as jest.Mock).mockReturnValue(new Promise(() => {}));
    const { result } = renderHook(() => mod.useEventBoards());
    expect(result.current).toEqual([ev]);
  });
  it("받기 전에 화면이 닫히면 상태를 바꾸지 않음", async () => {
    let resolve: (v: any) => void = () => {};
    jest.spyOn(global, "fetch" as any).mockReturnValue(new Promise((r) => (resolve = r)));
    const { mod, sel } = load();
    const { unmount } = renderHook(() => mod.useEventBoards());
    unmount();
    resolve(res(true, [ev]));
    await flush();
    expect(sel.getCategoryLabel("event_photo")).toBe("이벤트");
  });
});

describe("eventUntil·eventDday", () => {
  const { eventUntil, eventDday } = require("@/screens/community/hooks/useEventBoards");
  it("마감 없으면 null", () => {
    expect(eventUntil({ ends_at: null })).toBeNull();
    expect(eventDday(null)).toBeNull();
  });
  it("마감일을 'M월 D일까지'로", () => {
    expect(eventUntil({ ends_at: "2026-12-31T10:00:00+09:00" })).toBe("12월 31일까지");
  });
  it("같은 날 아직 안 지났으면 오늘 마감", () => {
    expect(eventDday("2026-12-25T23:00:00+09:00", new Date("2026-12-25T10:00:00+09:00"))).toBe("오늘 마감");
  });
  it("사흘 남으면 D-3", () => {
    expect(eventDday("2026-12-28T12:00:00+09:00", new Date("2026-12-25T10:00:00+09:00"))).toBe("D-3");
  });
  it("이미 지났으면 같은 날이어도 null", () => {
    expect(eventDday("2026-12-25T09:00:00+09:00", new Date("2026-12-25T10:00:00+09:00"))).toBeNull();
  });
  it("어제 마감이면 null", () => {
    expect(eventDday("2026-12-24T23:59:00+09:00", new Date("2026-12-25T00:01:00+09:00"))).toBeNull();
  });
  it("자정 넘어 하루 남으면 D-1(시각이 아니라 날짜로 셈)", () => {
    expect(eventDday("2026-12-26T00:30:00+09:00", new Date("2026-12-25T23:30:00+09:00"))).toBe("D-1");
  });
});

describe("useProfile", () => {
  const sf = sessionFetch as jest.Mock;
  const lp = listPosts as jest.Mock;
  const prof = { nickname: "여행자", badges: [] };

  it("userId가 없으면 요청하지 않고 로딩 끝", async () => {
    const { result } = renderHook(() => useProfile(null));
    await flush();
    expect(result.current.loading).toBe(false);
    expect(result.current.profile).toBeNull();
    expect(sf).not.toHaveBeenCalled();
  });
  it("처음엔 로딩, 받으면 프로필과 사진 있는 글의 첫 사진", async () => {
    sf.mockResolvedValue(res(true, prof));
    lp.mockResolvedValue([
      { id: 1, image_urls: ["a.jpg", "b.jpg"] },
      { id: 2, image_urls: [] },
      { id: 3 },
    ]);
    const { result } = renderHook(() => useProfile(7));
    expect(result.current.loading).toBe(true);
    await flush();
    expect(result.current.loading).toBe(false);
    expect(result.current.profile).toEqual(prof);
    expect(result.current.photos).toEqual([{ id: 1, uri: "a.jpg" }]);
    expect(result.current.photosFailed).toBe(false);
    expect(sf.mock.calls[0][0]).toBe("https://api.test/community/users/7/profile");
    expect(lp).toHaveBeenCalledWith({ userId: 7, limit: 60, offset: 0 });
  });
  it("프로필 요청이 실패(!ok)면 failed", async () => {
    jest.spyOn(console, "warn").mockImplementation(() => {});
    sf.mockResolvedValue(res(false, {}, 404));
    lp.mockResolvedValue([]);
    const { result } = renderHook(() => useProfile(7));
    await flush();
    expect(result.current.failed).toBe(true);
    expect(result.current.loading).toBe(false);
    expect(result.current.profile).toBeNull();
  });
  it("글 목록만 실패하면 프로필은 보이고 photosFailed", async () => {
    sf.mockResolvedValue(res(true, prof));
    lp.mockRejectedValue(new Error("net"));
    const { result } = renderHook(() => useProfile(7));
    await flush();
    expect(result.current.failed).toBe(false);
    expect(result.current.profile).toEqual(prof);
    expect(result.current.photosFailed).toBe(true);
    expect(result.current.photos).toEqual([]);
  });
  it("글 목록이 null이면 실패가 아니라 빈 목록", async () => {
    sf.mockResolvedValue(res(true, prof));
    lp.mockResolvedValue(null);
    const { result } = renderHook(() => useProfile(7));
    await flush();
    expect(result.current.photosFailed).toBe(false);
    expect(result.current.photos).toEqual([]);
  });
  it("실패 후 reload하면 다시 받아 성공", async () => {
    jest.spyOn(console, "warn").mockImplementation(() => {});
    sf.mockRejectedValueOnce(new Error("net")).mockResolvedValue(res(true, prof));
    lp.mockResolvedValue([]);
    const { result } = renderHook(() => useProfile(7));
    await flush();
    expect(result.current.failed).toBe(true);
    act(() => result.current.reload());
    expect(result.current.loading).toBe(true);
    expect(result.current.failed).toBe(false);
    await flush();
    expect(result.current.profile).toEqual(prof);
    expect(sf).toHaveBeenCalledTimes(2);
  });
  it("프로필이 있을 때 reload는 스피너 없이 조용히", async () => {
    sf.mockResolvedValue(res(true, prof));
    lp.mockResolvedValue([]);
    const { result } = renderHook(() => useProfile(7));
    await flush();
    sf.mockResolvedValue(res(true, { nickname: "바뀜" }));
    act(() => result.current.reload());
    expect(result.current.loading).toBe(false);
    expect(result.current.profile).toEqual(prof);
    await flush();
    expect(result.current.profile).toEqual({ nickname: "바뀜" });
  });
  it("받기 전에 닫히면 상태를 바꾸지 않음", async () => {
    let resolve: (v: any) => void = () => {};
    sf.mockReturnValue(new Promise((r) => (resolve = r)));
    lp.mockResolvedValue([]);
    const { result, unmount } = renderHook(() => useProfile(7));
    unmount();
    resolve(res(true, prof));
    await flush();
    expect(result.current.profile).toBeNull();
  });
});

describe("useRecentTranslations", () => {
  const load = () => {
    let mod: typeof import("@/screens/home/translation/hooks/useRecentTranslations");
    let storage: any;
    const R = require("react");
    jest.isolateModules(() => {
      jest.doMock("react", () => R);
      mod = require("@/screens/home/translation/hooks/useRecentTranslations");
      storage = require("@react-native-async-storage/async-storage");
    });
    return { mod: mod!, AsyncStorage: storage.default ?? storage };
  };
  beforeEach(async () => {
    const s = require("@react-native-async-storage/async-storage");
    await (s.default ?? s).clear();
  });

  it("저장된 게 없으면 빈 목록", async () => {
    const { mod } = load();
    const { result } = renderHook(() => mod.useRecentTranslations());
    await flush();
    expect(result.current.recent).toEqual([]);
  });
  it("저장된 목록을 불러옴", async () => {
    const { mod, AsyncStorage } = load();
    await AsyncStorage.setItem("recentTranslations:v1", JSON.stringify([{ text: "안녕", result: "こんにちは", source: "ko", at: 1 }]));
    const { result } = renderHook(() => mod.useRecentTranslations());
    await flush();
    expect(result.current.recent).toHaveLength(1);
    expect(result.current.recent[0].text).toBe("안녕");
  });
  it("깨진 JSON이면 빈 목록", async () => {
    const { mod, AsyncStorage } = load();
    await AsyncStorage.setItem("recentTranslations:v1", "{깨짐");
    const { result } = renderHook(() => mod.useRecentTranslations());
    await flush();
    expect(result.current.recent).toEqual([]);
  });
  it("배열이 아닌 값이면 빈 목록", async () => {
    const { mod, AsyncStorage } = load();
    await AsyncStorage.setItem("recentTranslations:v1", JSON.stringify({ text: "x" }));
    const { result } = renderHook(() => mod.useRecentTranslations());
    await flush();
    expect(result.current.recent).toEqual([]);
  });
  it("추가하면 앞뒤 공백을 지우고 맨 앞에, 저장도 함", async () => {
    const { mod, AsyncStorage } = load();
    const { result } = renderHook(() => mod.useRecentTranslations());
    await flush();
    await act(async () => {
      await result.current.add({ text: "  물 주세요 ", result: "水をください", source: "ko" });
    });
    expect(result.current.recent[0].text).toBe("물 주세요");
    const saved = JSON.parse(await AsyncStorage.getItem("recentTranslations:v1"));
    expect(saved[0].text).toBe("물 주세요");
  });
  it("빈 글이나 결과 없는 건 기록 안 함", async () => {
    const { mod } = load();
    const { result } = renderHook(() => mod.useRecentTranslations());
    await flush();
    await act(async () => {
      await result.current.add({ text: "   ", result: "x", source: "ko" });
      await result.current.add({ text: "안녕", result: "", source: "ko" });
    });
    expect(result.current.recent).toEqual([]);
  });
  it("같은 문장은 중복 없이 맨 앞으로", async () => {
    const { mod } = load();
    const { result } = renderHook(() => mod.useRecentTranslations());
    await flush();
    await act(async () => {
      await result.current.add({ text: "a", result: "A", source: "ko" });
      await result.current.add({ text: "b", result: "B", source: "ko" });
      await result.current.add({ text: "a", result: "A2", source: "ko" });
    });
    expect(result.current.recent.map((r) => r.text)).toEqual(["a", "b"]);
    expect(result.current.recent[0].result).toBe("A2");
  });
  it("최대 5개까지만", async () => {
    const { mod } = load();
    const { result } = renderHook(() => mod.useRecentTranslations());
    await flush();
    await act(async () => {
      for (const t of ["1", "2", "3", "4", "5", "6"]) await result.current.add({ text: t, result: t, source: "ja" });
    });
    expect(result.current.recent.map((r) => r.text)).toEqual(["6", "5", "4", "3", "2"]);
  });
  it("다른 화면에서 추가해도 같이 바뀜", async () => {
    const { mod } = load();
    const a = renderHook(() => mod.useRecentTranslations());
    const b = renderHook(() => mod.useRecentTranslations());
    await flush();
    await act(async () => {
      await mod.addRecentTranslation({ text: "x", result: "X", source: "ko" });
    });
    expect(a.result.current.recent[0].text).toBe("x");
    expect(b.result.current.recent[0].text).toBe("x");
  });

  describe("recentDayLabel", () => {
    const { recentDayLabel } = require("@/screens/home/translation/hooks/useRecentTranslations");
    const now = new Date("2026-12-25T00:10:00+09:00").getTime();
    it("같은 날이면 오늘", () => expect(recentDayLabel(now - 60000, now)).toBe("오늘"));
    it("자정 직전이면 어제", () => expect(recentDayLabel(new Date("2026-12-24T23:59:00+09:00").getTime(), now)).toBe("어제"));
    it("사흘 전", () => expect(recentDayLabel(new Date("2026-12-22T12:00:00+09:00").getTime(), now)).toBe("3일 전"));
    it("미래 시각(시계 어긋남)도 오늘", () => expect(recentDayLabel(now + 86400000 * 2, now)).toBe("오늘"));
  });
});

describe("useAnimeSpots·fetchAnimeSpots·firstUrl", () => {
  it("firstUrl: 빈 값은 null", () => {
    expect(firstUrl(null)).toBeNull();
    expect(firstUrl("")).toBeNull();
    expect(firstUrl(undefined)).toBeNull();
  });
  it("firstUrl: ' ; '로 붙은 주소 중 첫 번째만", () => {
    expect(firstUrl("https://a.jp/19-4/ ; https://a.jp/19-58/")).toBe("https://a.jp/19-4/");
  });
  it("firstUrl: 주소가 아닌 글자는 건너뜀", () => {
    expect(firstUrl("출처 | HTTP://B.jp/x")).toBe("HTTP://B.jp/x");
    expect(firstUrl("주소 없음")).toBeNull();
  });
  it("fetchAnimeSpots: 서버 오류면 던짐", async () => {
    jest.spyOn(global, "fetch" as any).mockResolvedValue(res(false, {}, 502));
    await expect(fetchAnimeSpots(3)).rejects.toThrow("성지 목록 502");
  });
  it("fetchAnimeSpots: spots가 배열이 아니면 빈 목록, 표지 없으면 빈 글자", async () => {
    jest.spyOn(global, "fetch" as any).mockResolvedValue(res(true, { spots: null }));
    await expect(fetchAnimeSpots(3)).resolves.toEqual({ spots: [], cover: "" });
  });
  it("fetchAnimeSpots: 출처 주소를 첫 주소로 정리하고 표지를 넘김", async () => {
    jest.spyOn(global, "fetch" as any).mockResolvedValue(
      res(true, { title: { cover_image_url: "c.jpg" }, spots: [{ id: 1, name: "역", source_url: "https://x ; https://y", cross_check_url: "없음" }] })
    );
    const r = await fetchAnimeSpots(3);
    expect(r.cover).toBe("c.jpg");
    expect(r.spots[0].source_url).toBe("https://x");
    expect(r.spots[0].cross_check_url).toBeNull();
    expect((global.fetch as jest.Mock).mock.calls[0][0]).toBe("https://api.test/anime-pilgrimage/titles/3/spots");
  });
  it("useAnimeSpots: 로딩 → 데이터", async () => {
    invalidateCachedQuery("anime-spots::64");
    jest.spyOn(global, "fetch" as any).mockResolvedValue(res(true, { spots: [{ id: 9, name: "a" }] }));
    const { result } = renderHook(() => useAnimeSpots(64));
    expect(result.current.data).toBeFalsy();
    await flush();
    expect(result.current.data?.spots).toHaveLength(1);
  });
  it("useAnimeSpots: 오류면 error가 생김", async () => {
    invalidateCachedQuery("anime-spots::65");
    jest.spyOn(console, "warn").mockImplementation(() => {});
    jest.spyOn(global, "fetch" as any).mockResolvedValue(res(false, {}, 500));
    const { result } = renderHook(() => useAnimeSpots(65));
    await flush();
    expect(result.current.error).toBeTruthy();
    expect(result.current.data).toBeFalsy();
  });
});

describe("AddTripSteps", () => {
  it("FlowHeader: 'n / 2'를 보이고 취소를 누르면 onCancel", () => {
    const onCancel = jest.fn();
    const { getByText } = render(<FlowHeader step={1} onCancel={onCancel} />);
    expect(getByText(/1\s*\/\s*2/)).toBeTruthy();
    fireEvent.press(getByText("취소"));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
  it("CityStep: 모든 지역의 도시가 보이고 누르면 그 도시 키로 onPick", () => {
    const onPick = jest.fn();
    const { getAllByText } = render(<CityStep onPick={onPick} />);
    const first = CITY_AREAS[0].cities[0];
    // 지역 이름과 도시 이름이 같은 경우(오키나와)가 있어 여러 개일 수 있음 — 도시 줄은 지역 이름 뒤에 옴
    for (const area of CITY_AREAS) expect(getAllByText(area.label).length).toBeGreaterThan(0);
    const rows = getAllByText(CITY_META[first].label.ko);
    fireEvent.press(rows[rows.length - 1]);
    expect(onPick).toHaveBeenCalledWith(first);
  });
  it("DateStep: 설명이 없으면 그리지 않고, '변경'이 없으면 숨김", () => {
    const { queryByText, queryByTestId } = render(
      <DateStep title="언제 가세요?" cityLabel="도쿄" marks={{}} minDate="2026-12-25" onDayPress={() => {}} />
    );
    expect(queryByText("언제 가세요?")).toBeTruthy();
    expect(queryByTestId("trip-create-change-city")).toBeNull();
  });
  it("DateStep: 경고 설명·도시 변경·날짜 누름", () => {
    const onChangeCity = jest.fn();
    const onDayPress = jest.fn();
    const { getByText, getByTestId } = render(
      <DateStep
        title="언제 가세요?"
        sub="같은 기간에 다른 여행이 있어요"
        cityLabel="오사카"
        onChangeCity={onChangeCity}
        marks={{}}
        minDate="2026-12-25"
        onDayPress={onDayPress}
      />
    );
    expect(getByText("같은 기간에 다른 여행이 있어요")).toBeTruthy();
    expect(getByText("min:2026-12-25")).toBeTruthy();
    fireEvent.press(getByTestId("trip-create-change-city"));
    expect(onChangeCity).toHaveBeenCalledTimes(1);
    fireEvent.press(getByTestId("calendar"));
    expect(onDayPress).toHaveBeenCalledWith("2027-01-05");
  });
  it("DateSummary: 받은 글을 그대로", () => {
    const { getByText } = render(<DateSummary label="12.29(월) – 1.2(금) · 4박 5일" />);
    expect(getByText("12.29(월) – 1.2(금) · 4박 5일")).toBeTruthy();
  });
});

// 쓰지 않는 import 경고 방지
void RNText;
void Pressable;
