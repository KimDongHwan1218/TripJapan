import React from "react";
import { createNativeStackNavigator } from "@react-navigation/native-stack";

import CommunityScreen from "../screens/community/CommunityScreen";
import PostCreateScreen from "../screens/community/PostCreateScreen";
import PostSearchScreen from "../screens/community/PostSearchScreen";
import PostDetailScreen from "../screens/community/redesign/TaviTalkPostDetailContainer";
import BoardScreen from "../screens/community/BoardScreen";
import HotPostsScreen from "../screens/community/HotPostsScreen";
import MyPostsScreen from "../screens/community/MyPostsScreen";
import ProfileScreen from "../screens/community/ProfileScreen";
import ReviewWriteScreen from "../screens/home/ReviewWriteScreen";

export type CommunityStackParamList = {
  CommunityScreen:
    | {
        newPost?: any;
        updatedPost?: any;
        fromCreate?: boolean;
        fromComment?: boolean;
      }
    | undefined;

  BoardScreen: {
    board: {
      key: string;
      label: string;
      // 이벤트 게시판이면 게시판 위 안내(설명·마감)
      notice?: string;
      // 이벤트 게시판 정보(마감 D-day·사진 필수면 격자) — 정보 구조 15회차
      event?: { description: string | null; endsAt: string | null; requireImage: boolean };
    };
  };

  HotPostsScreen: undefined;
  PostSearchScreen: undefined;
  // 프로필(나·남 공용) — userId = users.id(posts.user_id)
  ProfileScreen: { userId: number; returnTo?: string }; // returnTo: hooks/useReturnToTab
  MyPostsScreen: { returnTo?: string } | undefined; // returnTo: hooks/useReturnToTab

  PostCreateScreen: {
    // 일반 게시판 key 또는 이벤트 게시판 key(event_…)
    boardType: string;
    // 있으면 수정 모드 — 기존 값으로 채우고 저장 시 PATCH
    editPost?: { id: number; title: string; content: string; image_urls: string[] };
  };

  PostDetailScreen: {
    postId: number;
  };

  ReviewWrite: {
    placeId: number;
    placeName: string;
    // 어느 장소 리뷰인지 카드로(정보 구조 15회차) — 없으면 카테고리 아이콘
    placeThumb?: string | null;
    placeCategory?: string | null;
    existingReview?: { id: number; rating: number; title: string | null; content: string; image_urls: string[] };
  };
};

const Stack = createNativeStackNavigator<CommunityStackParamList>();

export default function CommunityStackNavigator() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="CommunityScreen" component={CommunityScreen} />
      <Stack.Screen name="BoardScreen" component={BoardScreen} />
      <Stack.Screen name="HotPostsScreen" component={HotPostsScreen} />
      <Stack.Screen name="PostSearchScreen" component={PostSearchScreen} />
      <Stack.Screen name="MyPostsScreen" component={MyPostsScreen} />
      {/* 사람마다 화면을 따로(getId) — 없으면 니루톡에서 X의 프로필을 보던 중 내 정보 '내 공개 프로필'을 누르면 그 화면의 params만
          내 것으로 바뀌어 X 프로필이 스택에서 사라지고 새 응답 전까지 X 정보가 보였음(2026-12-26 내 정보 탭 코드 리뷰 2번, PostDetail과 같은 이유) */}
      <Stack.Screen name="ProfileScreen" component={ProfileScreen} getId={({ params }) => (params?.userId != null ? String(params.userId) : undefined)} />
      <Stack.Screen name="PostCreateScreen" component={PostCreateScreen} />
      {/* 글마다 화면을 따로(getId): 없으면 글 A 상세가 맨 위일 때 오늘 탭 미리보기에서 글 B를 누르면 같은 화면의 postId만 바뀌어
          A의 본문·좋아요·댓글 수·방금 쓴 댓글이 B에 남고 목록의 B 숫자를 A 값으로 덮었음(2026-12-26 니루톡 코드 리뷰 2번).
          이제 B는 새로 쌓이고 뒤로 가면 A로 돌아옴. 같은 글은 있던 화면으로 감 */}
      <Stack.Screen
        name="PostDetailScreen"
        component={PostDetailScreen}
        getId={({ params }) => (params?.postId != null ? String(params.postId) : undefined)}
      />
      <Stack.Screen name="ReviewWrite" component={ReviewWriteScreen} />
    </Stack.Navigator>
  );
}
