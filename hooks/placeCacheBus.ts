// 둘러보기 장소 캐시(지도 usePlacesInBounds 5분·목록 usePlaces 1분) 비우기 알림.
// 왜: 로그인하면 서버가 내 일정·즐겨찾기로 순서를 바꾸는데(관심사 개인 항, 이미 담은 곳은 내림 — docs/research/ranking.md),
// 일정에 넣거나 하트를 눌러도 앱 메모리 캐시가 끝날 때까지 옛 순서가 그대로 보였음. 서버 clearInterestCache와 짝.
// Context(Trip·Favorites)가 검색 훅 모듈을 직접 import하면 Supabase·지도 코드까지 끌려오고 순환 import 위험이 있어,
// 훅 모듈이 여기에 '비우는 함수'를 등록하고 Context는 clearPlaceListCaches만 부름(훅 모듈을 아직 안 불렀으면 캐시도 없음)
type Clearer = (userId?: string) => void;
const clearers = new Set<Clearer>();

export function onPlaceListCacheClear(fn: Clearer): () => void {
  clearers.add(fn);
  return () => clearers.delete(fn);
}

// userId를 주면 그 사람 키만, 없으면 전부
export function clearPlaceListCaches(userId?: string | number | null) {
  const id = userId == null ? undefined : String(userId);
  for (const fn of clearers) {
    try {
      fn(id);
    } catch {
      /* 캐시 비우기 실패가 일정·저장 성공을 실패로 만들면 안 됨 */
    }
  }
}
