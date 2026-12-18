import { mergeLoadedComments } from "@/domain/comments";

const c = (id: number) => ({ id });

describe("mergeLoadedComments", () => {
  it("받는 사이 쓴 댓글이 서버 목록에 없으면 뒤에 남김", () => {
    expect(mergeLoadedComments([c(1), c(2)], [c(1), c(9)], new Set([9]), new Set())).toEqual([c(1), c(2), c(9)]);
  });
  it("서버 목록에 이미 있으면 한 번만", () => {
    expect(mergeLoadedComments([c(1), c(9)], [c(9)], new Set([9]), new Set())).toEqual([c(1), c(9)]);
  });
  it("받는 사이 지운 댓글은 되살리지 않음", () => {
    expect(mergeLoadedComments([c(1), c(2)], [c(1)], new Set(), new Set([2]))).toEqual([c(1)]);
  });
  it("내가 쓰지 않은 옛 댓글은 서버 목록대로 사라짐", () => {
    expect(mergeLoadedComments([c(1)], [c(1), c(3)], new Set(), new Set())).toEqual([c(1)]);
  });
});
