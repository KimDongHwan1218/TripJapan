import { useCallback, useEffect, useRef, useState } from "react";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { ENV } from "@/config/env";
import type { Post } from "@/contexts/CommunityContext";
import type { CommunityStackParamList } from "@/navigation/CommunityStackNavigator";
import PostSearchView from "./PostSearchScreen.view";
import { sessionFetch } from "@/utils/sessionFetch";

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
  // 마지막으로 결과를 받은 검색어 — 같은 검색어 다시 받기(포커스)가 실패하면 보던 결과를 비우지 않으려고(27차 검토)
  const shownTerm = useRef<string | null>(null);

  // 결과에서 글을 열어 지우거나 고치고 돌아와도 결과를 다시 안 받아서, 지운 글이 남아 누르면 오류·고친 제목은 옛것이었음
  // (버그 찾기 24차 — 내 글 화면은 2026-12-03에 같은 방식으로 고침) → 두 번째 포커스부터 같은 검색어로 다시 받음.
  // 받는 동안 지금 결과는 그대로 두고 위에 작은 스피너만(뷰의 ListHeader)
  const [reloadKey, setReloadKey] = useState(0);
  const focusedOnce = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (!focusedOnce.current) {
        focusedOnce.current = true;
        return;
      }
      setReloadKey((k) => k + 1);
    }, [])
  );

  useEffect(() => {
    const term = query.trim();
    const my = ++seq.current;
    if (term.length < MIN_LEN) {
      shownTerm.current = null;
      setPosts([]);
      setLoading(false);
      setFailed(false);
      return;
    }
    setLoading(true);
    setFailed(false); // 앞 검색어 실패 문구가 새 검색어를 받는 동안 스피너 밑에 남지 않게
    const timer = setTimeout(async () => {
      try {
        const res = await sessionFetch(`${ENV.API_BASE_URL}/community/posts?q=${encodeURIComponent(term)}&limit=${PAGE}`);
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
        shownTerm.current = term;
        setFailed(false);
      } catch {
        if (my !== seq.current) return;
        // 같은 검색어를 다시 받다(글 상세에서 돌아옴) 실패한 거면 보던 결과를 그대로 둠 — 24차에서 다시 받기를 넣은 뒤
        // 지하철 등 오프라인에서 돌아오면 보던 결과가 통째로 사라지고 실패 문구로 바뀌었음(27차 검토)
        if (shownTerm.current === term) return;
        // 앞 검색어 결과를 비움 — 안 비우면 목록이 있어 실패 문구(빈 목록 자리)가 안 보이고,
        // 옛 검색어 결과가 새 검색어 결과처럼 남았음(53회차 버그 찾기)
        setPosts([]);
        setFailed(true);
      } finally {
        if (my === seq.current) setLoading(false);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [query, reloadKey]);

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
