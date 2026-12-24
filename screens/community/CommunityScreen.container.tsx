import React, { useEffect, useState, useCallback, useMemo, useRef } from "react";
import { useNavigation, useRoute, useFocusEffect } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { FlatList } from "react-native";
import { CommunityStackParamList } from "@/navigation/CommunityStackNavigator";
import { useCommunity, type Post } from "@/contexts/CommunityContext";
import CommunityScreenView, { type TalkTab } from "./CommunityScreen.view";
import { useEventBoards } from "./hooks/useEventBoards";

type CommunityNav = NativeStackNavigationProp<CommunityStackParamList, "CommunityScreen">;

// 타비톡 — 탭 한 줄: [그림 아이콘 = 사진 피드] + 게시판들. "전체" 탭과 사진/글 줄은 없앰(2026-11-14 사용자).
// 사진 피드는 전체 글 중 사진이 있는 글, 게시판 탭은 그 게시판 글(무한 스크롤).
const ALL = "전체";

export default function CommunityScreenContainer() {
  const navigation = useNavigation<CommunityNav>();
  const route = useRoute();
  const { getPosts, fetchPostsIfNeeded, refreshPosts, loadMorePosts, isLoading, isLoadingMore, hasMore, getError, loadMoreFailed } = useCommunity();
  // 질문 먼저(시안 C, 2026-12-17 사용자 선택): 실용 질문이 먼저 — 첫 탭은 질문 목록, 사진 격자는 맨 끝 탭으로
  const [tab, setTab] = useState<TalkTab>("question");
  const [refreshing, setRefreshing] = useState(false);
  const category = tab === "photo" ? ALL : tab;

  useEffect(() => {
    fetchPostsIfNeeded(category);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category]);

  // 포커스 콜백이 만들어질 때의 함수를 붙잡으면 그 안의 받은 상태가 옛값 → 처음에 비어 있었으면 돌아와도 다시 안 받았음(30회차)
  // → ref로 최신 함수를 부름
  const live = useRef({ getPosts, fetchPostsIfNeeded, refreshPosts });
  live.current = { getPosts, fetchPostsIfNeeded, refreshPosts };

  // 글 작성/수정 후 돌아오면 목록 갱신
  useFocusEffect(
    useCallback(() => {
      const params = route.params as any;
      const c = live.current;
      if (params?.fromCreate || params?.fromEdit) {
        c.refreshPosts(ALL);
        if (category !== ALL) c.refreshPosts(category);
        navigation.setParams({ fromCreate: undefined, fromEdit: undefined } as any);
      } else if (c.getPosts(category).length) {
        // 글을 고치면 goBack으로 상세에 돌아가 fromEdit이 안 옴 → 받아 둔 게시판이 옛것 표시(markAllStale)면
        // 돌아올 때 새로 받음. 안 그러면 보던 탭에 옛 제목이 남았음(20회차 버그 찾기). 첫 진입은 위 effect가 받음
        c.fetchPostsIfNeeded(category);
      }
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [route.params, category])
  );

  const raw = getPosts(category);
  // 렌더마다 새 배열이면 view의 사진 덩어리 useMemo([posts])가 매번 깨져 새로고침 표시만 바뀌어도
  // 6장 덩어리·onPress를 전부 다시 만들었음(12-25 코드 리뷰 2번) → 받은 목록이 바뀔 때만
  const posts: Post[] = useMemo(() => (tab === "photo" ? raw.filter((p) => p.image_urls?.length) : raw), [tab, raw]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refreshPosts(category);
    setRefreshing(false);
  }, [refreshPosts, category]);

  const flatListRef = useRef<FlatList>(null);
  const onChangeTab = useCallback((next: TalkTab) => {
    setTab(next);
    flatListRef.current?.scrollToOffset({ offset: 0, animated: false });
  }, []);

  const events = useEventBoards();
  // 내 여행 도시 후기·"궁금한 게 있나요?" 배너는 와이어프레임 v1 ⑦에서 뺌(후기는 '후기' 칩, 묻기는 글쓰기 버튼) — 그 데이터 계산도 함께 지움

  // 사진 탭 덩어리(memo)가 다시 만들어지지 않게 같은 함수 유지
  const openPost = useCallback((postId: number) => navigation.navigate("PostDetailScreen", { postId }), [navigation]);
  const onLoadMore = useCallback(() => hasMore(category) && loadMorePosts(category), [hasMore, loadMorePosts, category]);
  const onRetryMore = useCallback(() => loadMorePosts(category, true), [loadMorePosts, category]);

  return (
    <CommunityScreenView
      tab={tab}
      onChangeTab={onChangeTab}
      posts={posts}
      flatListRef={flatListRef}
      loading={isLoading(category)}
      error={getError(category)}
      loadingMore={isLoadingMore(category)}
      refreshing={refreshing}
      onRefresh={onRefresh}
      onLoadMore={onLoadMore}
      loadMoreFailed={loadMoreFailed(category)}
      onRetryMore={onRetryMore}
      onPressPost={openPost}
      onPressAuthor={(userId) => navigation.navigate("ProfileScreen", { userId })}
      onPressBoard={(board) => navigation.navigate("BoardScreen", { board })}
      events={events}
      onPressSearch={() => navigation.navigate("PostSearchScreen")}
      // 사진 탭에서 쓰면 질문 게시판이 기본(와이어프레임 ⑫ "질문 기본" — 여행 준비 앱에서 가장 많이 쓰는 글)
      onPressWrite={() => navigation.navigate("PostCreateScreen", { boardType: tab === "photo" ? "question" : tab })}
    />
  );
}
