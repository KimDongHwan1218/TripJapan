import { Share, Clipboard } from "react-native";
import { openLink } from "@/utils/openLink";
import type { PlaceDetail } from "../hooks/usePlaceDetail";

// 장소 상세 시안 B·C의 길찾기·공유·주소 복사 — 두 시안이 같이 씀
// 길찾기는 구글 지도 길찾기 URL(앱이 있으면 앱으로 열림). 좌표가 없으면 이름+주소로 검색
export function openDirections(place: PlaceDetail) {
  const dest =
    place.latitude != null && place.longitude != null
      ? `${place.latitude},${place.longitude}`
      : encodeURIComponent(`${place.name} ${place.address ?? ""}`.trim());
  openLink(`https://www.google.com/maps/dir/?api=1&destination=${dest}`);
}

export function sharePlace(place: PlaceDetail) {
  const url =
    place.latitude != null && place.longitude != null
      ? `https://www.google.com/maps/search/?api=1&query=${place.latitude},${place.longitude}`
      : "";
  // 이름은 화면 제목과 같은 한국어 이름 먼저 — 예전엔 원래 이름(일본어)만 보내 받은 사람이 화면과 다른 이름을 봤음(53회차 버그 찾기).
  // 주소는 원문 그대로(현지에서 지도·택시에 쓰는 값)
  const name = place.name_ko || place.name;
  Share.share({ message: [name, place.address, url].filter(Boolean).join("\n") }).catch(() => {});
}

export function copyAddress(place: PlaceDetail) {
  Clipboard.setString(place.address || place.name);
}

export const hasCoords = (place: PlaceDetail) => place.latitude != null && place.longitude != null;
