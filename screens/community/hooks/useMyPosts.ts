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
    if (!userId) return;
    fetchMyPosts();
  }, [userId]);

  async function fetchMyPosts() {
    // 로그인 안 됨(userId 없음)이면 받지 않음 — 다시 받기(포커스·당겨서 새로고침)는 이 검사 없이 불려서
    // user_id 없는 전체 글 주소로 100개씩 10쪽(1,000개)을 받은 뒤 아래 거르기로 전부 버렸음(2026-12-26 니루톡 하위 화면 리뷰)
    if (!userId) {
      seq.current++;
      setLoading(false);
      return;
    }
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
