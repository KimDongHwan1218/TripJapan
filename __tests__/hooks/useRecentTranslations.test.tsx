// useRecentTranslations — 저장본 읽기, 같은 문장 맨 앞으로, 5개까지, 빈 글·빈 결과 무시, 다른 훅에도 알림,
// 깨진 저장본은 빈 목록, recentDayLabel(오늘/어제/N일 전). 모듈 캐시가 있어 테스트마다 isolateModules로 새로 불러옴.
// 2026-12-25 오토파일럿(tests-screens-59)
import { renderHook, act, waitFor } from "@testing-library/react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as ReactActual from "react";

type Mod = typeof import("@/screens/home/translation/hooks/useRecentTranslations");
const KEY = "recentTranslations:v1";

function fresh(): Mod {
  let m!: Mod;
  // 격리 레지스트리에서도 React·저장소는 테스트와 같은 인스턴스를 쓰게(둘로 갈리면 훅 오류·저장본 안 보임)
  jest.doMock("react", () => ReactActual);
  jest.doMock("@react-native-async-storage/async-storage", () => AsyncStorage);
  jest.isolateModules(() => {
    m = require("@/screens/home/translation/hooks/useRecentTranslations");
  });
  return m;
}

beforeEach(async () => {
  await AsyncStorage.clear();
  jest.clearAllMocks();
});

describe("useRecentTranslations", () => {
  it("저장본을 읽어 보여줌", async () => {
    await AsyncStorage.setItem(KEY, JSON.stringify([{ text: "안녕", result: "こんにちは", source: "ko", at: 1 }]));
    const m = fresh();
    const { result } = renderHook(() => m.useRecentTranslations());
    await waitFor(() => expect(result.current.recent).toHaveLength(1));
    expect(result.current.recent[0].text).toBe("안녕");
  });

  it("깨진 저장본이면 빈 목록", async () => {
    await AsyncStorage.setItem(KEY, "{not json");
    const m = fresh();
    const { result } = renderHook(() => m.useRecentTranslations());
    await act(async () => {});
    expect(result.current.recent).toEqual([]);
  });

  it("배열이 아닌 저장본도 빈 목록", async () => {
    await AsyncStorage.setItem(KEY, JSON.stringify({ a: 1 }));
    const m = fresh();
    const { result } = renderHook(() => m.useRecentTranslations());
    await act(async () => {});
    expect(result.current.recent).toEqual([]);
  });

  it("추가하면 앞에 붙고 앞뒤 공백은 지우고 저장", async () => {
    const m = fresh();
    const { result } = renderHook(() => m.useRecentTranslations());
    await act(async () => {
      await result.current.add({ text: "  물  ", result: "水", source: "ko" });
    });
    expect(result.current.recent[0]).toMatchObject({ text: "물", result: "水", source: "ko" });
    expect(JSON.parse((await AsyncStorage.getItem(KEY)) as string)[0].text).toBe("물");
  });

  it("같은 문장은 하나만, 맨 앞으로", async () => {
    const m = fresh();
    const { result } = renderHook(() => m.useRecentTranslations());
    await act(async () => {
      await result.current.add({ text: "가", result: "a", source: "ko" });
      await result.current.add({ text: "나", result: "b", source: "ko" });
      await result.current.add({ text: "가", result: "a2", source: "ko" });
    });
    expect(result.current.recent.map((r) => r.text)).toEqual(["가", "나"]);
    expect(result.current.recent[0].result).toBe("a2");
  });

  it("5개까지만 남김", async () => {
    const m = fresh();
    const { result } = renderHook(() => m.useRecentTranslations());
    await act(async () => {
      for (const t of ["1", "2", "3", "4", "5", "6"]) await result.current.add({ text: t, result: "r", source: "ja" });
    });
    expect(result.current.recent.map((r) => r.text)).toEqual(["6", "5", "4", "3", "2"]);
  });

  it("빈 글·빈 결과는 무시", async () => {
    const m = fresh();
    const { result } = renderHook(() => m.useRecentTranslations());
    await act(async () => {
      await result.current.add({ text: "   ", result: "x", source: "ko" });
      await result.current.add({ text: "가", result: "", source: "ko" });
    });
    expect(result.current.recent).toEqual([]);
    expect(AsyncStorage.setItem).not.toHaveBeenCalled();
  });

  it("addRecentTranslation은 열려 있는 다른 훅에도 알림", async () => {
    const m = fresh();
    const a = renderHook(() => m.useRecentTranslations());
    const b = renderHook(() => m.useRecentTranslations());
    await act(async () => {
      await m.addRecentTranslation({ text: "역", result: "駅", source: "ko" });
    });
    expect(a.result.current.recent[0].text).toBe("역");
    expect(b.result.current.recent[0].text).toBe("역");
  });
});

describe("recentDayLabel", () => {
  const { recentDayLabel } = jest.requireActual("@/screens/home/translation/hooks/useRecentTranslations") as Mod;
  const now = new Date(2026, 11, 25, 9, 0).getTime();
  it("같은 날은 오늘(미래 시각도 오늘)", () => {
    expect(recentDayLabel(new Date(2026, 11, 25, 0, 1).getTime(), now)).toBe("오늘");
    expect(recentDayLabel(now + 3600000, now)).toBe("오늘");
  });
  it("전날 밤 늦게는 어제", () => {
    expect(recentDayLabel(new Date(2026, 11, 24, 23, 59).getTime(), now)).toBe("어제");
  });
  it("N일 전", () => {
    expect(recentDayLabel(new Date(2026, 11, 20, 12).getTime(), now)).toBe("5일 전");
  });
});
