import React, { createContext, useContext, useState, useCallback, useMemo, useRef } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { listPosts } from "@/services/community";
import { stripSignedPhotos } from "@/utils/uploadedPhoto";

const PAGE_SIZE = 20;

export type Comment = {
  id: number;
  post_id: number;
  user_id?: number | null;
  content?: string | null;
  created_at: string;
};

export type TripReviewPlaceReview = {
  id: number;
  place_id: number;
  rating: number;
  title: string | null;
  content: string;
  image_urls: string[];
  place_name: string | null;
  place_thumbnail_url: string | null;
};

export type Post = {
  id: number;
  user_id: number;
  title: string;
  content: string;
  created_at: string;
  updated_at: string;
  image_urls?: string[];
  views: number;
  category?: string;
  likesCount: number;
  commentsCount: number;
  profileId: number;
  nickname: string;
  profile_image_url: string;
  // category === "review"이고 특정 여행에 묶여서 작성된 경우에만 존재 —
  // 프리폼 텍스트 대신 그 여행에서 남긴 장소 리뷰들을 모아서 보여줌
  trip_id?: number | null;
  is_itinerary_public?: boolean;
  trip?: { id: number; city: string; start_date: string; end_date: string } | null;
  place_reviews?: TripReviewPlaceReview[];
  // 글쓴이 대표 뱃지(가장 많이 간 도시) — 서버 utils/badges.js
  author_badge?: { city: string; count: number } | null;
};

type CategoryState = {
  posts: Post[];
  offset: number;
  hasMore: boolean;
  loading: boolean;
  loadingMore: boolean;
  // 다음 쪽 받기 실패 — 목록 끝에 '다시 시도'를 띄우는 데 씀
  moreFailed: boolean;
  error: string | null;
};

const DEFAULT_STATE: CategoryState = {
  posts: [],
  offset: 0,
  hasMore: true,
  loading: false,
  loadingMore: false,
  moreFailed: false,
  error: null,
};

type CommunityContextType = {
  getPosts: (category: string) => Post[];
  findPost: (postId: number) => Post | undefined;
  fetchPostsIfNeeded: (category: string) => Promise<void>;
  refreshPosts: (category: string) => Promise<void>;
  loadMorePosts: (category: string, retry?: boolean) => Promise<void>;
  isLoading: (category: string) => boolean;
  isLoadingMore: (category: string) => boolean;
  hasMore: (category: string) => boolean;
  loadMoreFailed: (category: string) => boolean;
  getError: (category: string) => string | null;
  removePost: (postId: number) => void;
  patchPostCounts: (postId: number, patch: { likesCount?: number; commentsCount?: number }) => void;
  markAllStale: () => void;
};

const CommunityContext = createContext<CommunityContextType | null>(null);

// '전체' 첫 페이지 기기 저장본 — 앱을 새로 켜면 잠든 서버(30~60초) 동안 홈 '타비톡 미리보기'·타비톡 탭이 비어 있었음
// (코드 리뷰 11회차 '앱 용량·시작 속도' 5번). 목록은 로그인 없이 받는 공개 글이라 로그아웃 때 지우지 않음
const SAVED_ALL_KEY = "@community_all_v1";
async function readSavedAll(): Promise<Post[]> {
  try {
    const raw = await AsyncStorage.getItem(SAVED_ALL_KEY);
    const v = raw ? JSON.parse(raw) : null;
    // 읽을 때도 거름 — 이 처리 전 빌드가 저장해 둔 목록엔 서명 주소가 그대로 들어 있음
    return Array.isArray(v) ? stripSignedPhotos(v) : [];
  } catch {
    return [];
  }
}

export function CommunityProvider({ children }: { children: React.ReactNode }) {
  const [stateByCategory, setStateByCategory] = useState<Record<string, CategoryState>>({});

  const getState = (category: string): CategoryState =>
    stateByCategory[category] ?? DEFAULT_STATE;

  const patchState = useCallback((category: string, patch: Partial<CategoryState>) => {
    setStateByCategory((prev) => ({
      ...prev,
      [category]: { ...(prev[category] ?? DEFAULT_STATE), ...patch },
    }));
  }, []);

  // 주소 만들기·likes_count 변환은 services/community — 응답이 배열이 아니면 예전처럼 실패로 봄
  const fetchPage = async (category: string, offset: number): Promise<Post[]> => {
    const posts = await listPosts({ category: category === "전체" ? undefined : category, limit: PAGE_SIZE, offset });
    if (!posts) throw new Error("bad response");
    return posts;
  };

  // 게시판별 요청 번호 — "더 보기" 도중 새로고침이 먼저 끝나면, 늦게 온 더 보기 응답이 옛 목록+2페이지로
  // 새 목록을 덮었음(2026-12-02 코드 리뷰). 첫 페이지를 다시 받을 때마다 번호를 올리고, 번호가 바뀐 응답은 버림
  const listSeq = useRef<Record<string, number>>({});

  // 글을 쓰거나 고친 뒤 '옛것' 표시(markAllStale) — 아래 설명
  const stale = useRef(new Set<string>());
  // fetchPostsIfNeeded가 이미 받는 중인 게시판 — 2026-12-26 니루톡 코드 리뷰 3번 참고
  const ifNeededBusy = useRef(new Set<string>());

  // 첫 페이지 로드
  const fetchPosts = useCallback(async (category: string, seed?: Post[]) => {
    // 새로 받으면 '옛것' 표시도 지움 — 안 지우면 글을 올린 직후 새로고침한 목록을 포커스 때 한 번 더 받았음(리뷰 4번)
    stale.current.delete(category);
    const my = (listSeq.current[category] = (listSeq.current[category] ?? 0) + 1);
    patchState(category, { loading: true, loadingMore: false, moreFailed: false, error: null, ...(seed?.length ? { posts: seed } : null) });
    try {
      const posts = await fetchPage(category, 0);
      if (my !== listSeq.current[category]) return;
      if (category === "전체") AsyncStorage.setItem(SAVED_ALL_KEY, JSON.stringify(stripSignedPhotos(posts))).catch(() => {});
      patchState(category, {
        posts,
        offset: posts.length,
        hasMore: posts.length === PAGE_SIZE,
        loading: false,
      });
    } catch {
      if (my !== listSeq.current[category]) return;
      patchState(category, { loading: false, error: "게시글을 불러오지 못했어요." });
    }
  }, [patchState]);

  // 캐시 있으면 skip
  // 글을 쓰거나 고친 뒤엔 이미 받아 둔 게시판도 옛것 — 예전엔 '전체'만 새로 받아서 다른 게시판 탭에
  // 새 글·고친 제목이 안 보였음(2026-12-02 8회차). 다음에 그 게시판을 열 때 새로 받음(받는 동안은 지금 목록을 보여 줌)
  const moreBusy = useRef(new Set<string>());
  const markAllStale = useCallback(() => {
    Object.keys(stateByCategory).forEach((c) => stale.current.add(c));
  }, [stateByCategory]);

  // 지운 글은 모든 게시판 목록에서 바로 뺌 — 예전엔 상세에서 지우고 돌아오면 목록에 남아 있고 누르면 오류
  const removePost = useCallback((postId: number) => {
    setStateByCategory((prev) => {
      const next: Record<string, CategoryState> = {};
      // 목록에 있던 글이면 offset도 하나 줄임 — 서버 목록이 한 칸 당겨져서 안 줄이면 다음 '더 보기'에서
      // 경계에 있던 글 1개를 건너뛰었음(20회차 버그 찾기)
      for (const [c, s] of Object.entries(prev)) {
        const had = s.posts.some((p) => p.id === postId);
        next[c] = had ? { ...s, posts: s.posts.filter((p) => p.id !== postId), offset: Math.max(0, s.offset - 1) } : s;
      }
      return next;
    });
    // 기기 저장본에서도 뺌 — 안 빼면 다음 앱 시작 때 서버가 잠든 동안 지운 글이 다시 보이고 누르면 오류(23회차 리뷰)
    readSavedAll()
      .then((saved) => {
        const left = saved.filter((p) => p.id !== postId);
        if (left.length !== saved.length) return AsyncStorage.setItem(SAVED_ALL_KEY, JSON.stringify(left));
      })
      .catch(() => {});
  }, []);

  // 상세에서 좋아요·댓글 수가 바뀌면 받아 둔 목록에도 반영 — 예전엔 상세에서 하트를 누르거나 댓글을 달고 돌아와도
  // 목록 카드 숫자가 그대로였음(받아 둔 목록은 새로고침 전까지 다시 안 받음). 바뀐 게 없으면 상태를 건드리지 않음
  const patchPostCounts = useCallback((postId: number, patch: { likesCount?: number; commentsCount?: number }) => {
    setStateByCategory((prev) => {
      let changed = false;
      const next: Record<string, CategoryState> = {};
      for (const [c, s] of Object.entries(prev)) {
        const i = s.posts.findIndex((p) => p.id === postId);
        const p = i >= 0 ? s.posts[i] : null;
        if (!p || ((patch.likesCount ?? p.likesCount) === p.likesCount && (patch.commentsCount ?? p.commentsCount) === p.commentsCount)) {
          next[c] = s;
          continue;
        }
        changed = true;
        const posts = s.posts.slice();
        posts[i] = { ...p, ...patch };
        next[c] = { ...s, posts };
      }
      return changed ? next : prev;
    });
  }, []);

  // 받는 중이면 다시 보내지 않음(2026-12-26 니루톡 코드 리뷰 3번): 전엔 loading을 안 봐서 '비어 있음 = 안 받음'으로 보고
  // 첫 쪽을 다시 보내며 요청 번호를 올려 곧 끝날 앞 응답을 버렸음 → 잠든 서버에서 오늘↔다른 탭을 오가거나 칩을 바꿀 때마다
  // 30~60초 기다림이 처음부터. '전체'는 기기 저장본을 읽는 동안(loading 켜기 전) 들어온 호출도 겹쳤음
  const fetchPostsIfNeeded = useCallback(async (category: string) => {
    if (ifNeededBusy.current.has(category)) return;
    const run = async (load: () => Promise<void>) => {
      ifNeededBusy.current.add(category);
      try {
        await load();
      } finally {
        ifNeededBusy.current.delete(category);
      }
    };
    if (stale.current.has(category)) return run(() => fetchPosts(category));
    // 지난번 받기가 실패했으면(오프라인·잠든 서버) 목록이 있어도 다시 받음 — 예전엔 기기 저장본·'전체'에서 고른 글로
    // 먼저 채운 뒤 실패하면 글이 '있다'고 보고 건너뛰어서, 네트워크가 돌아와도 당겨서 새로고침 전까지 니루톡 목록·홈 미리보기가
    // 옛 글 그대로였음(실패 문구도 목록이 비었을 때만 보임, 2026-12-21 버그 찾기 25차). 받는 동안은 지금 목록을 그대로 보여 줌
    const cur = stateByCategory[category];
    if (cur?.loading) return;
    if (cur?.error) return run(() => fetchPosts(category));
    if (cur?.posts.length) return;
    // 게시판 첫 진입: "전체"에 이미 있는 글을 먼저 보여주고 뒤에서 받아옴(예전엔 스피너로 ~0.9초 대기)
    // '전체' 첫 진입(앱 시작)은 기기 저장본을 먼저 보여 줌
    return run(async () => {
      const seed = category === "전체" ? await readSavedAll() : (stateByCategory["전체"]?.posts ?? []).filter((p) => p.category === category);
      await fetchPosts(category, seed);
    });
  }, [stateByCategory, fetchPosts]);

  // 새로고침 (첫 페이지 재로드)
  const refreshPosts = useCallback(async (category: string) => {
    await fetchPosts(category);
  }, [fetchPosts]);

  // 다음 페이지 로드
  // retry: 실패로 멈춘 목록 끝 '다시 시도' — 실패 때 hasMore를 닫아 두므로 그때만 다시 엶
  const loadMorePosts = useCallback(async (category: string, retry = false) => {
    const s = stateByCategory[category] ?? DEFAULT_STATE;
    // s는 만들 때의 상태라 다시 그려지기 전 onEndReached가 두 번 오면 둘 다 통과해 같은 쪽을 두 번 받고
    // offset이 두 번 늘어 글 20개를 건너뛰었음(2026-12-03 24회차) → 진행 중 표시는 ref로
    const open = s.hasMore || (retry && s.moreFailed);
    if (moreBusy.current.has(category) || s.loadingMore || !open || s.loading) return;
    moreBusy.current.add(category);

    const my = listSeq.current[category] ?? 0;
    patchState(category, { loadingMore: true, moreFailed: false });
    try {
      const newPosts = await fetchPage(category, s.offset);
      if (my !== (listSeq.current[category] ?? 0)) return; // 그 사이 새로고침됨 → 버림
      // 합치기는 지금 목록 기준(만들 때의 s.posts가 아니라), 겹친 글은 한 번만
      setStateByCategory((prev) => {
        const cur = prev[category] ?? DEFAULT_STATE;
        const seen = new Set(cur.posts.map((p) => p.id));
        const merged = [...cur.posts, ...newPosts.filter((p) => !seen.has(p.id))];
        return { ...prev, [category]: { ...cur, posts: merged, offset: cur.offset + newPosts.length, hasMore: newPosts.length === PAGE_SIZE, loadingMore: false } };
      });
    } catch {
      if (my !== (listSeq.current[category] ?? 0)) return;
      // 실패해도 hasMore가 그대로면 목록 끝에 닿을 때마다 계속 다시 요청했음 → 멈추고, 당겨서 새로고침하면 다시 열림
      // 멈추기만 하면 목록이 말없이 끝나 글이 더 없는 것처럼 보였음(2026-12-18 버그 찾기) → moreFailed로 끝에 '다시 시도'
      patchState(category, { loadingMore: false, hasMore: false, moreFailed: true });
    } finally {
      moreBusy.current.delete(category);
    }
  }, [stateByCategory, patchState]);

  const getPosts = useCallback((category: string) =>
    (stateByCategory[category] ?? DEFAULT_STATE).posts, [stateByCategory]);

  // 목록에서 이미 받은 글 — 상세 화면을 기다림 없이 바로 그리는 데 씀
  const findPost = useCallback((postId: number) => {
    for (const s of Object.values(stateByCategory)) {
      const hit = s.posts.find((p) => p.id === postId);
      if (hit) return hit;
    }
    return undefined;
  }, [stateByCategory]);

  const isLoading = useCallback((category: string) =>
    (stateByCategory[category] ?? DEFAULT_STATE).loading, [stateByCategory]);

  const isLoadingMore = useCallback((category: string) =>
    (stateByCategory[category] ?? DEFAULT_STATE).loadingMore, [stateByCategory]);

  const hasMore = useCallback((category: string) =>
    (stateByCategory[category] ?? DEFAULT_STATE).hasMore, [stateByCategory]);

  const loadMoreFailed = useCallback((category: string) =>
    (stateByCategory[category] ?? DEFAULT_STATE).moreFailed, [stateByCategory]);

  const getError = useCallback((category: string) =>
    (stateByCategory[category] ?? DEFAULT_STATE).error, [stateByCategory]);

  const value = useMemo(() => ({
    getPosts,
    findPost,
    fetchPostsIfNeeded,
    refreshPosts,
    loadMorePosts,
    isLoading,
    isLoadingMore,
    hasMore,
    loadMoreFailed,
    getError,
    removePost,
    patchPostCounts,
    markAllStale,
  }), [getPosts, findPost, fetchPostsIfNeeded, refreshPosts, loadMorePosts, isLoading, isLoadingMore, hasMore, loadMoreFailed, getError, removePost, patchPostCounts, markAllStale]);

  return (
    <CommunityContext.Provider value={value}>
      {children}
    </CommunityContext.Provider>
  );
}

export function useCommunity() {
  const ctx = useContext(CommunityContext);
  if (!ctx) throw new Error("useCommunity must be used within CommunityProvider");
  return ctx;
}
