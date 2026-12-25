// 80차 — 최근 번역(screens/home/translation/hooks/useRecentTranslations). 모듈 안 캐시가 있어서 테스트마다 모듈을 새로 읽음.

import React from "react";
import AsyncStorageMod from "@react-native-async-storage/async-storage";
import { act, renderHook, waitFor } from "@testing-library/react-native";

type Mod = typeof import("@/screens/home/translation/hooks/useRecentTranslations");
const KEY = "recentTranslations:v1";
const AsyncStorage = AsyncStorageMod as unknown as { getItem: jest.Mock; setItem: jest.Mock; clear: () => Promise<void> };

let mod: Mod;
// 모듈 안 캐시를 비우려고 훅 모듈만 새로 읽음 — React·저장소는 바깥 것 그대로(두 벌이면 훅이 깨짐)
function reload() {
  jest.isolateModules(() => {
    jest.doMock("react", () => React);
    jest.doMock("@react-native-async-storage/async-storage", () => AsyncStorageMod);
    mod = require("@/screens/home/translation/hooks/useRecentTranslations");
  });
}

beforeEach(async () => {
  await AsyncStorage.clear();
  reload();
});

const flush = () => new Promise((r) => setTimeout(r, 0));

describe("recentDayLabel", () => {
  const now = new Date(2026, 11, 25, 10, 0).getTime();
  it("같은 날은 오늘", () => {
    expect(mod.recentDayLabel(new Date(2026, 11, 25, 0, 1).getTime(), now)).toBe("오늘");
  });
  it("자정 넘긴 바로 전날은 어제(24시간 안이어도)", () => {
    expect(mod.recentDayLabel(new Date(2026, 11, 24, 23, 59).getTime(), now)).toBe("어제");
  });
  it("이틀 전은 '2일 전'", () => {
    expect(mod.recentDayLabel(new Date(2026, 11, 23, 12).getTime(), now)).toBe("2일 전");
  });
  it("달·해를 넘겨도 날짜 차이로 셈", () => {
    expect(mod.recentDayLabel(new Date(2026, 10, 30).getTime(), new Date(2026, 11, 2).getTime())).toBe("2일 전");
    expect(mod.recentDayLabel(new Date(2025, 11, 31).getTime(), new Date(2026, 0, 1).getTime())).toBe("어제");
  });
  it("미래 시각(기기 시계가 바뀐 경우)은 오늘로", () => {
    expect(mod.recentDayLabel(now + 3 * 86400000, now)).toBe("오늘");
  });
});

describe("addRecentTranslation", () => {
  it("빈 글·공백 글·결과 없는 항목은 저장하지 않음", async () => {
    await mod.addRecentTranslation({ text: "  ", result: "x", source: "ko" });
    await mod.addRecentTranslation({ text: "안녕", result: "", source: "ko" });
    await flush();
    expect(await AsyncStorage.getItem(KEY)).toBeNull();
  });

  it("앞뒤 공백을 지우고 시각을 붙여 저장", async () => {
    jest.spyOn(Date, "now").mockReturnValue(1234);
    await mod.addRecentTranslation({ text: " 안녕 ", result: "こんにちは", source: "ko" });
    await flush();
    const saved = JSON.parse((await AsyncStorage.getItem(KEY))!);
    expect(saved).toEqual([{ text: "안녕", result: "こんにちは", source: "ko", at: 1234 }]);
    (Date.now as jest.Mock).mockRestore();
  });

  it("같은 문장은 맨 앞으로 옮기고 중복 없음", async () => {
    await mod.addRecentTranslation({ text: "a", result: "1", source: "ko" });
    await mod.addRecentTranslation({ text: "b", result: "2", source: "ko" });
    await mod.addRecentTranslation({ text: "a", result: "3", source: "ko" });
    await flush();
    const saved = JSON.parse((await AsyncStorage.getItem(KEY))!);
    expect(saved.map((r: { text: string }) => r.text)).toEqual(["a", "b"]);
    expect(saved[0].result).toBe("3");
  });

  it("최대 5개까지만 남김(오래된 것부터 버림)", async () => {
    for (const t of ["1", "2", "3", "4", "5", "6", "7"]) {
      await mod.addRecentTranslation({ text: t, result: t, source: "ja" });
    }
    await flush();
    const saved = JSON.parse((await AsyncStorage.getItem(KEY))!);
    expect(saved.map((r: { text: string }) => r.text)).toEqual(["7", "6", "5", "4", "3"]);
  });

  it("이미 저장된 목록 뒤에 이어 붙임", async () => {
    await AsyncStorage.setItem(KEY, JSON.stringify([{ text: "old", result: "o", source: "ko", at: 1 }]));
    reload();
    await mod.addRecentTranslation({ text: "new", result: "n", source: "ko" });
    await flush();
    const saved = JSON.parse((await AsyncStorage.getItem(KEY))!);
    expect(saved.map((r: { text: string }) => r.text)).toEqual(["new", "old"]);
  });

  it("저장된 값이 배열이 아니면 빈 목록으로 시작", async () => {
    await AsyncStorage.setItem(KEY, JSON.stringify({ broken: true }));
    await mod.addRecentTranslation({ text: "x", result: "y", source: "ko" });
    await flush();
    expect(JSON.parse((await AsyncStorage.getItem(KEY))!)).toHaveLength(1);
  });

  it("저장된 값이 깨진 JSON이어도 죽지 않고 빈 목록으로", async () => {
    await AsyncStorage.setItem(KEY, "{not json");
    await expect(mod.addRecentTranslation({ text: "x", result: "y", source: "ko" })).resolves.toBeUndefined();
  });
});

describe("useRecentTranslations", () => {
  it("저장된 목록을 읽어 보여 줌", async () => {
    await AsyncStorage.setItem(KEY, JSON.stringify([{ text: "s", result: "r", source: "ko", at: 5 }]));
    const { result } = renderHook(() => mod.useRecentTranslations());
    await waitFor(() => expect(result.current.recent).toHaveLength(1));
    expect(result.current.recent[0].text).toBe("s");
  });

  it("빈 저장소면 빈 목록", async () => {
    const { result } = renderHook(() => mod.useRecentTranslations());
    await act(flush);
    expect(result.current.recent).toEqual([]);
  });

  it("add로 넣으면 훅 값이 바로 바뀜", async () => {
    const { result } = renderHook(() => mod.useRecentTranslations());
    await act(flush);
    await act(async () => {
      await result.current.add({ text: "번역", result: "翻訳", source: "ko" });
    });
    expect(result.current.recent.map((r) => r.text)).toEqual(["번역"]);
  });

  it("다른 화면에서 넣은 것도 구독 중인 모든 훅에 알림", async () => {
    const a = renderHook(() => mod.useRecentTranslations());
    const b = renderHook(() => mod.useRecentTranslations());
    await act(flush);
    await act(async () => {
      await mod.addRecentTranslation({ text: "공유", result: "共有", source: "ko" });
    });
    expect(a.result.current.recent[0].text).toBe("공유");
    expect(b.result.current.recent[0].text).toBe("공유");
  });

  it("언마운트한 훅은 더 이상 알림을 받지 않음(경고 없음)", async () => {
    const a = renderHook(() => mod.useRecentTranslations());
    await act(flush);
    a.unmount();
    await act(async () => {
      await mod.addRecentTranslation({ text: "뒤", result: "後", source: "ko" });
    });
    // 새로 마운트하면 캐시에서 바로 받음
    const b = renderHook(() => mod.useRecentTranslations());
    expect(b.result.current.recent[0].text).toBe("뒤");
  });

  it("add 함수는 렌더가 바뀌어도 같은 참조", async () => {
    const { result, rerender } = renderHook(() => mod.useRecentTranslations());
    const first = result.current.add;
    rerender({});
    await act(flush);
    expect(result.current.add).toBe(first);
  });
});
