import { hasJapanese } from "@/utils/korean";
import { photoUrl } from "@/utils/photoUrl";

type Pickable = { name: string; name_ko?: string | null; thumbnail_url?: string | null; source?: string | null };

// 홈 추천 줄(가볼 곳·유튜버 PICK)에 보여 줄 장소 고르기 — "일본어 이름 빼기 + 사진 있는 곳 먼저 + 앞에서 n개".
// 예전엔 HomeScreen.view와 useYoutuberPicks에 같은 거르기가 두 벌이었고, view 쪽은 렌더마다 sort(비교마다 photoUrl 2번)를 다시 돌렸음
// (code-review.md '오늘·내 정보 최적화' 2번) → 한 곳에 두고 부르는 쪽이 useMemo로 감쌈.
// - 일본어 이름은 화면에 내지 않음(DESIGN.md 일본어 금지)
// - 사진 판정은 photoUrl(더미 주소 dummy.image는 사진 없음) — 같은 그룹 안 순서는 그대로(안정 분할)
// - excludeYoutuber: 가볼 곳 줄은 아래 '유튜버 PICK' 줄과 같은 가게가 두 번 뜨지 않게 source=youtuber를 뺌(12-24 리뷰)
export function displayablePlaces<T extends Pickable>(list: readonly T[], n: number, opts: { excludeYoutuber?: boolean } = {}): T[] {
  const yes: T[] = [];
  const no: T[] = [];
  for (const pl of list) {
    if (opts.excludeYoutuber && pl.source === "youtuber") continue;
    if (hasJapanese(pl.name_ko || pl.name)) continue;
    (photoUrl(pl.thumbnail_url) ? yes : no).push(pl);
  }
  return yes.concat(no).slice(0, n);
}
