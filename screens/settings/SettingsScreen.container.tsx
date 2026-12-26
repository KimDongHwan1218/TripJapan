import React, { useCallback, useRef, useState } from "react";
import { realProfileImage } from "@/constants/profile";
import { Alert } from "react-native";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { ENV } from "@/config/env";
import { sessionFetch } from "@/utils/sessionFetch";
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
  const { favorites, loadState: favState } = useFavorites();

  // 불러오기 전에는 개수를 숨김 — "여행 0번"이 잠깐 떴다 바뀌면 틀린 정보로 읽힘
  const tripsReady = tripsState.status === "success" || trips.length > 0;
  // 지난 여행 개수는 일정 탭 지난 여행 화면(TripHistoryScreen)과 같은 기준(getTripPhase POST)
  const pastCount = tripsReady ? trips.filter((t) => getTripPhase(t).status === "POST").length : null;

  // 저장한 곳 개수도 받기 전·실패면 숨김 — 예전엔 잠든 서버(30~60초)를 기다리는 동안·못 받았을 때 "저장 0"이 떠서
  // 저장한 곳이 다 없어진 것처럼 보였음(53회차 버그 찾기). 로그아웃 상태는 기기 사본이 전부라 그대로 보여 줌
  const savedCount = favorites.length > 0 || favState === "done" || !user ? favorites.length : null;

  // 내 글 개수 — 서버 /community/users/:id/profile의 post_count(임시저장 빼고, 내 글 화면과 같은 기준).
  // 와이어프레임 ⑧은 "내 글 5 ›"인데 개수 API를 몰라 화살표만 두었었음(41회차). 탭 루트라 안 내려가므로 돌아올 때마다 다시 받음(글 쓰고 오면 바뀜).
  // 실패하면 null — 개수를 숨기고 화살표만(틀린 0을 보여 주지 않음)
  const [postCount, setPostCount] = useState<number | null>(null);
  // 프로필 API가 준 아바타(서명 주소, 1시간) — 로컬에 저장된 user.profile_image는 경로이거나 만료된 서명 주소일 수 있음(사진 접근 7절 ③)
  const [freshAvatar, setFreshAvatar] = useState<string | null>(null);
  const userId = user?.id;
  useFocusEffect(
    useCallback(() => {
      if (userId == null) {
        setPostCount(null);
        return;
      }
      let alive = true;
      sessionFetch(`${ENV.API_BASE_URL}/community/users/${userId}/profile`)
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (!alive) return;
          setPostCount(typeof d?.post_count === "number" ? d.post_count : null);
          setFreshAvatar(typeof d?.profile_image_url === "string" ? d.profile_image_url : null);
        })
        .catch(() => alive && setPostCount(null));
      return () => {
        alive = false;
      };
    }, [userId])
  );

  const confirmLogout = () =>
    Alert.alert("로그아웃할까요?", "", [
      { text: "닫기", style: "cancel" },
      { text: "로그아웃", onPress: logout },
    ]);

  // 탈퇴는 한 번만(2026-12-26 내 정보 탭 코드 리뷰 1번): 잠든 서버면 30~60초 동안 아무 표시가 없어 다시 확인하기 쉬웠고,
  // DELETE가 두 번 가면 첫 요청 성공(로그아웃 → 로그인 화면) 뒤 둘째 실패로 "탈퇴하지 못했어요"가 그 위에 떴음
  const deletingRef = useRef(false);
  const [deleting, setDeleting] = useState(false);
  const confirmDelete = () => {
    if (deletingRef.current) return;
    Alert.alert("탈퇴할까요?", "탈퇴하면 여행과 일정을 다시 볼 수 없어요.", [
      { text: "닫기", style: "cancel" },
      {
        text: "탈퇴하기",
        style: "destructive",
        onPress: async () => {
          if (deletingRef.current) return;
          deletingRef.current = true;
          setDeleting(true);
          try {
            await deleteAccount();
          } catch {
            Alert.alert("탈퇴하지 못했어요", "잠시 후 다시 해주세요.");
          } finally {
            deletingRef.current = false;
            setDeleting(false);
          }
        },
      },
    ]);
  };

  return (
    <SettingsScreenView
      name={user ? user.nickname || user.name || "" : null}
      avatarUri={realProfileImage(freshAvatar ?? user?.profile_image)}
      tripCount={tripsReady ? trips.length : null}
      pastCount={pastCount}
      savedCount={savedCount}
      postCount={postCount}
      onProfileEdit={() => navigation.navigate("ProfileEditScreen")}
      // 내 공개 프로필: 예전엔 이 화면 프로필 줄과 니루톡 오른쪽 위 아이콘 두 곳에서 들어갔는데, 디자인 루프에서 둘 다 빠져(서로 상대가 맡는다고 봄)
      // 내 글의 작성자 이름을 누르는 것 말고는 길이 없었음 → 줄 하나로 되살림
      onMyProfile={user?.id != null ? () => navigation.navigate("타비톡", { screen: "ProfileScreen", params: { userId: Number(user.id), returnTo: "설정" }, initial: false }) : null}
      deleting={deleting}
      onPastTrips={() => navigation.navigate("일정", { screen: "TripHistoryScreen", params: { returnTo: "설정" }, initial: false })}
      onSaved={() => navigation.navigate("검색", { screen: "FavoritesScreen", params: { returnTo: "설정" }, initial: false })}
      onMyPosts={() => navigation.navigate("타비톡", { screen: "MyPostsScreen", params: { returnTo: "설정" }, initial: false })}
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
