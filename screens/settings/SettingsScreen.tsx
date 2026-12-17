import React from "react";
import { Alert, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { Asset, Card, FadeUp, kit, ListRow, Page, SubTop } from "@/components/kit";
import { tones } from "@/styles/tones";
import { colors } from "@/styles/colors";
import { useAuth } from "@/contexts/AuthContext";
import TripAlbum from "./components/TripAlbum";
import profilePlaceholder from "@/assets/images/profile-placeholder.png";

// 내 정보(옛 설정 탭) — 정보 구조 공통(2026-12-03 사용자 #50, docs/research/ia-audit.md 앱 전체 구조 4).
// "나"에 관한 것이 세 탭에 흩어져 서로 링크가 없었음(프로필 보기=타비톡, 편집=설정, 저장한 곳=검색, 지난 여행=일정, 내 글=진입로 없음).
// 위계: 1 나(프로필) 2 내가 남긴 것(지난 여행·저장한 곳·내가 쓴 글) 3 여행 중 급할 때(긴급 연락처) 4 드물게 쓰는 설정 5 계정.
// 카드 다섯, 섹션 제목은 뺌(줄 이름으로 충분).
// 다이얼로그 왼쪽 버튼은 "닫기" — "취소"는 진행 중인 게 취소되는 걸로 오해할 수 있음
export default function SettingsToss() {
  const navigation = useNavigation<any>();
  const { user, logout, deleteAccount } = useAuth();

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
    <View style={{ flex: 1, backgroundColor: kit.bg }}>
      {/* 내 정보(프로필형)의 톱니로 들어오는 두 번째 화면 — 루트용 Top이라 뒤로 버튼이 없었음(17회차) */}
      <SubTop onBack={() => navigation.goBack()} title="설정" background={kit.bg} />
      <Page>
        {user && (
          <FadeUp index={0}>
            <Card>
              <ListRow
                left={<Asset image={user.profile_image ? { uri: user.profile_image } : profilePlaceholder} size={52} />}
                title={user.nickname || user.name || ""}
                sub="내 프로필 보기"
                arrow
                onPress={() => navigation.navigate("타비톡", { screen: "ProfileScreen", params: { userId: user.id }, initial: false })}
              />
            </Card>
          </FadeUp>
        )}
        {/* 선택지 3 여행 기록형(시안 D): 다녀온·갈 여행을 앨범처럼 맨 위 — '지난 여행' 줄을 대신함 */}
        <FadeUp index={1} style={{ marginVertical: 12 }}>
          <TripAlbum />
        </FadeUp>
        <FadeUp index={1}>
          <Card>
            <ListRow left={<Asset icon="airplane" color={tones.blue.fg} />} title="지난 여행" arrow onPress={() => navigation.navigate("일정", { screen: "TripHistoryScreen", initial: false })} />
            <ListRow left={<Asset icon="heart" color={colors.primary} />} title="저장한 곳" arrow onPress={() => navigation.navigate("검색", { screen: "FavoritesScreen", initial: false })} />
            <ListRow left={<Asset icon="document-text" color={tones.teal.fg} />} title="내가 쓴 글" arrow onPress={() => navigation.navigate("타비톡", { screen: "MyPostsScreen", initial: false })} />
          </Card>
        </FadeUp>
        <FadeUp index={2}>
          <Card>
            <ListRow left={<Asset icon="call" color={tones.orange.fg} />} title="긴급 연락처" sub="대사관·경찰·병원" arrow onPress={() => navigation.navigate("EmergencyContactsScreen")} />
          </Card>
        </FadeUp>
        <FadeUp index={3}>
          <Card>
            <ListRow left={<Asset icon="person" color={kit.text2} />} title="프로필 편집" arrow onPress={() => navigation.navigate("ProfileEditScreen")} />
            <ListRow left={<Asset icon="notifications" color={tones.yellow.fg} />} title="알림" arrow onPress={() => navigation.navigate("NotificationSettingsScreen")} />
            <ListRow left={<Asset icon="megaphone" color={tones.blue.fg} />} title="공지사항" arrow onPress={() => navigation.navigate("NoticeScreen")} />
            <ListRow left={<Asset icon="chatbubble-ellipses" color={tones.teal.fg} />} title="고객센터" arrow onPress={() => navigation.navigate("SupportScreen")} />
            <ListRow left={<Asset icon="document-text" color={tones.purple.fg} />} title="약관" arrow onPress={() => navigation.navigate("PolicyScreen")} />
          </Card>
        </FadeUp>
        <FadeUp index={4}>
          <Card>
            <ListRow title="로그아웃" onPress={confirmLogout} />
            <ListRow title="회원 탈퇴" titleColor={kit.text3} onPress={confirmDelete} />
          </Card>
        </FadeUp>
      </Page>
    </View>
  );
}
