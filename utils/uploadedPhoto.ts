// 사진 업로드 주소 응답({url, path, bucket}) → DB에 저장할 값.
// 사진 접근 7절 ③(2026-12-23): 서버가 새 비공개 버킷(user-photos)을 쓰면 응답에 bucket이 붙음 → path만 저장하고,
// 읽을 땐 서버가 서명 주소로 바꿔 줌(서버 utils/signPhotos.js). 예전엔 앱이 ".../object/public/<버킷>/<path>" 공개 주소를
// 직접 조립해 저장해서, 주소만 알면 로그인·차단·삭제와 상관없이 원본이 열렸음(docs/research/photo-access.md).
// bucket이 없는 옛 서버 응답(공개 버킷 post-images·profile-images)이면 예전처럼 공개 주소를 조립(서버 되돌림 대비).
const SUPABASE_PUBLIC_BASE = "https://wwmdmngncknalzfcpejn.supabase.co/storage/v1/object/public";

export type LegacyPhotoBucket = "post-images" | "profile-images";

export function storedPhotoValue(res: { path?: unknown; bucket?: unknown }, legacyBucket: LegacyPhotoBucket): string {
  const path = typeof res.path === "string" ? res.path.trim() : "";
  if (!path) throw new Error("사진을 올리지 못했어요. 잠시 후 다시 해 주세요.");
  if (typeof res.bucket === "string" && res.bucket && res.bucket !== legacyBucket) return path;
  return `${SUPABASE_PUBLIC_BASE}/${legacyBucket}/${path}`;
}

// 화면에 바로 그릴 수 있는 값인가 — 저장한 path("u1/post/….jpg")는 주소가 아니라 그리면 깨진 그림이 됨.
// 서버가 서명 주소로 바꿔 주기 전의 값(방금 올린 path)을 미리보기에 쓰지 않게 거르는 용도.
export function isDrawableUri(uri?: string | null): uri is string {
  return typeof uri === "string" && /^[a-z][a-z0-9+.-]*:/i.test(uri.trim());
}

// 서버가 비공개 버킷 사진에 붙여 준 서명 주소(…/storage/v1/object/sign/<버킷>/<경로>?token=…)인가.
// 서명 주소는 유효시간이 있어(니루톡 24시간, 그 밖 1시간 — 서버 utils/signPhotos.js) 기기에 저장하면 나중에 깨짐.
export function isSignedPhotoUrl(uri?: string | null): boolean {
  return typeof uri === "string" && /\/storage\/v1\/object\/sign\//.test(uri);
}

const unsign = (v: unknown) => (isSignedPhotoUrl(v as string) ? "" : v);
const unsignList = (v: unknown) => (Array.isArray(v) ? v.map(unsign) : v);

type SavablePost = { image_urls?: unknown; profile_image_url?: unknown; place_reviews?: unknown };

// 니루톡 글 목록을 기기에 저장하기 전에 서명 주소만 빈 칸("")으로 바꿈(사용자 #354 선택 ①, 2026-12-24).
// 왜: 저장본은 다음 실행 때 잠든 서버(30~60초)를 기다리는 동안 먼저 보여 주는데, 그 사이 서명이 만료돼 사진이 깨진 그림으로 나왔음.
// 빈 칸은 화면이 회색 자리로 그리고(ExploreBlock·PhotoStrip·PostRow·ImageGrid·Avatar), 새 목록이 오면 바로 채워짐.
// 칸 수는 유지(사진 탭·홈 사진 줄이 image_urls 길이로 사진 글을 고르므로). 옛 공개 주소·장소 사진(place_thumbnail_url)은 만료가 없어 그대로.
export function stripSignedPhotos<T extends SavablePost>(posts: T[]): T[] {
  return posts.map((p) => {
    if (!p || typeof p !== "object") return p;
    const out: any = { ...p };
    if (out.image_urls !== undefined) out.image_urls = unsignList(out.image_urls);
    if (out.profile_image_url !== undefined) out.profile_image_url = unsign(out.profile_image_url);
    if (Array.isArray(out.place_reviews))
      out.place_reviews = out.place_reviews.map((r: any) => (r && typeof r === "object" ? { ...r, image_urls: unsignList(r.image_urls) } : r));
    return out as T;
  });
}
