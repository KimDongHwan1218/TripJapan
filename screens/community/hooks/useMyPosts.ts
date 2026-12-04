import { useState, useEffect, useRef } from "react";
import { ENV } from "@/config/env";
import type { Post } from "@/contexts/CommunityContext";

const API_BASE = ENV.API_BASE_URL;
// 서버는 limit이 없으면 50개만 줌 — 예전엔 limit 없이 한 번만 받아서 글이 51개 넘으면 오래된 글이 안 보였음(2026-12-04 25회차)
const PAGE = 30;

export function useMyPosts(userId: string | undefined) {
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // 서버가 준 글 수(거르기 전) = 다음 offset. 새로고침이 끝나기 전에 온 더 받기 응답은 버림
  const offset = useRef(0);
  const seq = useRef(0);
  const moreBusy = useRef(false);

  useEffect(() => {
    if (!userId) return;
    fetchMyPosts();
  }, [userId]);

  async function fetchPage(from: number) {
    const res = await fetch(`${API_BASE}/community/posts?user_id=${userId}&limit=${PAGE}&offset=${from}`);
    if (!res.ok) throw new Error(`fetch failed: ${res.status}`);
    const data = await res.json();
    const rows: any[] = Array.isArray(data) ? data : [];
    // 서버 GET /community/posts가 user_id 쿼리를 무시하고 전체 글을 돌려줘서 남의 글까지
    // "내가 쓴 글"에 뜨고 있었음 — 서버 필터가 고쳐져도 무해하도록 여기서도 한 번 거름.
    // 서버는 likes_count/comments_count로 주는데 화면은 likesCount를 읽어서 늘 0이던 것도 매핑
    const mine = rows
      .filter((p: any) => String(p.user_id) === String(userId))
      .map((p: any) => ({ ...p, likesCount: p.likes_count ?? 0, commentsCount: p.comments_count ?? 0 }));
    return { mine, got: rows.length };
  }

  async function fetchMyPosts() {
    const my = ++seq.current;
    setLoading(true);
    setError(null);
    try {
      const { mine, got } = await fetchPage(0);
      if (my !== seq.current) return;
      offset.current = got;
      setHasMore(got === PAGE);
      setPosts(mine);
    } catch (err: any) {
      if (my === seq.current) setError("게시글을 불러오지 못했어요.");
    } finally {
      if (my === seq.current) setLoading(false);
    }
  }

  async function loadMore() {
    if (!hasMore || loading || moreBusy.current) return;
    moreBusy.current = true;
    const my = seq.current;
    setLoadingMore(true);
    try {
      const { mine, got } = await fetchPage(offset.current);
      if (my !== seq.current) return;
      offset.current += got;
      setHasMore(got === PAGE);
      // 그 사이 새 글이 생기면 offset이 밀려 같은 글이 다시 올 수 있음 → id로 거름
      setPosts((prev) => {
        const seen = new Set(prev.map((p) => p.id));
        return [...prev, ...mine.filter((p: Post) => !seen.has(p.id))];
      });
    } catch {
      // 더 받기 실패는 조용히 — 다음 스크롤 때 다시 시도
    } finally {
      moreBusy.current = false;
      setLoadingMore(false);
    }
  }

  return { posts, loading, loadingMore, error, refresh: fetchMyPosts, loadMore };
}
