import { hasFixedTimes, routeLengthKm, suggestRouteOrder } from "@/domain/routeOrder";

// 도쿄 실제 좌표: 도쿄역 → 시부야 → 아사쿠사 → 신주쿠 순서는 서쪽·동쪽을 오가서 김
const tokyoSt = { id: "tokyo", latitude: 35.6812, longitude: 139.7671 };
const shibuya = { id: "shibuya", latitude: 35.658, longitude: 139.7016 };
const asakusa = { id: "asakusa", latitude: 35.7148, longitude: 139.7967 };
const shinjuku = { id: "shinjuku", latitude: 35.6896, longitude: 139.7006 };

describe("suggestRouteOrder", () => {
  it("첫 장소는 고정하고 오가는 순서를 줄임", () => {
    const r = suggestRouteOrder([tokyoSt, shibuya, asakusa, shinjuku]);
    expect(r.order[0].id).toBe("tokyo");
    expect(r.afterKm).toBeLessThan(r.beforeKm);
    expect(r.order.map((p) => p.id)).toEqual(["tokyo", "asakusa", "shinjuku", "shibuya"]);
    expect(r.worthIt).toBe(true);
  });

  it("이미 좋은 순서면 그대로·제안 안 함", () => {
    const r = suggestRouteOrder([tokyoSt, asakusa, shinjuku, shibuya]);
    expect(r.order.map((p) => p.id)).toEqual(["tokyo", "asakusa", "shinjuku", "shibuya"]);
    expect(r.worthIt).toBe(false);
  });

  it("좌표 없는 일정은 원래 순서대로 맨 뒤", () => {
    const r = suggestRouteOrder([tokyoSt, { id: "x", latitude: null, longitude: null }, shibuya, { id: "y" }, asakusa, shinjuku]);
    expect(r.order.slice(-2).map((p) => p.id)).toEqual(["x", "y"]);
    expect(r.order).toHaveLength(6);
  });

  it("좌표 있는 곳이 2곳 이하면 바꾸지 않음", () => {
    const r = suggestRouteOrder([shibuya, tokyoSt]);
    expect(r.order.map((p) => p.id)).toEqual(["shibuya", "tokyo"]);
    expect(r.worthIt).toBe(false);
  });

  it("10곳 무작위도 최근접보다 나쁘지 않고 모든 장소를 한 번씩", () => {
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const pts = Array.from({ length: 10 }, (_, i) => ({ id: i, latitude: 35.6 + rnd() * 0.15, longitude: 139.65 + rnd() * 0.2 }));
    const r = suggestRouteOrder(pts);
    expect(new Set(r.order.map((p) => p.id)).size).toBe(10);
    expect(r.order[0].id).toBe(0);
    expect(r.afterKm).toBeLessThanOrEqual(r.beforeKm + 1e-9);
    expect(routeLengthKm(r.order)).toBeCloseTo(r.afterKm, 6);
  });
});

describe("hasFixedTimes", () => {
  it("시간이 하나라도 있으면 true, 빈 글자는 없는 것", () => {
    expect(hasFixedTimes([{ time: "" }, { time: null }])).toBe(false);
    expect(hasFixedTimes([{ time: "" }, { time: "12:00" }])).toBe(true);
  });
});
