import { useState } from "react";
import { Alert } from "react-native";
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
        // popTo: React Navigation 7의 navigate는 같은 이름 화면이 맨 위가 아니면 새로 쌓음 → 첫 화면이 하나 더 생기고
        // 뒤로 가면 내용 찬 글쓰기 화면이 다시 나와 같은 글을 또 올릴 수 있었음(2026-12-26 니루톡 코드 리뷰 1번)
        navigation.popTo("CommunityScreen", { newPost, fromCreate: true });
      },
    });
  }

  // '여행후기' 칩은 화면을 여행후기 전용 흐름으로 통째로 바꿔서, 쓰던 제목·본문·사진이 그 화면엔 안 쓰임 —
  // 드롭다운이 칩이 되며 잘못 누르기 쉬워짐(17회차 버그 찾기) → 쓴 게 있으면 한 번 묻기
  const changeBoardType = (next: typeof boardType) => {
    if (next === "review" && !editPost && (title.trim() || body.trim() || images.length)) {
      Alert.alert("여행후기로 바꿀까요?", "여행후기는 다녀온 여행의 리뷰를 모아 올려요. 지금 쓴 글은 쓰이지 않아요.", [
        { text: "그대로 쓰기", style: "cancel" },
        { text: "여행후기로", onPress: () => setBoardType(next) },
      ]);
      return;
    }
    setBoardType(next);
  };

  // "여행후기"는 프리폼 글쓰기 대신 여행 선택 -> 방문 장소 리뷰 모아 게시하는 전용 플로우 사용.
  // 수정 중엔 쓰지 않음 — 예전엔 여행이 안 붙은 옛 후기 글을 '수정'하거나 수정 중에 '후기' 칩을 누르면 쓰던 글 대신
  // 여행후기 작성 화면이 떠서, 게시하면 원래 글은 그대로이고 새 글이 하나 더 생겼음(버그 찾기). 수정은 글 그대로 PATCH
  if (boardType === "review" && !editPost) {
    return <TripReviewComposeScreen />;
  }

  return (
    <PostCreateView
      boardType={boardType}
      title={title}
      body={body}
      images={images}
      loading={loading}
      editing={!!editPost}
      onChangeBoardType={changeBoardType}
      onChangeTitle={setTitle}
      onChangeBody={setBody}
      onPickImages={pickImages}
      onRemoveImage={removeImage}
      onSubmit={handleSubmit}
      onCancel={() => navigation.goBack()}
    />
  );
}
