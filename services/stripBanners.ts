import { Ionicons } from "@expo/vector-icons";
import { ENV } from "@/config/env";
import { tones, type ToneKey } from "@/styles/tones";
import { imgSrc, photoUrl } from "@/utils/photoUrl";
import type { StripBannerItem, StripBannerKind, StripBannerPlacement, StripBannerTarget } from "@/constants/stripBanners";

// 띠배너를 서버(관리자 사이트에서 넣고 뺀 strip_banners 표)에서 받아 앱 항목 모양으로 바꾼다(2026-12-24, 사용자 #284 후속).
// 서버: GET /strip-banners?placement=home → [{ id, kind, title, subtitle?, image_url?, icon?, tone?, ad_category?, target }]
// 받은 게 비었거나 실패하면 부르는 쪽(StripBannerSlot)이 constants/stripBanners.ts 상수로 돌아간다 — 마이그레이션 실행 전·서버가 잠든 동안에도 띠가 비지 않게.

const KINDS: ReadonlySet<string> = new Set(["content", "notice", "event", "ad"]);
const AD_CATEGORIES: ReadonlySet<string> = new Set(["restaurant", "cafe", "hotel", "tour", "other"]);

function toTarget(t: any): StripBannerTarget | null {
  if (!t || typeof t !== "object") return null;
  if (typeof t.url === "string" && /^https?:\/\//i.test(t.url)) return { url: t.url };
  if (typeof t.tab === "string" && t.tab) {
    const out: any = { tab: t.tab };
    if (typeof t.screen === "string" && t.screen) out.screen = t.screen;
    if (t.params && typeof t.params === "object" && !Array.isArray(t.params)) out.params = t.params;
    return out;
  }
  return null;
}

// 서버 응답 → StripBannerItem[]. 모양이 틀린 항목은 버린다(누르면 navigate에서 죽거나 빈 띠가 되는 것보다 낫다)
export function mapRemoteStripBanners(raw: unknown): StripBannerItem[] {
  if (!Array.isArray(raw)) return [];
  const glyphs = (Ionicons as any)?.glyphMap as Record<string, unknown> | undefined;
  const out: StripBannerItem[] = [];
  for (const r of raw as any[]) {
    if (!r || typeof r.title !== "string" || !r.title.trim()) continue;
    const target = toTarget(r.target);
    if (!target) continue;
    const kind = (KINDS.has(r.kind) ? r.kind : "content") as StripBannerKind;
    // 광고인데 분류가 없으면 핫페퍼 규칙(filterStripBanners)이 못 거르므로 넣지 않는다
    if (kind === "ad" && !AD_CATEGORIES.has(r.ad_category)) continue;
    const item: StripBannerItem = { id: `remote-${r.id}`, kind, title: r.title.trim(), target };
    if (typeof r.subtitle === "string" && r.subtitle) item.subtitle = r.subtitle;
    // 사진은 utils/photoUrl 규칙으로 — 예전엔 http도 받아 안드로이드(평문 차단)에서 띠 왼쪽이 빈 회색 칸, 앞뒤 공백·더미 주소도 그대로였음.
    // 위키미디어 사진은 User-Agent가 없으면 403이라 imgSrc로(코드 리뷰 2026-12-26 15:34)
    const img = typeof r.image_url === "string" ? photoUrl(r.image_url) : null;
    if (img) item.image = imgSrc(img);
    if (typeof r.icon === "string" && (!glyphs || r.icon in glyphs)) item.icon = r.icon as StripBannerItem["icon"];
    if (typeof r.tone === "string" && r.tone in tones) item.tone = r.tone as ToneKey;
    if (AD_CATEGORIES.has(r.ad_category)) item.adCategory = r.ad_category;
    out.push(item);
  }
  return out;
}

export async function fetchStripBanners(placement: StripBannerPlacement): Promise<StripBannerItem[]> {
  const res = await fetch(`${ENV.API_BASE_URL}/strip-banners?placement=${encodeURIComponent(placement)}`);
  if (!res.ok) throw new Error(`strip-banners ${res.status}`);
  return mapRemoteStripBanners(await res.json());
}

// 받은 게 있으면 그것, 없으면(빈 배열·실패·아직 로딩) 앱 상수
export function pickStripBanners(remote: StripBannerItem[] | null | undefined, fallback: StripBannerItem[]): StripBannerItem[] {
  return remote && remote.length ? remote : fallback;
}
