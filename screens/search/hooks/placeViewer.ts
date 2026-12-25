import { useMemo } from "react";
import { useOptionalAuth } from "@/contexts/AuthContext";

// 둘러보기 장소 요청(GET /places — 지도 usePlacesInBounds·목록 usePlaces)을 '누가' 보는지.
// 왜: 서버는 로그인한 사람의 관심사(내 일정·즐겨찾기)로 순서를 조금 바꾸는데(관심사 B 개인 항, interestOf(req.userId)),
// 앱이 이 요청에 토큰을 안 보내서 둘러보기 화면에선 개인 항이 늘 꺼져 있었음(docs/research/ranking.md 사절 '0번 작업').
// 순서가 사람마다 달라지므로 메모리 캐시 키에도 사용자 id를 넣음 — 안 넣으면 로그아웃·계정 전환 뒤 5분간 앞사람 순서가 보임.
// 토큰은 sessionFetch(AsyncStorage)가 아니라 AuthContext 값을 씀: 캐시 키(사용자 id)와 같은 출처여야
// 시작 직후(저장된 세션을 읽기 전) 토큰만 붙은 응답이 'anon' 키에 저장되는 일이 없음
export type PlaceViewer = { userId: string; token: string | null };

export const ANON_VIEWER: PlaceViewer = { userId: "anon", token: null };

export function usePlaceViewer(): PlaceViewer {
  const auth = useOptionalAuth();
  const id = auth?.user?.id;
  const token = auth?.accessToken ?? null;
  return useMemo(() => (id != null && token ? { userId: String(id), token } : ANON_VIEWER), [id, token]);
}

// 비로그인이면 빈 객체 — 예전과 똑같이 헤더 없이 보냄
export const viewerHeaders = (v: PlaceViewer): Record<string, string> => (v.token ? { Authorization: `Bearer ${v.token}` } : {});
