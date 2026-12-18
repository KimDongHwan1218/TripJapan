// 니루톡 글 상세 댓글 — 서버에서 받은 목록과 화면에서 방금 바꾼 것을 합침.
// 서버가 깨는 동안(30~60초) 목록을 기다리면서 댓글을 쓰거나 지우면, 그 전에 보낸 요청의 늦은 응답이
// 목록을 통째로 덮어 방금 쓴 댓글이 사라지고(서버엔 있음) 지운 댓글이 되살아났음(2026-12-18 52회차)
export type CommentLike = { id: number };

export function mergeLoadedComments<T extends CommentLike>(
  server: T[],
  prev: T[],
  addedIds: ReadonlySet<number>,
  removedIds: ReadonlySet<number>,
): T[] {
  const serverIds = new Set(server.map((c) => c.id));
  const kept = server.filter((c) => !removedIds.has(c.id));
  const added = prev.filter((c) => addedIds.has(c.id) && !serverIds.has(c.id) && !removedIds.has(c.id));
  return [...kept, ...added];
}
