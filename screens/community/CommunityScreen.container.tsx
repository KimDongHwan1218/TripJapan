import React, { useEffect, useState, useCallback, useRef } from "react";
import { useNavigation, useRoute, useFocusEffect } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { FlatList } from "react-native";
import { CommunityStackParamList } from "@/navigation/CommunityStackNavigator";
import { useCommunity, type Post } from "@/contexts/CommunityContext";
import { useAuth } from "@/contexts/AuthContext";
import { useTrip } from "@/contexts/TripContext";
import { getCityLabel } from "@/constants/cities";
import CommunityScreenView, { type TalkTab } from "./CommunityScreen.view";
import { useEventBoards } from "./hooks/useEventBoards";

type CommunityNav = NativeStackNavigationProp<CommunityStackParamList, "CommunityScreen">;

// 타비톡 — 탭 한 줄: [그림 아이콘 = 사진 피드] + 게시판들. "전체" 탭과 사진/글 줄은 없앰(2026-11-14 사용자).
// 사진 피드는 전체 글 중 사진이 있는 글, 게시판 탭은 그 게시판 글(무한 스크롤).
const ALL = "전체";

export default function CommunityScreenContainer() {
  const navigation = useNavigation<CommunityNav>();
  const route = useRoute();
  const { getPosts, fetchPostsIfNeeded, refreshPosts, loadMorePosts, isLoading, isLoadingMore, hasMore, getError } = useCommunity();
  const { user } = useAuth();
  const [tab, setTab] = useState<TalkTab>("photo");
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
  const posts: Post[] = tab === "photo" ? raw.filter((p) => p.image_urls?.length) : raw;

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refreshPosts(category);
    setRefreshing(false);
  }, [refreshPosts, category]);

  const flatListRef = useRef<FlatList>(null);
  const onChangeTab = (next: TalkTab) => {
    setTab(next);
    flatListRef.current?.scrollToOffset({ offset: 0, animated: false });
  };

  const events = useEventBoards();
  // A 여행 중심: 내 여행 도시의 후기를 맨 위로 + 그 여행에 대해 묻기. 일반 글엔 도시 칸이 없어 후기(post.trip.city)만 고를 수 있음
  const { activeTrip } = useTrip();
  const tripCity = activeTrip ? getCityLabel(activeTrip.city) : null;
  const cityReviews = activeTrip ? getPosts(ALL).filter((x) => x.trip?.city === activeTrip.city).slice(0, 3) : [];
  const myId = user?.id != null ? Number(user.id) : null;

  // 사진 탭 덩어리(memo)가 다시 만들어지지 않게 같은 함수 유지
  const openPost = useCallback((postId: number) => navigation.navigate("PostDetailScreen", { postId }), [navigation]);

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
      onLoadMore={() => hasMore(category) && loadMorePosts(category)}
      onPressPlaces={() => (navigation as any).navigate("검색", { screen: "SearchHomeScreen" })}
      onPressPost={openPost}
      onPressAuthor={(userId) => navigation.navigate("ProfileScreen", { userId })}
      onPressBoard={(board) => navigation.navigate("BoardScreen", { board })}
      events={events}
      onPressMe={() => myId != null && navigation.navigate("ProfileScreen", { userId: myId })}
      tripCity={tripCity}
      cityReviews={cityReviews}
      onPressAsk={() => navigation.navigate("PostCreateScreen", { boardType: "question" })}
      onPressSearch={() => navigation.navigate("PostSearchScreen")}
      onPressWrite={() => navigation.navigate("PostCreateScreen", { boardType: tab === "photo" ? "free" : tab })}
    />
  );
}
