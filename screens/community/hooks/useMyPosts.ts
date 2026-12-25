import { useState, useEffect, useRef } from "react";
import type { Post } from "@/contexts/CommunityContext";
import { listPosts } from "@/services/community";

export function useMyPosts(userId: string | undefined) {
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // 요청 번호 — 처음 받기(쪽 여러 개라 느림)가 끝나기 전에 글을 지우고 돌아오면 포커스 새로고침이 먼저 끝나고,
  // 늦게 온 처음 응답(지우기 전 목록)이 덮어 지운 글이 되살아났음 + 먼저 끝난 쪽이 로딩을 꺼 버림(53회차 버그 찾기)
  // → 마지막 요청만 반영
  const seq = useRef(0);

  useEffect(() => {
    // 로그아웃(userId 없음)이면 지난 사람 글을 비움 — 전엔 그대로 남아 다음 사람이 남의 '내 글'을 볼 수 있었음(화면 테스트 57차 의심점).
    // 요청 번호도 올려 받던 중인 지난 사람 응답이 늦게 와도 버림
    if (!userId) {
      seq.current++;
      setPosts([]);
      setError(null);
      setLoading(false);
      return;
    }
    fetchMyPosts();
  }, [userId]);

  async function fetchMyPosts() {
    const my = ++seq.current;
    setLoading(true);
    setError(null);
    try {
      // limit 없이 부르면 서버가 50개에서 끊어서(최대 100) 글이 50개 넘는 사람은 '내가 쓴 글'이 조용히 잘렸음(23회차 API 대조)
      // → 100개씩 끝까지(안전하게 1,000개까지) 받음
      const PAGE = 100;
      const data: Post[] = [];
      for (let offset = 0; offset < 1000; offset += PAGE) {
        const page = await listPosts({ userId, limit: PAGE, offset });
        if (!page) break;
        data.push(...page);
        if (page.length < PAGE) break;
      }
      // 서버 GET /community/posts가 user_id 쿼리를 무시하고 전체 글을 돌려줘서 남의 글까지
      // "내가 쓴 글"에 뜨고 있었음 — 서버 필터가 고쳐져도 무해하도록 여기서도 한 번 거름.
      // 서버는 likes_count/comments_count로 주는데 화면은 likesCount를 읽어서 늘 0이던 것도 매핑
      // 받는 사이 새 글을 쓰면 쪽 경계에서 같은 글이 두 번 올 수 있어 id로 한 번만(23회차 리뷰)
      // (likesCount 변환은 services/community toPost에서)
      const unique = [...new Map(data.map((p) => [p.id, p])).values()];
      const mine = unique.filter((p) => String(p.user_id) === String(userId));
      if (my !== seq.current) return;
      setPosts(mine);
    } catch (err: any) {
      if (my !== seq.current) return;
      setError("게시글을 불러오지 못했어요.");
    } finally {
      if (my === seq.current) setLoading(false);
    }
  }

  return { posts, loading, error, refresh: fetchMyPosts };
}
