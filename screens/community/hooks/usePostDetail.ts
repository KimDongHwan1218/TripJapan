import { useState, useEffect, useRef } from "react";
import { useCommunity } from "@/contexts/CommunityContext";
import { Alert } from "react-native";
import { ENV } from "@/config/env";
import { useAuth } from "@/contexts/AuthContext";
import { mergeLoadedComments } from "@/domain/comments";
import { authFetch } from "@/utils/authFetch";
import { sessionFetch } from "@/utils/sessionFetch";

const API_BASE = ENV.API_BASE_URL;
const viewedPosts = new Set<number>(); // 앱을 켠 동안 조회수를 이미 올린 글

type PostType = {
  id: number;
  user_id: number;
  title?: string;
  content?: string;
  category?: string;
  created_at?: string;
  updated_at?: string;
  image_url?: string | null;
  image_urls?: string[] | null;
  views?: number;
  likes?: number;
  nickname?: string;
  profile_image_url?: string | null;
};

type CommentType = {
  id: number;
  post_id: number;
  user_id?: number | null;
  content?: string | null;
  created_at?: string | null;
  nickname?: string | null;
  profile_image?: string | null;
};

export function usePostDetail(postId: number, onInvalidId: () => void, userId?: number) {
  // 쓰기 API(댓글/좋아요)는 서버가 토큰으로 작성자를 판단함
  const { accessToken, user, refreshAccessToken } = useAuth();
  // 댓글·좋아요는 401이면 토큰을 한 번 갱신해 다시 보냄(utils/authFetch) — 예전엔 맨 fetch라, 며칠 안 켠 앱에서
  // 시작 때 백그라운드 갱신이 잠든 서버 때문에 늦으면 만료 토큰으로 나가 댓글 등록·하트가 계속 '실패'만 했음
  const send = (url: string, init: RequestInit) => authFetch(url, init, { token: accessToken }, refreshAccessToken);
  // 목록에서 이미 받은 글이면 바로 그림 — 예전엔 요청 3개를 차례로 기다리는 ~1.9초 동안 화면이 비어 있었음
  const { findPost, patchPostCounts } = useCommunity();
  const seed = useRef(findPost(postId)).current;
  const [post, setPost] = useState<PostType | null>((seed as unknown as PostType) ?? null);
  const [images, setImages] = useState<string[]>(seed?.image_urls ?? []);
  const [comments, setComments] = useState<CommentType[]>([]);
  // 댓글을 실제로 받았는지 — 목록에서 받은 글로 바로 그리면 댓글이 []로 시작해서 서버가 깨는 동안(30~60초)
  // "댓글 0 · 첫 번째 댓글을 남겨보세요!"가 보였음(2026-12-04 25회차)
  const [commentsLoaded, setCommentsLoaded] = useState(false);
  const [likesCount, setLikesCount] = useState<number | null>(seed?.likesCount ?? null);
  const [liked, setLiked] = useState(false);
  const [loading, setLoading] = useState(!seed);
  const [submittingComment, setSubmittingComment] = useState(false);
  // 누르는 중 다시 누르기 막기 — 좋아요를 빠르게 두 번 누르면 요청 두 개가 엇갈려 하트와 숫자가 서버와 달라졌고,
  // 댓글 등록을 두 번 누르면 같은 댓글이 두 개 생겼음(2026-12-02 오토파일럿)
  const likeBusy = useRef(false);
  // 내가 눌렀는지(liked)를 서버에서 받기 전엔 하트를 막음 — 목록에서 받은 글로 바로 그려서 liked=false로 시작하는데,
  // 서버가 잠에서 깨는 30~60초 동안 이미 좋아요한 글을 누르면 서버는 '취소'하고, 늦게 온 응답이 하트를 다시 덮어
  // 화면과 서버가 어긋났음(2026-12-03 24회차 점검)
  const likeKnown = useRef(false);
  const commentBusy = useRef(false);
  // 받는 중 쓰거나 지운 댓글 — 늦게 온 목록이 덮어 방금 쓴 댓글이 사라지고 지운 댓글이 되살아났음(52회차)
  const addedIds = useRef(new Set<number>());
  const removedIds = useRef(new Set<number>());
  // 마지막으로 보낸 불러오기만 반영 — 다시 돌아옴·다시 시도가 겹치면 먼저 보낸 늦은 응답이 새 내용을 덮었음(52회차)
  const loadSeq = useRef(0);
  // 좋아요를 누를 때마다 올림 — 다시 불러오는 중 누른 좋아요를 그 전에 보낸 불러오기의 늦은 응답이 되돌렸음(52회차)
  const likeSeq = useRef(0);

  // 조회수 — 서버 POST /posts/:id/view가 있는데 앱이 한 번도 안 불러서 모든 글이 조회 0('내가 쓴 글' 눈 아이콘),
  // 인기글 순위도 조회수를 못 썼음(23회차 서버·앱 API 대조). 앱을 켠 동안 같은 글은 한 번만 셈
  useEffect(() => {
    if (!postId || Number.isNaN(postId) || viewedPosts.has(postId)) return;
    viewedPosts.add(postId);
    fetch(`${API_BASE}/community/posts/${postId}/view`, { method: "POST" }).catch(() => viewedPosts.delete(postId));
  }, [postId]);

  useEffect(() => {
    if (!postId || Number.isNaN(postId)) {
      Alert.alert("잘못된 접근", "게시글을 찾지 못했어요.");
      onInvalidId();
      return;
    }
    loadAll();
  }, [postId]);

  // 좋아요·댓글 수를 목록에도 반영(CommunityContext.patchPostCounts) — 댓글 수는 실제로 받은 뒤에만(받기 전 []로 0을 덮지 않게)
  useEffect(() => {
    if (!postId || Number.isNaN(postId)) return;
    patchPostCounts(postId, {
      ...(likesCount !== null ? { likesCount } : null),
      ...(commentsLoaded ? { commentsCount: comments.length } : null),
    });
  }, [postId, likesCount, commentsLoaded, comments.length, patchPostCounts]);

  async function loadAll() {
    const seq = ++loadSeq.current;
    const likeAt = likeSeq.current;
    try {
      if (!seed) setLoading(true);

      const [pRes, cRes, lRes] = await Promise.all([
        sessionFetch(`${API_BASE}/community/posts/${postId}`),
        sessionFetch(`${API_BASE}/community/posts/${postId}/comments`),
        // user_id를 넘기면 서버가 내가 눌렀는지(liked)도 알려줌 — 예전엔 liked가 항상 false로 시작해서
        // 이미 좋아요한 글이 빈 하트로 보이고, 누르면 서버는 취소인데 하트는 채워지는 식으로 뒤집혀 있었음.
        // 토큰도 붙임(sessionFetch, 비로그인이면 예전처럼 토큰 없이) — 서버가 user_id 쿼리만 믿어서 로그인 없이
        // 남의 좋아요 여부가 보였음. 서버를 토큰 기준으로 바꾸려면 앱이 먼저 토큰을 보내야 해서(이미 깔린 앱 호환) 앱부터.
        // user_id 쿼리는 서버가 토큰 기준으로 바뀌기 전까지(서버 결재 #502) 같이 보냄 — 빼면 지금 서버에선 liked가 안 옴
        sessionFetch(`${API_BASE}/community/posts/${postId}/likes-count${userId ? `?user_id=${userId}` : ""}`),
      ]);

      if (!pRes.ok) throw new Error(`post fetch failed: ${pRes.status}`);
      const pJson: PostType = await pRes.json();
      const cJson: CommentType[] | null = cRes.ok ? await cRes.json() : null;
      const lJson = lRes.ok ? await lRes.json() : null;
      if (seq !== loadSeq.current) return;

      const imgs: string[] = [];
      if (Array.isArray(pJson.image_urls) && pJson.image_urls.length > 0) {
        imgs.push(...pJson.image_urls);
      } else if (typeof pJson.image_url === "string" && pJson.image_url.length > 0) {
        imgs.push(pJson.image_url);
      }
      setPost(pJson);
      setImages(imgs);
      setCommentsLoaded(cRes.ok);

      // 댓글만 실패하면 글은 보여 주고 댓글만 비움 — 예전엔 글이 떠 있는데도 "게시글을 불러오는 중 오류" 창이 떴음
      if (cJson) setComments((prev) => mergeLoadedComments(cJson, prev, addedIds.current, removedIds.current));
      else console.error("comments fetch failed", cRes.status);

      if (likeAt !== likeSeq.current) {
        // 받는 사이 사용자가 좋아요를 눌렀으면 그 결과(토글 응답)를 믿고 덮지 않음
      } else if (lJson) {
        // 내 좋아요 여부를 받았을 때만 하트를 염 — 실패해도 열면 liked=false로 시작해 이미 좋아요한 글을 누르면 서버가 '취소'했음(52회차)
        likeKnown.current = typeof lJson.liked === "boolean" || !userId;
        setLikesCount(typeof lJson.count === "number" ? lJson.count : 0);
        if (typeof lJson.liked === "boolean") setLiked(lJson.liked);
      } else {
        // 서버 상세는 likes_count로 줌(likes는 비움) — likes를 읽어 늘 0으로 덮었음(2026-12-02 8회차)
        setLikesCount((pJson as any).likes_count ?? 0);
      }
    } catch (err: any) {
      if (seq !== loadSeq.current) return;
      console.error("loadAll error", err);
      Alert.alert("오류", "게시글을 불러오는 중 오류가 생겼어요.");
    } finally {
      if (seq === loadSeq.current) setLoading(false);
    }
  }

  async function submitComment(input: string, onSuccess: () => void) {
    if (!input.trim() || commentBusy.current) return;
    commentBusy.current = true;
    setSubmittingComment(true);
    try {
      const res = await send(`${API_BASE}/community/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ post_id: postId, user_id: userId, content: input.trim() }),
      });
      if (!res.ok) throw new Error(`comment post failed ${res.status}`);
      const newComment = await res.json();
      if (typeof newComment?.id === "number") addedIds.current.add(newComment.id);
      // 서버는 comments 행만 돌려줘서(닉네임·사진 없음) 방금 쓴 댓글이 다시 들어올 때까지 '익명'으로 보였음 → 내 정보로 채움
      setComments((prev) => [...prev, { nickname: user?.nickname ?? null, profile_image: user?.profile_image ?? null, ...newComment }]);
      onSuccess();
    } catch (err) {
      Alert.alert("오류", "댓글 작성에 실패했어요.");
    } finally {
      commentBusy.current = false;
      setSubmittingComment(false);
    }
  }

  async function toggleLike() {
    if (likeBusy.current) return;
    if (!likeKnown.current) {
      // 내 좋아요 여부를 못 받았으면 다시 받아 봄 — 그래도 모르면 누르지 않음(모르는 채 누르면 서버가 '취소'로 처리할 수 있음)
      loadAll();
      return;
    }
    likeBusy.current = true;
    likeSeq.current++;
    // optimistic update: 즉시 UI 반영 (좋아요/취소 토글이므로 현재 liked 상태 기준으로 증감)
    const prevCount = likesCount ?? 0;
    const prevLiked = liked;
    const nextLiked = !prevLiked;
    setLiked(nextLiked);
    setLikesCount(nextLiked ? prevCount + 1 : Math.max(0, prevCount - 1));

    try {
      const res = await send(`${API_BASE}/community/posts/${postId}/like-toggle`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ user_id: userId }),
      });
      if (!res.ok) throw new Error(`like-toggle failed ${res.status}`);
      const tJson = await res.json();
      if (typeof tJson.liked === "boolean") setLiked(tJson.liked); // 서버가 판단한 실제 상태로 맞춤
    } catch {
      // 실패 시 rollback
      setLiked(prevLiked);
      setLikesCount(prevCount);
      likeBusy.current = false;
      return;
    }

    // 서버 실제 카운트로 동기화 — 좋아요 저장은 이미 끝났으니 숫자 받기가 실패해도 되돌리지 않음.
    // 예전엔 같은 try 안이라 숫자 요청이 끊기면 저장된 좋아요까지 '취소'로 되돌려 하트·숫자가 서버와 어긋났음(16차 버그 찾기)
    try {
      const lRes = await fetch(`${API_BASE}/community/posts/${postId}/likes-count`);
      if (lRes.ok) {
        const lJson = await lRes.json();
        if (typeof lJson.count === "number") setLikesCount(lJson.count);
      }
    } catch {
      // 숫자만 못 받음 — 누른 뒤 숫자(+1/-1)를 그대로 둠
    } finally {
      likeBusy.current = false;
    }
  }

  // 댓글 삭제가 성공해도 목록에서 안 빠졌음(토스트만 뜨고 그대로 남아 다시 누르면 404) — 2026-12-02 코드 리뷰
  const removeComment = (commentId: number) => {
    removedIds.current.add(commentId);
    setComments((prev) => prev.filter((c) => c.id !== commentId));
  };

  return { send, post, images, comments, commentsLoaded, likesCount, liked, loading, submittingComment, submitComment, toggleLike, removeComment, reload: loadAll };
}
