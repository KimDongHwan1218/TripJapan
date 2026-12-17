import { Alert, Linking } from "react-native";

// 바깥 앱(브라우저·메일·전화·지도) 열기. Linking.openURL은 열 앱이 없으면(메일 앱 없는 기기, 전화 없는 태블릿)
// 거절된 Promise를 돌려주는데 catch가 없으면 누르는 사람에겐 아무 반응이 없음(코드 리뷰 25회차 placeActions).
// 실패하면 알림으로 이유를 알려 준다.
export function openLink(url: string, fail = "이 기기에서 열 수 있는 앱이 없어요.") {
  Linking.openURL(url).catch(() => Alert.alert("열 수 없어요", fail));
}
