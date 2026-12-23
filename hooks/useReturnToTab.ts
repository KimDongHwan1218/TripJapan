import { useCallback } from "react";
import { BackHandler } from "react-native";
import { StackActions, useFocusEffect, useNavigation, useRoute } from "@react-navigation/native";

// 다른 탭에서 건너온 화면의 '뒤로' = 건너오기 전 탭으로.
// 내 정보 → 저장한 곳·내 글은 검색·타비톡 탭 스택에 initial:false로 쌓여서(밑에 허브가 깔림) 뒤로를 누르면
// 그 탭의 허브(둘러보기·니루톡)로 가 '다른 탭으로 가 버림'이 됐음(2026-12-20 버그 찾기).
// 부르는 쪽이 params.returnTo에 탭 이름을 넘기면: 이 화면을 스택에서 빼고(다음에 그 탭을 열면 허브) 그 탭으로 돌아감.
// 폰 뒤로 버튼도 같게. returnTo가 없으면(그 탭 안에서 들어온 경우) null → 원래 goBack을 쓰면 됨.
export function useReturnToTab(enabled = true): (() => void) | null {
  const navigation = useNavigation<any>();
  const returnTo = (useRoute().params as { returnTo?: string } | undefined)?.returnTo;

  const back = useCallback(() => {
    if (!returnTo) return;
    const parent = navigation.getParent();
    navigation.dispatch(StackActions.pop());
    parent?.navigate(returnTo);
  }, [navigation, returnTo]);

  useFocusEffect(
    useCallback(() => {
      if (!returnTo || !enabled) return undefined;
      const sub = BackHandler.addEventListener("hardwareBackPress", () => {
        back();
        return true;
      });
      return () => sub.remove();
    }, [returnTo, enabled, back]),
  );

  return returnTo ? back : null;
}
