import { useCallback, useRef } from "react";
import { useFocusEffect } from "@react-navigation/native";

// 화면에 다시 돌아왔을 때만 refetch(리뷰 작성 후 돌아오기 등). 첫 포커스는 데이터 훅이 이미 받는 중이라 건너뜀
// — 예전엔 첫 진입에 같은 요청이 2번 갔음(2026-12-02 코드 리뷰).
// refetch는 ref로 읽고 포커스 콜백은 한 번만 만든다: 둘러보기 탭이 상세 A에 있을 때 홈·일정에서 B를 누르면 params만 바뀌어
// refetch가 새 함수가 되는데, 콜백 의존성에 refetch가 있으면 포커스 중에도 useFocusEffect가 다시 돌아
// 데이터 훅의 useEffect와 함께 /places/:id가 2번 나갔음(2026-12-26 코드 리뷰 둘러보기 1번)
export function useRefetchOnRefocus(refetch: () => unknown) {
  const refetchRef = useRef(refetch);
  refetchRef.current = refetch;
  const focusedOnce = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (!focusedOnce.current) {
        focusedOnce.current = true;
        return;
      }
      refetchRef.current();
    }, [])
  );
}
