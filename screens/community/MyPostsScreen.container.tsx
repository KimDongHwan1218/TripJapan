import { useCallback, useRef } from "react";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useAuth } from "@/contexts/AuthContext";
import { CommunityStackParamList } from "@/navigation/CommunityStackNavigator";
import { useMyPosts } from "./hooks/useMyPosts";
import MyPostsView from "./MyPostsScreen.view";
import { useReturnToTab } from "@/hooks/useReturnToTab";

type NavProp = NativeStackNavigationProp<CommunityStackParamList>;

export default function MyPostsScreenContainer() {
  const navigation = useNavigation<NavProp>();
  const { user } = useAuth();
  const { posts, loading, error, refresh, refreshFirstPage } = useMyPosts(user?.id);
  // 내 정보에서 왔으면 뒤로 = 내 정보 탭(예전엔 니루톡 허브로 감)
  const backToTab = useReturnToTab();

  // 글 상세에서 지우거나 고치고 돌아와도 목록을 다시 안 받아서, 지운 글이 남고 누르면 오류가 떴음(2026-12-03 오토파일럿).
  // 처음 들어올 때는 useMyPosts가 받으니 두 번째 포커스부터
  const focusedOnce = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (!focusedOnce.current) {
        focusedOnce.current = true;
        return;
      }
      // 돌아올 땐 첫 쪽만(useMyPosts refreshFirstPage) — 당겨서 새로고침(onRefresh)은 전부
      refreshFirstPage();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [user?.id])
  );

  return (
    <MyPostsView
      posts={posts}
      loading={loading}
      error={error}
      onPressPost={(postId) => navigation.navigate("PostDetailScreen", { postId })}
      onGoBack={backToTab ?? (() => navigation.goBack())}
      onRefresh={refresh}
    />
  );
}
