import React from "react";
import { Alert } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { useAuth } from "@/contexts/AuthContext";
import { useTrip } from "@/contexts/TripContext";
import { useFavorites } from "@/contexts/FavoritesContext";
import { getTripPhase } from "@/domain/tripPhase";
import SettingsScreenView from "./SettingsScreen.view";

// 내 정보(옛 설정 탭) 첫 화면 — 와이어프레임 v1「⑧ 내 정보(L1, 목록형)」(2026-12-17).
// "나"에 관한 것이 세 탭에 흩어져 서로 링크가 없었음(정보 구조 공통, ia-audit.md 앱 전체 구조 4) → 여기서 다 모음.
// 위계: 1 나(프로필 줄) 2 내가 남긴 것(지난 여행·저장한 곳·내 글 + 개수) 3 설정 4 계정(조용한 글자).
// 다이얼로그 왼쪽 버튼은 "닫기" — "취소"는 진행 중인 게 취소되는 걸로 오해할 수 있음
export default function SettingsScreenContainer() {
  const navigation = useNavigation<any>();
  const { user, logout, deleteAccount } = useAuth();
  const { trips, tripsState } = useTrip();
  const { favorites } = useFavorites();

  // 불러오기 전에는 개수를 숨김 — "여행 0번"이 잠깐 떴다 바뀌면 틀린 정보로 읽힘
  const tripsReady = tripsState.status === "success" || trips.length > 0;
  // 지난 여행 개수는 일정 탭 지난 여행 화면(TripHistoryScreen)과 같은 기준(getTripPhase POST)
  const pastCount = tripsReady ? trips.filter((t) => getTripPhase(t).status === "POST").length : null;

  const confirmLogout = () =>
    Alert.alert("로그아웃할까요?", "", [
      { text: "닫기", style: "cancel" },
      { text: "로그아웃", onPress: logout },
    ]);

  const confirmDelete = () =>
    Alert.alert("탈퇴할까요?", "탈퇴하면 여행과 일정을 다시 볼 수 없어요.", [
      { text: "닫기", style: "cancel" },
      {
        text: "탈퇴하기",
        style: "destructive",
        onPress: async () => {
          try {
            await deleteAccount();
          } catch {
            Alert.alert("탈퇴하지 못했어요", "잠시 후 다시 해주세요.");
          }
        },
      },
    ]);

  return (
    <SettingsScreenView
      name={user ? user.nickname || user.name || "" : null}
      avatarUri={user?.profile_image ?? null}
      tripCount={tripsReady ? trips.length : null}
      pastCount={pastCount}
      savedCount={favorites.length}
      onProfileEdit={() => navigation.navigate("ProfileEditScreen")}
      // 내 공개 프로필: 예전엔 이 화면 프로필 줄과 니루톡 오른쪽 위 아이콘 두 곳에서 들어갔는데, 디자인 루프에서 둘 다 빠져(서로 상대가 맡는다고 봄)
      // 내 글의 작성자 이름을 누르는 것 말고는 길이 없었음 → 줄 하나로 되살림
      onMyProfile={user?.id != null ? () => navigation.navigate("타비톡", { screen: "ProfileScreen", params: { userId: Number(user.id) }, initial: false }) : null}
      onPastTrips={() => navigation.navigate("일정", { screen: "TripHistoryScreen", initial: false })}
      onSaved={() => navigation.navigate("검색", { screen: "FavoritesScreen", initial: false })}
      onMyPosts={() => navigation.navigate("타비톡", { screen: "MyPostsScreen", initial: false })}
      onNotification={() => navigation.navigate("NotificationSettingsScreen")}
      onEmergency={() => navigation.navigate("EmergencyContactsScreen")}
      onNotice={() => navigation.navigate("NoticeScreen")}
      onSupport={() => navigation.navigate("SupportScreen")}
      onPolicy={() => navigation.navigate("PolicyScreen")}
      onLogout={confirmLogout}
      onDelete={confirmDelete}
    />
  );
}
