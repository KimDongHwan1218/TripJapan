import React from "react";
import PermissionNoticeView, { type PermissionItem } from "./PermissionNoticeScreen.view";

// 앱이 실제로 요청하는 권한만(2026-11-26 기준: useMyLocation·ScheduleMap·FacilityScreen 위치,
// pickImage·ProfileEdit·ImageTranslation 사진·카메라, VoiceTranslation 마이크). 새 권한을 쓰면 여기에도 추가할 것.
// 아이콘은 선(-outline) — iconSize 규칙 "기본은 outline, 선택된 것만 채움"(foundation.ts). 채운 글리프 5개가 잉크 덩어리로 보였음(2026-12-25)
const ITEMS: PermissionItem[] = [
  { icon: "location-outline", name: "위치", use: "지도에서 내 위치, 장소까지 거리·길찾기" },
  // 알림: 앱이 로그인 뒤 실제로 묻는데(services/notifications) 이 안내에 없었음(정보 구조 점검 2026-12-03)
  { icon: "notifications-outline", name: "알림", use: "여행 일정·니루톡 댓글 알림" },
  { icon: "image-outline", name: "사진", use: "니루톡 글·프로필 사진 올리기, 사진 번역" },
  { icon: "mic-outline", name: "마이크", use: "음성 번역" },
  { icon: "camera-outline", name: "카메라", use: "메뉴판·간판을 찍어 번역" },
];

export default function PermissionNoticeContainer({ onConfirm }: { onConfirm: () => void }) {
  return <PermissionNoticeView items={ITEMS} onConfirm={onConfirm} />;
}
