// 화면 테스트 73차 — 번역 첫 화면 "최근" 훅(useRecentTranslations)·기록·날짜 문구.
// 모듈 안 캐시가 있어 테스트마다 모듈을 새로 불러옴(AsyncStorage 목도 같이 새것).

type Mod = typeof import("@/screens/home/translation/hooks/useRecentTranslations");
const KEY = "recentTranslations:v1";

// 훅 테스트는 react·testing-library도 새 모듈 묶음에서 꺼내야 같은 React를 씀
let renderHook: typeof import("@testing-library/react-native").renderHook;
let act: typeof import("@testing-library/react-native").act;
let waitFor: typeof import("@testing-library/react-native").waitFor;
let cleanup: (() => void) | null = null;
afterEach(() => {
  cleanup?.();
  cleanup = null;
});
function fresh(): { m: Mod; AS: any } {
  jest.resetModules();
  const AS = require("@react-native-async-storage/async-storage");
  const m = require("@/screens/home/translation/hooks/useRecentTranslations") as Mod;
  // pure: 테스트 안에서 불러도 afterEach를 등록하지 않음 — 정리는 아래 afterEach에서 직접
  const rtl = require("@testing-library/react-native/pure");
  ({ renderHook, act, waitFor } = rtl);
  cleanup = rtl.cleanup;
  return { m, AS };
}
const flush = () => new Promise((r) => setTimeout(r, 0));

describe("addRecentTranslation", () => {
  it("빈 저장소에 하나 기록하면 저장소에 한 개", async () => {
    const { m, AS } = fresh();
    await m.addRecentTranslation({ text: "안녕", result: "こんにちは", source: "ko" });
    await flush();
    const saved = JSON.parse(await AS.getItem(KEY));
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({ text: "안녕", result: "こんにちは", source: "ko" });
    expect(typeof saved[0].at).toBe("number");
  });

  it("앞뒤 공백은 다듬어서 기록", async () => {
    const { m, AS } = fresh();
    await m.addRecentTranslation({ text: "  물 주세요 ", result: "水ください", source: "ko" });
    await flush();
    expect(JSON.parse(await AS.getItem(KEY))[0].text).toBe("물 주세요");
  });

  it("공백만 있는 글은 기록하지 않음", async () => {
    const { m, AS } = fresh();
    await m.addRecentTranslation({ text: "   ", result: "x", source: "ko" });
    await flush();
    expect(await AS.getItem(KEY)).toBeNull();
  });

  it("결과가 비면 기록하지 않음", async () => {
    const { m, AS } = fresh();
    await m.addRecentTranslation({ text: "안녕", result: "", source: "ko" });
    expect(await AS.getItem(KEY)).toBeNull();
  });

  it("같은 문장은 맨 앞으로 옮기고 중복 없음", async () => {
    const { m, AS } = fresh();
    await m.addRecentTranslation({ text: "A", result: "a", source: "ko" });
    await m.addRecentTranslation({ text: "B", result: "b", source: "ko" });
    await m.addRecentTranslation({ text: "A", result: "a2", source: "ko" });
    await flush();
    const saved = JSON.parse(await AS.getItem(KEY));
    expect(saved.map((r: any) => r.text)).toEqual(["A", "B"]);
    expect(saved[0].result).toBe("a2");
  });

  it("공백만 다른 같은 문장도 하나로 합침", async () => {
    const { m, AS } = fresh();
    await m.addRecentTranslation({ text: "A", result: "a", source: "ko" });
    await m.addRecentTranslation({ text: " A ", result: "a", source: "ko" });
    await flush();
    expect(JSON.parse(await AS.getItem(KEY))).toHaveLength(1);
  });

  it("최대 5개, 오래된 것부터 밀려남", async () => {
    const { m, AS } = fresh();
    for (const t of ["1", "2", "3", "4", "5", "6", "7"]) await m.addRecentTranslation({ text: t, result: t, source: "ja" });
    await flush();
    expect(JSON.parse(await AS.getItem(KEY)).map((r: any) => r.text)).toEqual(["7", "6", "5", "4", "3"]);
  });

  it("저장소에 있던 기록 뒤에 이어 붙임", async () => {
    const { m, AS } = fresh();
    await AS.setItem(KEY, JSON.stringify([{ text: "old", result: "o", source: "ko", at: 1 }]));
    await m.addRecentTranslation({ text: "new", result: "n", source: "ko" });
    await flush();
    expect(JSON.parse(await AS.getItem(KEY)).map((r: any) => r.text)).toEqual(["new", "old"]);
  });

  it("저장소 값이 깨진 JSON이면 빈 목록에서 시작", async () => {
    const { m, AS } = fresh();
    await AS.setItem(KEY, "{broken");
    await m.addRecentTranslation({ text: "x", result: "y", source: "ko" });
    await flush();
    expect(JSON.parse(await AS.getItem(KEY)).map((r: any) => r.text)).toEqual(["x"]);
  });

  it("저장소 값이 배열이 아니면 빈 목록 취급", async () => {
    const { m, AS } = fresh();
    await AS.setItem(KEY, JSON.stringify({ text: "obj" }));
    await m.addRecentTranslation({ text: "x", result: "y", source: "ko" });
    await flush();
    expect(JSON.parse(await AS.getItem(KEY))).toHaveLength(1);
  });

  it("읽기 실패(getItem reject)여도 기록은 진행", async () => {
    const { m, AS } = fresh();
    AS.getItem.mockRejectedValueOnce(new Error("io"));
    await m.addRecentTranslation({ text: "x", result: "y", source: "ko" });
    await flush();
    expect(AS.setItem).toHaveBeenCalled();
  });

  it("쓰기 실패(setItem reject)는 던지지 않음", async () => {
    const { m, AS } = fresh();
    AS.setItem.mockRejectedValueOnce(new Error("full"));
    await expect(m.addRecentTranslation({ text: "x", result: "y", source: "ko" })).resolves.toBeUndefined();
  });

  it("저장소는 처음 한 번만 읽음(캐시)", async () => {
    const { m, AS } = fresh();
    await m.addRecentTranslation({ text: "a", result: "a", source: "ko" });
    await m.addRecentTranslation({ text: "b", result: "b", source: "ko" });
    expect(AS.getItem).toHaveBeenCalledTimes(1);
  });

});

describe("useRecentTranslations", () => {
  it("처음엔 빈 목록, 저장소가 비어도 빈 목록", async () => {
    const { m } = fresh();
    const { result } = renderHook(() => m.useRecentTranslations());
    expect(result.current.recent).toEqual([]);
    await act(flush);
    expect(result.current.recent).toEqual([]);
  });

  it("저장된 기록을 불러옴", async () => {
    const { m, AS } = fresh();
    await AS.setItem(KEY, JSON.stringify([{ text: "s", result: "r", source: "ja", at: 5 }]));
    const { result } = renderHook(() => m.useRecentTranslations());
    await waitFor(() => expect(result.current.recent).toHaveLength(1));
    expect(result.current.recent[0].text).toBe("s");
  });

  it("add로 기록하면 화면 목록이 바로 바뀜", async () => {
    const { m } = fresh();
    const { result } = renderHook(() => m.useRecentTranslations());
    await act(flush);
    await act(async () => {
      await result.current.add({ text: "새", result: "新", source: "ko" });
    });
    expect(result.current.recent.map((r) => r.text)).toEqual(["새"]);
  });

  it("다른 곳에서 기록해도 열린 훅 둘 다 반영", async () => {
    const { m } = fresh();
    const a = renderHook(() => m.useRecentTranslations());
    const b = renderHook(() => m.useRecentTranslations());
    await act(flush);
    await act(async () => {
      await m.addRecentTranslation({ text: "x", result: "y", source: "ko" });
    });
    expect(a.result.current.recent).toHaveLength(1);
    expect(b.result.current.recent).toHaveLength(1);
  });

  it("캐시가 차 있으면 다시 열 때 첫 값부터 목록", async () => {
    const { m } = fresh();
    await m.addRecentTranslation({ text: "x", result: "y", source: "ko" });
    const { result } = renderHook(() => m.useRecentTranslations());
    expect(result.current.recent).toHaveLength(1);
  });

  it("내려간 훅은 더 이상 갱신받지 않음(오류 없음)", async () => {
    const { m } = fresh();
    const { result, unmount } = renderHook(() => m.useRecentTranslations());
    await act(flush);
    unmount();
    await m.addRecentTranslation({ text: "x", result: "y", source: "ko" });
    expect(result.current.recent).toEqual([]);
  });

  it("add에 빈 글을 넣으면 목록 그대로", async () => {
    const { m } = fresh();
    const { result } = renderHook(() => m.useRecentTranslations());
    await act(flush);
    await act(async () => {
      await result.current.add({ text: " ", result: "y", source: "ko" });
    });
    expect(result.current.recent).toEqual([]);
  });
});

describe("recentDayLabel", () => {
  const { recentDayLabel } = require("@/screens/home/translation/hooks/useRecentTranslations") as Mod;
  const now = new Date(2026, 11, 25, 10, 0).getTime();
  it("같은 날은 오늘", () => expect(recentDayLabel(new Date(2026, 11, 25, 0, 1).getTime(), now)).toBe("오늘"));
  it("미래 시각도 오늘", () => expect(recentDayLabel(now + 3 * 86400000, now)).toBe("오늘"));
  it("어제 23:59는 어제", () => expect(recentDayLabel(new Date(2026, 11, 24, 23, 59).getTime(), now)).toBe("어제"));
  it("자정 직후 기준 어제 00:00도 어제", () =>
    expect(recentDayLabel(new Date(2026, 11, 24, 0, 0).getTime(), new Date(2026, 11, 25, 0, 0).getTime())).toBe("어제"));
  it("이틀 전은 2일 전", () => expect(recentDayLabel(new Date(2026, 11, 23, 12).getTime(), now)).toBe("2일 전"));
  it("달 넘어가는 경계", () =>
    expect(recentDayLabel(new Date(2026, 10, 30, 12).getTime(), new Date(2026, 11, 1, 1).getTime())).toBe("어제"));
  it("해 넘어가는 경계", () =>
    expect(recentDayLabel(new Date(2025, 11, 31, 22).getTime(), new Date(2026, 0, 2, 1).getTime())).toBe("2일 전"));
  it("오래전은 N일 전", () => expect(recentDayLabel(new Date(2026, 10, 25, 10).getTime(), now)).toBe("30일 전"));
});
