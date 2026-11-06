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
  { key: "free", label: "자유게시판", short: "자유", icon: "chatbubbles" },
  { key: "review", label: "여행후기", short: "후기", icon: "trail-sign" },
  { key: "question", label: "질문 Q&A", short: "질문", icon: "help-circle" },
  { key: "food", label: "맛집 추천", short: "맛집", icon: "restaurant" },
  { key: "info", label: "애니 성지", short: "애니", icon: "star" },
  { key: "shopping", label: "쇼핑 성지", short: "쇼핑", icon: "bag-handle" },
] as const;

export function getCategoryLabel(category?: string | null) {
  if (!category) return "";
  return CATEGORY_LABELS[category] ?? category;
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
