import { clusterPoints } from "@/domain/mapCluster";

const pts = [
  { latitude: 35.68, longitude: 139.76 },
  { latitude: 35.69, longitude: 139.77 },
  { latitude: 34.69, longitude: 135.5 },
];

describe("clusterPoints", () => {
  it("정상 region이면 가까운 핀끼리 묶음", () => {
    const out = clusterPoints(pts, { latitudeDelta: 3, longitudeDelta: 3 });
    expect(out.reduce((n, c) => n + c.items.length, 0)).toBe(3);
    expect(out.length).toBeLessThan(3);
  });

  it.each([
    [0, 0.1],
    [0.1, 0],
    [-1, 0.1],
    [NaN, 0.1],
  ])("delta가 %p/%p이면 묶지 않고 하나씩", (latitudeDelta, longitudeDelta) => {
    const out = clusterPoints(pts, { latitudeDelta, longitudeDelta });
    expect(out).toHaveLength(3);
    expect(out.map((c) => c.items.length)).toEqual([1, 1, 1]);
    expect(new Set(out.map((c) => c.key)).size).toBe(3);
  });
});
