// 21차 — 번역 첫 화면 '최근' 한 줄(useRecentTranslations·addRecentTranslation·recentDayLabel) + 번역 방향 막대(LanguageBar).
// 폰에만 저장, 같은 문장은 맨 앞으로, 5개까지, 빈 글·빈 결과는 기록 안 함, 깨진 저장값·저장 실패에도 크래시 없음.
// 모듈 캐시가 파일 안에서 이어지므로(resetModules는 React 사본이 갈라짐) 테스트 순서에 기대는 부분은 isolateModules로 따로.
// 2026-12-24 오토파일럿(tests-screens-21). 공통 목은 __tests__/jest.setup.tsx
import React from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { renderHook, act, waitFor, render, screen, fireEvent } from "@testing-library/react-native";
import { useRecentTranslations, addRecentTranslation, recentDayLabel } from "@/screens/home/translation/hooks/useRecentTranslations";
import LanguageBar from "@/screens/home/translation/components/LanguageBar";

const KEY = "recentTranslations:v1";
const KANA = /[\u3040-\u30ff]/;

describe("useRecentTranslations", () => {
  test("저장값이 깨졌으면 빈 목록으로 시작(크래시 없음)", async () => {
    await AsyncStorage.setItem(KEY, "{깨짐");
    const { result } = renderHook(() => useRecentTranslations());
    await act(async () => {});
    expect(result.current.recent).toEqual([]);
  });

  test("기록하면 앞에 붙고, 같은 문장(앞뒤 공백 무시)은 맨 앞으로 옮김, 5개까지, 다른 화면의 훅도 같이 바뀜", async () => {
    const a = renderHook(() => useRecentTranslations());
    const b = renderHook(() => useRecentTranslations());
    await act(async () => {});
    for (const t of ["하나", "둘", "셋", "넷", "다섯", "여섯"]) {
      await act(async () => {
        await a.result.current.add({ text: t, result: `${t}-ja`, source: "ko" });
      });
    }
    expect(a.result.current.recent.map((r) => r.text)).toEqual(["여섯", "다섯", "넷", "셋", "둘"]);
    await act(async () => {
      await addRecentTranslation({ text: "  셋 ", result: "셋-ja2", source: "ko" });
    });
    expect(a.result.current.recent.map((r) => r.text)).toEqual(["셋", "여섯", "다섯", "넷", "둘"]);
    expect(a.result.current.recent[0].result).toBe("셋-ja2");
    expect(b.result.current.recent).toBe(a.result.current.recent);
    await waitFor(async () => expect(JSON.parse((await AsyncStorage.getItem(KEY)) as string)).toHaveLength(5));
  });

  test("빈 글·공백만·빈 결과는 기록 안 함", async () => {
    const { result } = renderHook(() => useRecentTranslations());
    await act(async () => {});
    const before = result.current.recent;
    await act(async () => {
      await addRecentTranslation({ text: "", result: "x", source: "ko" });
      await addRecentTranslation({ text: "   ", result: "x", source: "ko" });
      await addRecentTranslation({ text: "안녕", result: "", source: "ko" });
    });
    expect(result.current.recent).toBe(before);
  });

  test("기기 저장이 실패해도 화면 목록은 바뀌고 예외가 새지 않음", async () => {
    jest.mocked(AsyncStorage.setItem).mockRejectedValueOnce(new Error("disk full"));
    const { result } = renderHook(() => useRecentTranslations());
    await act(async () => {});
    await act(async () => {
      await result.current.add({ text: "こんにちは", result: "안녕하세요", source: "ja" });
    });
    expect(result.current.recent[0]).toMatchObject({ text: "こんにちは", source: "ja" });
  });

  test("언마운트한 훅은 더 이상 안 바뀜(리스너 해제)", async () => {
    const { result, unmount } = renderHook(() => useRecentTranslations());
    await act(async () => {});
    const snap = result.current.recent;
    unmount();
    await act(async () => {
      await addRecentTranslation({ text: "새 문장", result: "r", source: "ko" });
    });
    expect(result.current.recent).toBe(snap);
  });

  test("저장값이 배열이 아니면(옛 모양) 빈 목록으로 보고 새로 기록 — 새 모듈 사본에서", async () => {
    let mod!: typeof import("@/screens/home/translation/hooks/useRecentTranslations");
    let storage!: typeof AsyncStorage;
    jest.isolateModules(() => {
      storage = require("@react-native-async-storage/async-storage");
      mod = require("@/screens/home/translation/hooks/useRecentTranslations");
    });
    await storage.setItem(KEY, JSON.stringify({ text: "옛" }));
    await mod.addRecentTranslation({ text: "첫", result: "r", source: "ko" });
    const saved = JSON.parse((await storage.getItem(KEY)) as string);
    expect(saved.map((r: { text: string }) => r.text)).toEqual(["첫"]);
  });
});

describe("recentDayLabel", () => {
  const now = new Date(2026, 11, 24, 0, 30).getTime(); // 12-24 00:30 (기기 시간)
  test("날짜 경계 기준 — 30분 전이라도 어제면 '어제'", () => {
    expect(recentDayLabel(new Date(2026, 11, 24, 0, 1).getTime(), now)).toBe("오늘");
    expect(recentDayLabel(new Date(2026, 11, 23, 23, 59).getTime(), now)).toBe("어제");
    expect(recentDayLabel(new Date(2026, 11, 22, 0, 0).getTime(), now)).toBe("2일 전");
    expect(recentDayLabel(new Date(2026, 10, 24, 12, 0).getTime(), now)).toBe("30일 전");
  });
  test("미래 시각(기기 시계가 바뀜)은 '오늘'", () => {
    expect(recentDayLabel(new Date(2026, 11, 26).getTime(), now)).toBe("오늘");
  });
  test("연말·연초를 넘어도 하루", () => {
    expect(recentDayLabel(new Date(2026, 11, 31, 22).getTime(), new Date(2027, 0, 1, 1).getTime())).toBe("어제");
  });
});

describe("LanguageBar", () => {
  test("일본어 → 한국어 순서, 바꾸기 버튼 이름이 반대 방향을 말함, 누르면 onSwap", () => {
    const onSwap = jest.fn();
    render(<LanguageBar source="ja" onSwap={onSwap} />);
    const texts = screen.getAllByText(/어$/).map((n) => n.props.children);
    expect(texts).toEqual(["일본어", "한국어"]);
    fireEvent.press(screen.getByLabelText("한국어에서 일본어로 번역 방향 바꾸기"));
    expect(onSwap).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(screen.toJSON())).not.toMatch(KANA);
  });
  test("한국어가 출발이면 한국어 → 일본어", () => {
    render(<LanguageBar source="ko" onSwap={() => {}} />);
    expect(screen.getAllByText(/어$/).map((n) => n.props.children)).toEqual(["한국어", "일본어"]);
    expect(screen.getByLabelText("일본어에서 한국어로 번역 방향 바꾸기")).toBeTruthy();
  });
});
