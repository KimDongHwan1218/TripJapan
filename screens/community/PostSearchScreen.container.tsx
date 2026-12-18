import { useEffect, useRef, useState } from "react";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { ENV } from "@/config/env";
import type { Post } from "@/contexts/CommunityContext";
import type { CommunityStackParamList } from "@/navigation/CommunityStackNavigator";
import PostSearchView from "./PostSearchScreen.view";

type Nav = NativeStackNavigationProp<CommunityStackParamList>;

const PAGE = 30;
const MIN_LEN = 2; // 서버도 2자 미만은 검색어를 무시(routes/community.js listPosts)

// 타비톡 글 검색(FN-086, 2026-12-02 오토파일럿). 서버 GET /community/posts?q= 가 제목·본문에서 찾음.
// 입력 300ms 뒤 요청(IMPROVEMENTS 검색 디바운스와 같게), 늦게 온 옛 응답이 새 결과를 덮지 않게 요청 번호로 거름.
export default function PostSearchScreenContainer() {
  const navigation = useNavigation<Nav>();
  const [query, setQuery] = useState("");
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const seq = useRef(0);

  useEffect(() => {
    const term = query.trim();
    const my = ++seq.current;
    if (term.length < MIN_LEN) {
      setPosts([]);
      setLoading(false);
      setFailed(false);
      return;
    }
    setLoading(true);
    setFailed(false); // 앞 검색어 실패 문구가 새 검색어를 받는 동안 스피너 밑에 남지 않게
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`${ENV.API_BASE_URL}/community/posts?q=${encodeURIComponent(term)}&limit=${PAGE}`);
        if (!res.ok) throw new Error(String(res.status));
        const data = await res.json();
        if (my !== seq.current) return;
        // 서버는 likes_count/comments_count로 줌 — 목록 줄(FeedRow)은 likesCount를 읽음(useMyPosts와 같은 매핑)
        // 검색어를 아직 모르는 옛 서버는 전체 글을 주므로 제목·본문에 검색어가 있는 것만 한 번 더 거름
        const lower = term.toLowerCase();
        const list = (Array.isArray(data) ? data : [])
          .filter((p: any) => `${p.title ?? ""} ${p.content ?? ""}`.toLowerCase().includes(lower))
          .map((p: any) => ({ ...p, likesCount: p.likes_count ?? 0, commentsCount: p.comments_count ?? 0 }));
        setPosts(list);
        setFailed(false);
      } catch {
        if (my !== seq.current) return;
        // 앞 검색어 결과를 비움 — 안 비우면 목록이 있어 실패 문구(빈 목록 자리)가 안 보이고,
        // 옛 검색어 결과가 새 검색어 결과처럼 남았음(53회차 버그 찾기)
        setPosts([]);
        setFailed(true);
      } finally {
        if (my === seq.current) setLoading(false);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [query]);

  return (
    <PostSearchView
      query={query}
      onChangeQuery={setQuery}
      posts={posts}
      loading={loading}
      failed={failed}
      tooShort={query.trim().length < MIN_LEN}
      onBack={() => navigation.goBack()}
      onPressPost={(postId) => navigation.navigate("PostDetailScreen", { postId })}
    />
  );
}
