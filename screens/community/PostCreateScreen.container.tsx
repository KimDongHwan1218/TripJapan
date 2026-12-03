import { useState } from "react";
import { useNavigation, useRoute } from "@react-navigation/native";
import type { NativeStackNavigationProp, NativeStackScreenProps } from "@react-navigation/native-stack";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { useCommunity } from "@/contexts/CommunityContext";
import { CommunityStackParamList } from "@/navigation/CommunityStackNavigator";
import { usePostCreate } from "./hooks/usePostCreate";
import PostCreateView from "./PostCreateScreen.view";
import TripReviewComposeScreen from "./TripReviewComposeScreen";

type Props = NativeStackScreenProps<CommunityStackParamList, "PostCreateScreen">;

export default function PostCreateScreenContainer() {
  // 디자인 시안: B = 탭바 숨김(진단 G6). 실제 숨김은 MainTabNavigator의 TABBAR_HIDE_VARIANT가 처리
  const navigation = useNavigation<NativeStackNavigationProp<CommunityStackParamList>>();
  const route = useRoute<Props["route"]>();
  const { user } = useAuth();

  const editPost = route.params.editPost;
  const [boardType, setBoardType] = useState<string>(route.params.boardType);
  const [title, setTitle] = useState(editPost?.title ?? "");
  const [body, setBody] = useState(editPost?.content ?? "");

  const { loading, images, pickImages, removeImage, submitPost } = usePostCreate(editPost?.image_urls ?? []);
  const { showToast } = useToast();
  const { markAllStale } = useCommunity();

  function handleSubmit() {
    submitPost({
      userId: user?.id ? Number(user.id) : undefined,
      boardType,
      title,
      body,
      editPostId: editPost?.id,
      onSuccess: (newPost) => {
        markAllStale(); // 받아 둔 다른 게시판 목록도 다음에 열 때 새로(8회차)
        if (editPost) {
          showToast("게시글이 수정됐어요.", "success");
          navigation.goBack(); // 상세로 돌아가면 useFocusEffect 없이도 재진입 시 새로 불러옴
          return;
        }
        showToast("게시글이 등록됐어요.", "success");
        navigation.navigate("CommunityScreen", { newPost, fromCreate: true });
      },
    });
  }

  // "여행후기"는 프리폼 글쓰기 대신 여행 선택 -> 방문 장소 리뷰 모아 게시하는 전용 플로우 사용
  if (boardType === "review") {
    return <TripReviewComposeScreen />;
  }

  return (
    <PostCreateView
      boardType={boardType}
      title={title}
      body={body}
      images={images}
      loading={loading}
      onChangeBoardType={setBoardType}
      onChangeTitle={setTitle}
      onChangeBody={setBody}
      onPickImages={pickImages}
      onRemoveImage={removeImage}
      onSubmit={handleSubmit}
      onCancel={() => navigation.goBack()}
    />
  );
}
