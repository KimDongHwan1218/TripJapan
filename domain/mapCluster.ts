// 지도 핀 묶기. 화면을 격자로 나눠 같은 칸의 핀을 하나로 합침 — 한 화면에 핀이 10개 안팎만 보이게.
// 격자는 지도 좌표에 고정돼 있어서 지도를 옮겨도 묶음이 흔들리지 않음. 확대하면 칸이 작아져 자연히 풀림.
const COLS = 3;
const ROWS = 3;
const SAME_POINT = 0.0002; // 약 20m. 이보다 좁게 모인 묶음은 확대해도 풀리지 않음

type Point = { latitude: number; longitude: number };
type Region = { latitudeDelta: number; longitudeDelta: number };

export type Cluster<T> = {
  key: string;
  latitude: number;
  longitude: number;
  items: T[];
  samePoint: boolean; // 확대 대신 목록으로 보여줘야 하는 묶음(한 건물에 여러 곳)
};

export function clusterPoints<T extends Point>(items: T[], region: Region): Cluster<T>[] {
  // 지도가 아직 크기를 못 잡았을 때 등 delta가 0(또는 음수·NaN)이면 칸 크기가 0이라 floor(x/0)=Infinity로
  // 모든 핀이 한 칸에 몰림 — 묶지 않고 하나씩 돌려준다
  if (!(region.latitudeDelta > 0) || !(region.longitudeDelta > 0)) {
    return items.map((item, i) => ({ key: `p${i}`, latitude: item.latitude, longitude: item.longitude, items: [item], samePoint: true }));
  }
  const cellLat = region.latitudeDelta / ROWS;
  const cellLng = region.longitudeDelta / COLS;
  const cells = new Map<string, T[]>();
  for (const item of items) {
    const key = `${Math.floor(item.latitude / cellLat)}:${Math.floor(item.longitude / cellLng)}`;
    const cell = cells.get(key);
    if (cell) cell.push(item);
    else cells.set(key, [item]);
  }
  return [...cells.entries()].map(([key, group]) => {
    const lats = group.map((p) => p.latitude);
    const lngs = group.map((p) => p.longitude);
    return {
      key,
      latitude: lats.reduce((a, b) => a + b, 0) / group.length,
      longitude: lngs.reduce((a, b) => a + b, 0) / group.length,
      items: group,
      samePoint: Math.max(...lats) - Math.min(...lats) < SAME_POINT && Math.max(...lngs) - Math.min(...lngs) < SAME_POINT,
    };
  });
}
