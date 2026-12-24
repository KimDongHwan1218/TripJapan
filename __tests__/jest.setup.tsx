// 화면 테스트 공통 목(jest setupFiles) — 화면 테스트마다 같은 목 5~6개를 되풀이하던 것을 모음(docs/AUTOPILOT.md ② 컴포넌트 테스트).
// 테스트 파일에서 같은 모듈을 다시 jest.mock 하면 그쪽이 이김(기존 ProfileScreen·MyPosts 테스트는 그대로 둠).
// useNavigation·useRoute는 화면마다 params가 달라 여기 두지 않음 — 각 테스트에서.
import React from "react";

// SubTop 등이 useSafeAreaInsets를 씀 — Provider 없이 렌더하려고 라이브러리 공식 목
jest.mock("react-native-safe-area-context", () => require("react-native-safe-area-context/jest/mock").default);
// 읽기 요청이 저장된 토큰을 붙임(utils/sessionFetch) — 라이브러리 공식 목(빈 저장소 = 비로그인)
jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));
// config/env.ts는 .env 값이 없으면 throw — 테스트(CI)에는 .env가 없음
jest.mock("@/config/env", () => ({ ENV: { API_BASE_URL: "https://api.test" } }));
// supabase 클라이언트도 키가 없으면 만들 수 없음 — 쓰는 테스트는 자기 목으로 덮을 것
jest.mock("@/utils/supabaseClient", () => ({ supabase: {} }));
// 아이콘 폰트 비동기 로딩이 act() 밖 setState 경고를 내서 이름만 그리는 가짜로
jest.mock("@expo/vector-icons", () => {
  const { Text } = jest.requireActual("react-native");
  const Icon = ({ name }: { name: string }) => <Text>{`icon:${name}`}</Text>;
  return new Proxy({}, { get: () => Icon });
});
// 지도는 네이티브 모듈 — 자식만 그리는 View로. ref 메서드(fitToCoordinates·animateToRegion)는 빈 함수
jest.mock("react-native-maps", () => {
  const R = jest.requireActual("react");
  const { View } = jest.requireActual("react-native");
  const MapView = R.forwardRef((props: { children?: React.ReactNode }, ref: React.Ref<unknown>) => {
    R.useImperativeHandle(ref, () => ({ fitToCoordinates: () => {}, animateToRegion: () => {}, animateCamera: () => {} }));
    return <View testID="map">{props.children}</View>;
  });
  const Child = (props: { children?: React.ReactNode }) => <View>{props.children}</View>;
  return { __esModule: true, default: MapView, Marker: Child, Polyline: Child, Callout: Child, Circle: Child, PROVIDER_GOOGLE: "google" };
});
