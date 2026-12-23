import { Post } from "@/contexts/CommunityContext";

// 게시판 key → 화면 표시명. 화면마다 따로 삼항식으로 매핑하다가 "free"가 그대로 노출되거나
// 쇼핑/애니 글이 "질문"으로 표시되는 문제가 있어서 한 곳으로 모음
export const CATEGORY_LABELS: Record<string, string> = {
  free: "자유게시판",
  review: "여행후기",
  question: "질문 Q&A",
  food: "맛집 추천",
  info: "애니 성지",
  shopping: "쇼핑 성지",
};

// 타비톡 게시판 버튼 — 여섯 개가 한 줄에 들어가도록 짧은 이름을 따로 둠
export const BOARDS = [
  { key: "free", label: "자유게시판", short: "자유", },
  { key: "review", label: "여행후기", short: "후기", },
  { key: "question", label: "질문 Q&A", short: "질문", },
  { key: "food", label: "맛집 추천", short: "맛집", },
  { key: "info", label: "애니 성지", short: "애니", },
  { key: "shopping", label: "쇼핑 성지", short: "쇼핑", },
] as const;

// 이벤트 게시판(key가 event_로 시작) 이름 — useEventBoards가 받아 오면 채움. 닫힌 이벤트 글은 "이벤트"로 보임
const EVENT_LABELS: Record<string, string> = {};
export function registerEventBoards(list: { key: string; title: string }[]) {
  list.forEach((e) => (EVENT_LABELS[e.key] = e.title));
}

export function getCategoryLabel(category?: string | null) {
  if (!category) return "";
  if (category.startsWith("event_")) return EVENT_LABELS[category] ?? "이벤트";
  return CATEGORY_LABELS[category] ?? category;
}

// 글 상세 머리의 게시판 이름은 짧은 이름(와이어프레임 ⑪ "질문") — 목록 칩·글쓰기 칩과 같은 말을 쓰게
export function getCategoryShort(category?: string | null) {
  const b = BOARDS.find((x) => x.key === category);
  return b ? b.short : getCategoryLabel(category);
}

export function selectHotPosts(posts: Post[], limit = 5) {
  return [...posts]
    .sort((a, b) => {
      const scoreA = a.likesCount * 2 + a.commentsCount + a.views * 0.1;
      const scoreB = b.likesCount * 2 + b.commentsCount + b.views * 0.1;
      return scoreB - scoreA;
    })
    .slice(0, limit);
}

export function selectLatestPosts(posts: Post[], limit = 5) {
  return [...posts]
    .sort(
      (a, b) =>
        new Date(b.created_at).getTime() -
        new Date(a.created_at).getTime()
    )
    .slice(0, limit);
}

export function selectBoardPosts(posts: Post[], boardKey: string) {
  return posts.filter((p) => p.category === boardKey);
}
