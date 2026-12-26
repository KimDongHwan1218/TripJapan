import { useCallback, useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

// 최근 번역 — 번역 첫 화면 "최근" 한 줄용(와이어프레임 ⑬, 2026-12-18).
// 폰에만 저장(서버 일 없음). 번역이 끝났거나 자주 쓰는 문장을 눌렀을 때 기록하고, 같은 문장은 맨 앞으로 옮김.
// 화면엔 한 줄만 보이지만 몇 개 더 둬서 나중에 목록으로 늘릴 수 있게 함.

export type RecentTranslation = {
  text: string; // 입력한 글(한국어 또는 받은 일본어)
  result: string; // 번역 결과
  source: "ko" | "ja";
  at: number; // 기록 시각(ms)
};

const KEY = "recentTranslations:v1";
const MAX = 5;

let cache: RecentTranslation[] | null = null;
let loading: Promise<RecentTranslation[]> | null = null;
const listeners = new Set<(v: RecentTranslation[]) => void>();

// 읽기 실패 표시. 예전엔 실패하면 cache=[]로 굳어, 다음 기록 때 새 한 건만 저장해 폰에 있던 최근 번역을 덮어썼음
// (화면 테스트 91차 의심점) → 실패는 캐시하지 않고(다음에 다시 읽음), 못 읽은 상태에선 저장소에 쓰지 않음.
let readFailed = false;

function load(): Promise<RecentTranslation[]> {
  if (cache) return Promise.resolve(cache);
  if (!loading) {
    loading = AsyncStorage.getItem(KEY)
      .then((raw) => {
        const v = raw ? (JSON.parse(raw) as RecentTranslation[]) : [];
        cache = Array.isArray(v) ? v : [];
        readFailed = false;
        return cache;
      })
      .catch(() => {
        readFailed = true;
        loading = null;
        return [] as RecentTranslation[];
      });
  }
  return loading;
}

// 못 읽은 동안 화면에만 보일 기록(저장소엔 안 씀)
let unsaved: RecentTranslation[] = [];

export async function addRecentTranslation(item: Omit<RecentTranslation, "at">) {
  const text = item.text.trim();
  if (!text || !item.result) return;
  const cur = await load();
  const base = readFailed ? unsaved : cur;
  const next = [{ ...item, text, at: Date.now() }, ...base.filter((r) => r.text !== text)].slice(0, MAX);
  listeners.forEach((l) => l(next));
  if (readFailed) {
    unsaved = next;
    return;
  }
  cache = next;
  AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
}

export function useRecentTranslations() {
  const [recent, setRecent] = useState<RecentTranslation[]>(cache ?? []);
  useEffect(() => {
    let alive = true;
    load().then((v) => alive && setRecent(v));
    listeners.add(setRecent);
    return () => {
      alive = false;
      listeners.delete(setRecent);
    };
  }, []);
  const add = useCallback((item: Omit<RecentTranslation, "at">) => addRecentTranslation(item), []);
  return { recent, add };
}

// "오늘 / 어제 / N일 전" — 날짜 경계는 기기 시간 기준
export function recentDayLabel(at: number, now = Date.now()): string {
  const day = (t: number) => {
    const d = new Date(t);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  };
  const diff = Math.round((day(now) - day(at)) / 86400000);
  if (diff <= 0) return "오늘";
  if (diff === 1) return "어제";
  return `${diff}일 전`;
}
