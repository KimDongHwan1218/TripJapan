// 편의시설 카드·필터에 쓸 짧은 사실 — 서버 info(요금·운영 시간 등)와 설명 문장에서 뽑는다.
// 데이터에 없는 값(코인락커 크기·요금·빈자리)은 만들지 않는다. 모르면 빈 값.
export type FacilityFacts = { description?: string | null; info?: { label: string; value: string }[] | null };

const val = (f: FacilityFacts, label: string) => f.info?.find((x) => x.label === label)?.value ?? "";

// 개찰구 안/밖 — "개찰구 안팎은 공식 구내도 참조"·"개찰구 안내"는 안쪽이라는 뜻이 아니라서 뺌
export function gateOf(description?: string | null): "in" | "out" | null {
  const t = description ?? "";
  if (/개찰구?\s*(밖|바깥|외(?!에))/.test(t)) return "out";
  if (/개찰구?\s*(안(?!팎|내|쪽 여부)|내(?!려))/.test(t)) return "in";
  return null;
}

// "지하 2층"·"B1" → "지하 2층", "1층" → "1층". 여러 층이면 처음 나온 것
export function floorOf(description?: string | null): string | null {
  const t = description ?? "";
  const m = t.match(/지하\s*(\d+)\s*층|\bB(\d+)\b|(\d+)\s*층/);
  if (!m) return null;
  return m[1] || m[2] ? `지하 ${m[1] ?? m[2]}층` : `${m[3]}층`;
}

// 긴 안내문에서 첫 문장만(괄호 설명은 뺌). 줄 끝 말줄임은 화면이 함
export function firstSentence(v: string): string {
  return v
    .replace(/\s*\([^)]*\)/g, "")
    .split(/\.\s|\.$|\s\/\s|;\s/)[0]
    .trim();
}

// 요금 — 카드에서는 무료/유료를 먼저. "무료 충전 서비스"처럼 무료로 시작하는 것만 무료
export const isFree = (f: FacilityFacts) => /^무료/.test(val(f, "요금"));
const is24h = (f: FacilityFacts) => /^24\s*시간/.test(val(f, "운영 시간"));

export function facilityTags(kind: string | undefined, f: FacilityFacts): string[] {
  if (kind === "locker") {
    const gate = gateOf(f.description);
    return [gate === "out" ? "개찰구 밖" : gate === "in" ? "개찰구 안" : null, floorOf(f.description)].filter((x): x is string => !!x);
  }
  const out: string[] = [];
  const way = val(f, "방식");
  if (way) out.push(way);
  if (isFree(f)) out.push("무료");
  if (/전동/.test(val(f, "자전거"))) out.push("전동");
  if (is24h(f)) out.push("24시간");
  return out;
}

export type FacilityLine = { icon: "location-outline" | "pricetag-outline" | "time-outline" | "business-outline"; text: string };
export function facilityLines(f: FacilityFacts): FacilityLine[] {
  const rows: [FacilityLine["icon"], string][] = [
    // 접힌 카드는 앞의 두 줄만 보임 — 고를 때 먼저 보는 요금·시간부터
    ["pricetag-outline", val(f, "요금")],
    ["time-outline", val(f, "운영 시간")],
    ["location-outline", (f.description ?? "").replace(/^운영사 설치\s?(맵|지도) 구역명\s*:\s*/, "")],
    ["business-outline", val(f, "서비스")],
  ];
  return rows.map(([icon, v]) => ({ icon, text: firstSentence(v) })).filter((x) => x.text);
}

export type FacilityFilter = { key: string; label: string; test: (f: FacilityFacts) => boolean };
const FILTERS: Record<string, FacilityFilter[]> = {
  locker: [
    { key: "out", label: "개찰구 밖", test: (f) => gateOf(f.description) === "out" },
    { key: "in", label: "개찰구 안", test: (f) => gateOf(f.description) === "in" },
  ],
  charging: [
    { key: "free", label: "무료", test: isFree },
    { key: "spot", label: "현장 충전", test: (f) => val(f, "방식") === "현장 충전" },
    { key: "rent", label: "보조배터리 대여", test: (f) => val(f, "방식") === "보조배터리 대여" },
    { key: "24h", label: "24시간", test: is24h },
  ],
  bicycle: [
    { key: "electric", label: "전동", test: (f) => /전동/.test(val(f, "자전거")) },
    { key: "24h", label: "24시간", test: is24h },
  ],
};
// 지금 목록에서 하나라도 맞는 필터만 — 눌러도 0곳인 칩은 보여주지 않음
export function facilityFilters(kind: string | undefined, items: FacilityFacts[]): FacilityFilter[] {
  return (FILTERS[kind ?? ""] ?? []).filter((x) => items.some(x.test));
}
