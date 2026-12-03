import React from "react";
import { Alert, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { Asset, Card, FadeUp, kit, ListRow, Page, Top } from "@/components/kit";
import { tones } from "@/styles/tones";
import { useAuth } from "@/contexts/AuthContext";
import profilePlaceholder from "@/assets/images/profile-placeholder.png";

// 설정 "토스형": 프로필 / 메뉴 / 계정 카드 셋. 섹션 제목은 뺌(줄 이름으로 충분).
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
      <Top />
      <Page>
        {user && (
          <FadeUp index={0}>
            <Card>
              <ListRow
                left={<Asset image={user.profile_image ? { uri: user.profile_image } : profilePlaceholder} size={52} />}
                title={user.nickname || user.name || ""}
                sub="프로필 편집"
                arrow
                onPress={() => navigation.navigate("ProfileEditScreen")}
              />
            </Card>
          </FadeUp>
        )}
        <FadeUp index={1}>
          <Card>
            <ListRow left={<Asset icon="notifications" color={tones.yellow.fg} />} title="알림" arrow onPress={() => navigation.navigate("NotificationSettingsScreen")} />
            <ListRow left={<Asset icon="megaphone" color={tones.blue.fg} />} title="공지사항" arrow onPress={() => navigation.navigate("NoticeScreen")} />
            <ListRow left={<Asset icon="call" color={tones.orange.fg} />} title="긴급 연락처" arrow onPress={() => navigation.navigate("EmergencyContactsScreen")} />
            <ListRow left={<Asset icon="chatbubble-ellipses" color={tones.teal.fg} />} title="고객센터" arrow onPress={() => navigation.navigate("SupportScreen")} />
            <ListRow left={<Asset icon="document-text" color={tones.purple.fg} />} title="약관" arrow onPress={() => navigation.navigate("PolicyScreen")} />
          </Card>
        </FadeUp>
        <FadeUp index={2}>
          <Card>
            <ListRow title="로그아웃" onPress={confirmLogout} />
            <ListRow title="회원 탈퇴" titleColor={kit.text3} onPress={confirmDelete} />
          </Card>
        </FadeUp>
      </Page>
    </View>
  );
}
