import React, { useState, useCallback, useRef } from "react";
import { useRoute, useNavigation, useFocusEffect } from "@react-navigation/native";
import { RouteProp } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { CommunityStackParamList } from "@/navigation/CommunityStackNavigator";
import { useCommunity } from "@/contexts/CommunityContext";
import BoardScreenView from "./BoardScreen.view";

type Route = RouteProp<CommunityStackParamList, "BoardScreen">;
type Nav = NativeStackNavigationProp<CommunityStackParamList, "BoardScreen">;

// board.key === "all"이면 전체 글(타비톡 메인 "실시간 타비톡" 전체보기), 아니면 해당 게시판.
// 예전엔 "전체" 첫 페이지를 받아 앱에서 카테고리로 걸러서, 서버가 limit를 제대로 지키기 시작하면
// 최신 20개 안에 없는 게시판 글은 아예 안 보이는 구조였음 → 게시판별 API + 무한 스크롤로 변경
export default function BoardScreenContainer() {
  const route = useRoute<Route>();
  const navigation = useNavigation<Nav>();
  const { board } = route.params;
  const category = board.key === "all" ? "전체" : board.key;

  const { getPosts, isLoading, isLoadingMore, refreshPosts, loadMorePosts, fetchPostsIfNeeded, getError, loadMoreFailed } =
    useCommunity();

  // 화면에 돌아올 때마다 확인 — 예전엔 게시판이 처음 열릴 때만 받아서, 글 상세에서 수정·삭제하고 돌아와도
  // 목록이 옛 제목 그대로였음(수정하면 stale 표시만 남음). fetchPostsIfNeeded는 stale이거나 비었을 때만 받으니 공짜(2026-12-04 25회차)
  const fetchRef = useRef(fetchPostsIfNeeded);
  fetchRef.current = fetchPostsIfNeeded;
  useFocusEffect(
    useCallback(() => {
      fetchRef.current(category);
    }, [category])
  );

  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    // refreshPosts가 던지면 setRefreshing(false)를 못 해 당겨서 새로고침 스피너가 안 꺼졌음(테스트 45차 #566) — 오류 표시는 Context의 getError가 맡음
    try {
      await refreshPosts(category);
    } catch {
      // 위 주석대로 삼킴(RefreshControl은 onRefresh의 Promise를 받지 않아 처리 안 된 거부가 됨)
    } finally {
      setRefreshing(false);
    }
  }, [refreshPosts, category]);

  const onPressPost = useCallback(
    (postId: number) => {
      navigation.navigate("PostDetailScreen", { postId });
    },
    [navigation]
  );

  const onPressCreate = useCallback(() => {
    navigation.navigate("PostCreateScreen", {
      boardType: board.key === "all" ? "free" : board.key,
    });
  }, [navigation, board.key]);

  return (
    <BoardScreenView
      board={board}
      posts={getPosts(category)}
      loading={isLoading(category)}
      loadingMore={isLoadingMore(category)}
      error={getError(category)}
      refreshing={refreshing}
      onRefresh={onRefresh}
      onLoadMore={() => loadMorePosts(category)}
      loadMoreFailed={loadMoreFailed(category)}
      onRetryMore={() => loadMorePosts(category, true)}
      onPressPost={onPressPost}
      onPressCreate={onPressCreate}
      onGoBack={() => navigation.goBack()}
    />
  );
}
