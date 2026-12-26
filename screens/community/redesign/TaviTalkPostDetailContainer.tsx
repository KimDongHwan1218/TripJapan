import { useEffect, useRef, useState } from "react";
import { Alert } from "react-native";
import { useRoute, useNavigation } from "@react-navigation/native";
import type { RouteProp } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { CommunityStackParamList } from "@/navigation/CommunityStackNavigator";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { useCommunity } from "@/contexts/CommunityContext";
import { usePostDetail } from "../hooks/usePostDetail";
import TaviTalkPostDetailView from "./TaviTalkPostDetailView";
import { ENV } from "@/config/env";

const API_BASE = ENV.API_BASE_URL;
// 이만큼 지난 뒤 돌아오면 새 댓글·좋아요를 다시 받음(수정 화면에서 돌아올 땐 시간과 상관없이)
const RELOAD_AFTER_MS = 60_000;

type RouteProps = RouteProp<CommunityStackParamList, "PostDetailScreen">;
type NavProps = NativeStackNavigationProp<CommunityStackParamList, "PostDetailScreen">;

export default function TaviTalkPostDetailContainer() {
  const route = useRoute<RouteProps>();
  const navigation = useNavigation<NavProps>();
  const { showToast } = useToast();
  const { removePost } = useCommunity();

  const rawId = route.params?.postId;
  const postId = typeof rawId === "number" ? rawId : Number(rawId);

  const { user } = useAuth();
  const [input, setInput] = useState("");

  const {
    send,
    post,
    images,
    comments,
    commentsLoaded,
    likesCount,
    liked,
    loading,
    submittingComment,
    submitComment,
    toggleLike,
    removeComment,
    reload,
    loadedAt,
  } = usePostDetail(postId, () => navigation.goBack(), user?.id ? Number(user.id) : undefined);

  // 화면에 돌아오면 다시 받기 — 수정 화면에서 돌아왔을 때(바뀐 제목/본문) 또는 마지막으로 받은 지 1분 지났을 때만(첫 진입은 훅이 이미 로드).
  // 예전엔 reload가 렌더마다 새 함수라 의존성에 넣어 댓글 한 글자마다 focus 구독을 풀었다 붙였고, 글쓴이 프로필·사진 보기에서
  // 돌아와도 요청 3개를 다시 보냈음(2026-12-26 니루톡 코드 리뷰 6번) → 최신 reload는 ref로 보관, 구독은 navigation에만 묶음
  const reloadRef = useRef(reload);
  reloadRef.current = reload;
  const backFromEdit = useRef(false);
  const focusedOnce = useRef(false);
  useEffect(() => {
    return navigation.addListener("focus", () => {
      if (!focusedOnce.current) {
        focusedOnce.current = true;
        return;
      }
      if (backFromEdit.current || Date.now() - loadedAt.current >= RELOAD_AFTER_MS) {
        backFromEdit.current = false;
        reloadRef.current();
      }
    });
  }, [navigation, loadedAt]);

  const isMyPost = !!user?.id && !!post?.user_id && Number(user.id) === post.user_id;

  const handleSubmitComment = () => {
    submitComment(input, () => {
      setInput("");
      showToast("댓글이 등록됐어요.", "success");
    });
  };

  const handleEdit = () => {
    if (!post) return;
    backFromEdit.current = true;
    navigation.navigate("PostCreateScreen", {
      boardType: (post.category ?? "free") as "free" | "review" | "question" | "info" | "food" | "shopping",
      editPost: { id: post.id, title: post.title ?? "", content: post.content ?? "", image_urls: images },
    });
  };

  // 지우는 중 다시 지우기 막기 — 잠든 서버면 삭제 응답이 30초+ 걸려 그동안 ⋯ 메뉴에서 다시 '삭제'를 누를 수 있었고,
  // 두 번째 DELETE는 서버가 이미 없는 글을 403으로 거절해 글은 지워졌는데 '게시글 삭제에 실패했어요'가 같이 떴음
  // (2026-12-20 버그 찾기 15차, 댓글 삭제 deletingComments와 같은 문제)
  const deletingPost = useRef(false);
  const handleDelete = async () => {
    if (deletingPost.current) return;
    deletingPost.current = true;
    try {
      const res = await send(`${API_BASE}/community/posts/${postId}`, { method: "DELETE" });
      if (!res.ok) throw new Error("삭제 실패");
      showToast("게시글이 삭제됐어요.", "info");
      removePost(postId); // 목록에 남아 다시 누르면 오류였음(8회차)
      navigation.goBack();
    } catch {
      showToast("게시글 삭제에 실패했어요.", "error");
    } finally {
      deletingPost.current = false;
    }
  };

  // 지우는 중인 댓글 id — 잠든 서버면 삭제 응답이 30초+ 걸리는데 그동안 댓글이 그대로 보여 다시 지우면
  // DELETE가 두 번 나갔고, 늦게 끝난 쪽은 서버가 이미 없는 댓글을 403으로 거절해 지워졌는데도 '삭제에 실패했어요'가 떴음
  // (일정 삭제와 같은 문제. 서버는 없는 댓글과 남의 댓글을 구분하지 않아 응답으로는 못 가림 → 앱에서 두 번 안 보냄)
  const deletingComments = useRef(new Set<number>());
  const handleDeleteComment = async (commentId: number) => {
    if (deletingComments.current.has(commentId)) return;
    deletingComments.current.add(commentId);
    try {
      const res = await send(`${API_BASE}/community/comments/${commentId}`, { method: "DELETE" });
      if (!res.ok) throw new Error("댓글 삭제 실패");
      removeComment(commentId);
      showToast("댓글이 삭제됐어요.", "info");
    } catch {
      showToast("댓글 삭제에 실패했어요.", "error");
    } finally {
      deletingComments.current.delete(commentId);
    }
  };

  const handleReport = async (reason: string) => {
    if (!user?.id) {
      showToast("로그인이 필요해요.", "error");
      return;
    }
    try {
      const res = await send(`${API_BASE}/community/posts/${postId}/report`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // 신고자는 서버가 토큰에서 판단함(reporter_id는 구버전 서버 호환용)
        body: JSON.stringify({ reporter_id: Number(user.id), reason }),
      });
      if (res.status === 409) {
        showToast("이미 신고한 글이에요.", "info");
      } else if (!res.ok) {
        showToast("신고에 실패했어요.", "error");
      } else {
        showToast("신고가 접수됐어요.", "success");
      }
    } catch {
      showToast("신고에 실패했어요.", "error");
    }
  };

  return (
    <TaviTalkPostDetailView
      post={post}
      images={images}
      comments={comments}
      commentsLoaded={commentsLoaded}
      likesCount={likesCount}
      liked={liked}
      loading={loading}
      onRetry={reload}
      isMyPost={isMyPost}
      currentUserId={user?.id ? Number(user.id) : undefined}
      input={input}
      submittingComment={submittingComment}
      onInputChange={setInput}
      onSubmitComment={handleSubmitComment}
      onToggleLike={toggleLike}
      onGoBack={() => navigation.goBack()}
      onOpenAuthor={post?.user_id ? () => navigation.navigate("ProfileScreen", { userId: post.user_id }) : undefined}
      onEdit={handleEdit}
      onDelete={handleDelete}
      onDeleteComment={handleDeleteComment}
      onReport={handleReport}
    />
  );
}
