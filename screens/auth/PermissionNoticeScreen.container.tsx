import React from "react";
import PermissionNoticeView, { type PermissionItem } from "./PermissionNoticeScreen.view";

// 앱이 실제로 요청하는 권한만(2026-11-26 기준: useMyLocation·ScheduleMap·FacilityScreen 위치,
// pickImage·ProfileEdit·ImageTranslation 사진·카메라, VoiceTranslation 마이크). 새 권한을 쓰면 여기에도 추가할 것.
const ITEMS: PermissionItem[] = [
  { icon: "location", name: "위치", use: "지도에서 내 위치, 장소까지 거리·길찾기" },
  // 알림: 앱이 로그인 뒤 실제로 묻는데(services/notifications) 이 안내에 없었음(정보 구조 점검 2026-12-03)
  { icon: "notifications", name: "알림", use: "여행 일정·타비톡 댓글 알림" },
  { icon: "image", name: "사진", use: "타비톡 글·프로필 사진 올리기, 사진 번역" },
  { icon: "mic", name: "마이크", use: "음성 번역" },
  { icon: "camera", name: "카메라", use: "메뉴판·간판을 찍어 번역" },
];

export default function PermissionNoticeContainer({ onConfirm }: { onConfirm: () => void }) {
  return <PermissionNoticeView items={ITEMS} onConfirm={onConfirm} />;
}
