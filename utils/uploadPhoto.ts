// 사진 한 장 올리기: 서버에서 업로드 주소 받기 → 그 주소로 blob PUT → 저장할 값(storedPhotoValue).
// 예전엔 글쓰기(usePostCreate)·리뷰 쓰기(useReviewWrite)·프로필(useProfileUpload)에 같은 코드가 세 벌 있어
// 사진 접근 7절(비공개 버킷)처럼 바꿀 때마다 세 곳을 같이 고쳐야 했음(code-review.md 12-24 제안 2).
// 화면마다 다른 것(인증 방식·요청 본문·옛 버킷·오류 문구)은 인자로 받는다.
import { storedPhotoValue, type LegacyPhotoBucket } from "@/utils/uploadedPhoto";

export const UPLOAD_FAILED_MESSAGE = "사진을 올리지 못했어요. 잠시 후 다시 해 주세요.";

// 저장소(Supabase) PUT 시간 제한. 업로드 주소는 Supabase 주소라 utils/fetchTimeout(우리 서버 주소만 90초)이 안 걸려,
// 망이 응답 없이 멈추면(안드로이드 fetch는 시간 제한 0) 글쓰기·리뷰·프로필이 '올리는 중'에서 영영 안 끝났음(코드 리뷰 2026-12-26 15:34)
export const UPLOAD_TIMEOUT_MS = 90_000;

// headers는 늘 평범한 객체로 넘김 — 부르는 쪽이 토큰 헤더를 펼쳐 더하기 쉽게
export type SendFn = (url: string, init: RequestInit & { headers?: Record<string, string> }) => Promise<Response>;

export type UploadPhotoOptions = {
  /** 업로드 주소를 주는 서버 주소(예: `${API_BASE}/community/upload-url`) */
  uploadUrlEndpoint: string;
  /** 업로드 주소 요청 본문(filename, kind 등) */
  body: Record<string, unknown>;
  /** 업로드 주소 요청을 보내는 함수 — 인증 방식(401 재시도, 토큰 헤더 등)은 부르는 쪽이 정함 */
  send: SendFn;
  /** bucket 없는 옛 서버 응답일 때 공개 주소를 조립할 버킷 */
  legacyBucket: LegacyPhotoBucket;
  /** 화면마다 달랐던 오류 문구 — 없으면 UPLOAD_FAILED_MESSAGE */
  messages?: {
    presignFailed?: (status: number) => string;
    putFailed?: (status: number) => string;
  };
};

export async function uploadPhoto(uri: string, opts: UploadPhotoOptions): Promise<string> {
  const presigned = await opts.send(opts.uploadUrlEndpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(opts.body),
  });
  // 실패(로그인 만료 등)면 "Presigned URL 에러" 같은 개발용 문구가 그대로 보였음
  if (!presigned.ok) throw new Error(opts.messages?.presignFailed?.(presigned.status) ?? UPLOAD_FAILED_MESSAGE);

  const presign = ((await presigned.json().catch(() => null)) ?? {}) as { url?: unknown; path?: unknown; bucket?: unknown };
  const url = typeof presign.url === "string" ? presign.url : "";
  // 업로드 주소·올리기 결과를 확인 안 해서, 실패해도 없는 파일 주소로 리뷰가 저장돼 깨진 사진이 남았음(2026-12-02 오토파일럿)
  if (!url) throw new Error(UPLOAD_FAILED_MESSAGE);

  const file = await fetch(uri);
  const blob = await file.blob();
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), UPLOAD_TIMEOUT_MS);
  let put: Response;
  try {
    put = await fetch(url, { method: "PUT", headers: { "Content-Type": "image/jpeg" }, body: blob, signal: ctrl.signal });
  } catch (e) {
    // 시간 초과면 영어 'Aborted' 대신 안내 문구
    if (ctrl.signal.aborted) throw new Error(UPLOAD_FAILED_MESSAGE);
    throw e;
  } finally {
    clearTimeout(timer);
  }
  if (!put.ok) throw new Error(opts.messages?.putFailed?.(put.status) ?? UPLOAD_FAILED_MESSAGE);

  // 새 서버면 비공개 버킷 경로만, 옛 서버면 예전처럼 공개 주소(utils/uploadedPhoto, 사진 접근 7절 ③)
  return storedPhotoValue(presign, opts.legacyBucket);
}
