import { ENV } from "@/config/env";
import type { Post } from "@/contexts/CommunityContext";
import { sessionFetch } from "@/utils/sessionFetch";

// 니루톡 글 목록 받기를 한곳에 — 예전엔 CommunityContext(게시판 첫 쪽·더 보기)·인기글·글 검색·내가 쓴 글·프로필 사진이
// 저마다 주소를 만들고 likes_count → likesCount 변환을 따로 했음(코드 리뷰 2026-12-24 8번, 지난 리뷰 2번 toPost).
// 인증 방식(sessionFetch, 로그인했으면 Bearer 토큰)이 또 바뀌어도 여기만 고치면 됨.

export type ListPostsParams = {
  // 게시판 이름 — 없으면 전체 글(/community/posts). '전체'를 넘기지 말고 비워 둠
  category?: string;
  q?: string;
  userId?: string | number;
  limit: number;
  // 안 넘기면 주소에 offset을 안 붙임(글 검색은 예전부터 offset 없이 불렀음)
  offset?: number;
};

// 서버는 likes_count/comments_count로 주는데 화면(FeedRow 등)은 likesCount/commentsCount를 읽음
export function toPost(raw: any): Post {
  return { ...raw, likesCount: raw.likes_count ?? 0, commentsCount: raw.comments_count ?? 0 };
}

export function listPostsUrl({ category, q, userId, limit, offset }: ListPostsParams): string {
  // 게시판 이름은 예전 주소 그대로 인코딩하지 않음(서버 라우트가 한글 그대로 받음)
  const path = category ? `/community/category/${category}` : "/community/posts";
  const qs: string[] = [];
  if (q != null) qs.push(`q=${encodeURIComponent(q)}`);
  if (userId != null) qs.push(`user_id=${userId}`);
  qs.push(`limit=${limit}`);
  if (offset != null) qs.push(`offset=${offset}`);
  return `${ENV.API_BASE_URL}${path}?${qs.join("&")}`;
}

export function hotPostsUrl({ days = 7, limit = 30 }: { days?: number; limit?: number } = {}): string {
  return `${ENV.API_BASE_URL}/community/posts/hot?days=${days}&limit=${limit}`;
}

// 응답이 배열이 아니면 null — 부르는 곳마다 다르게 다뤄 왔음(게시판은 실패, 검색·프로필은 빈 목록, 내가 쓴 글은 거기서 멈춤)
async function getPosts(url: string): Promise<Post[] | null> {
  const res = await sessionFetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  return Array.isArray(data) ? data.map(toPost) : null;
}

export function listPosts(params: ListPostsParams): Promise<Post[] | null> {
  return getPosts(listPostsUrl(params));
}

// 실시간 인기글 — 순위는 서버가 매김(GET /community/posts/hot, 서버 #142)
export async function hotPosts(opts?: { days?: number; limit?: number }): Promise<Post[]> {
  const posts = await getPosts(hotPostsUrl(opts));
  if (!posts) throw new Error("bad response");
  return posts;
}
