// 장소 종류 이름 — 화면마다 '관광'/'관광지'로 달랐음(2026-12-02 코드 리뷰, 사용자 "관광으로 하자").
// 같은 표가 다섯 곳에 따로 있어서 한 곳으로. 시설 종류(코인락커 등)는 서버 facilityKinds가 출처
export const PLACE_CATEGORY_LABEL: Record<string, string> = {
  attraction: "관광",
  restaurant: "맛집",
  cafe: "카페",
  shopping: "쇼핑",
};
