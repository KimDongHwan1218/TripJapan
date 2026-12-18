import { restoreSortOrder } from "@/domain/schedule";

const row = (id: number, sort_order: number | null, activity = `장소${id}`) => ({ id, sort_order, activity });

describe("restoreSortOrder — 순서 저장 실패 때 되돌리기", () => {
  it("옮긴 일정의 순서만 옮기기 전 값으로", () => {
    const before = [row(1, 0), row(2, 1), row(3, 2)];
    const current = [row(1, 2), row(2, 0), row(3, 1)];
    expect(restoreSortOrder(current, before, [2, 3, 1])).toEqual(before);
  });

  it("저장을 기다리는 사이 추가한 일정은 남김", () => {
    const before = [row(1, 0), row(2, 1)];
    const current = [row(1, 1), row(2, 0), row(9, 2)];
    const out = restoreSortOrder(current, before, [2, 1]);
    expect(out.map((s) => s.id)).toEqual([1, 2, 9]);
    expect(out.find((s) => s.id === 9)?.sort_order).toBe(2);
    expect(out.find((s) => s.id === 1)?.sort_order).toBe(0);
  });

  it("그사이 바꾼 이름·다른 날 일정은 그대로", () => {
    const before = [row(1, 0), row(2, 1), row(5, 0, "다른 날")];
    const current = [row(1, 1, "새 이름"), row(2, 0), row(5, 0, "다른 날")];
    const out = restoreSortOrder(current, before, [2, 1]);
    expect(out[0]).toEqual(row(1, 0, "새 이름"));
    expect(out[2]).toBe(current[2]);
  });

  it("옮기기 전 순서가 없던(예전) 일정은 null로", () => {
    const out = restoreSortOrder([row(1, 1), row(2, 0)], [row(1, null), row(2, null)], [2, 1]);
    expect(out.map((s) => s.sort_order)).toEqual([null, null]);
  });
});
