import { useEffect, useRef, useState } from "react";
import { Alert } from "react-native";
import { authFetch as sharedAuthFetch } from "@/utils/authFetch";
import * as ImagePicker from "expo-image-picker";
import { ENV } from "@/config/env";
import { useAuth } from "@/contexts/AuthContext";
import { errorText } from "@/utils/korean";
import { storedPhotoValue } from "@/utils/uploadedPhoto";

const API_BASE = ENV.API_BASE_URL;
const MAX_IMAGES = 10;

type ExistingReview = {
  id: number;
  rating: number;
  title: string | null;
  content: string;
  image_urls: string[];
};

const REVIEW_EDIT_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

export function useReviewWrite(placeId: number, existingReview?: ExistingReview, onAlreadyWritten?: () => void) {
  const { user, accessToken, refreshAccessToken } = useAuth();
  // 사진 올리기·저장은 길어서(콜드스타트 30~60초) 그사이 갱신된 토큰을 쓰도록 ref로 읽음
  const tokenRef = useRef(accessToken);
  tokenRef.current = accessToken;
  // 일정·지난 여행·여행 후기에서 들어오면 existingReview 없이 열려, 이미 리뷰를 쓴 장소도 새로 쓰기로 열렸고
  // 다 쓰고 올리면 그제야 409 "이미 이 장소에 리뷰를 작성하셨습니다"가 떴음(2026-12-20 버그 찾기 14차)
  // → 열 때 내 리뷰가 있는지 확인해 고치기로 바꾸고, 7일이 지나 못 고치면 바로 알려 줌
  const [editTarget, setEditTarget] = useState<ExistingReview | undefined>(existingReview);
  const isEditMode = !!editTarget;
  const [rating, setRating] = useState(existingReview?.rating ?? 0);
  const [title, setTitle] = useState(existingReview?.title ?? "");
  const [content, setContent] = useState(existingReview?.content ?? "");
  const [images, setImages] = useState<string[]>(existingReview?.image_urls ?? []);
  const [loading, setLoading] = useState(false);
  // 저장이 오래 걸리는 사이(잠든 서버 30~60초) 뒤로 가서 화면을 떠나면, 늦게 온 성공이 onSuccess의
  // navigation.goBack()을 불러 상세 화면까지 한 칸 더 닫혔고, 실패 알림창도 엉뚱한 화면 위에 떴음 → 떠났으면 무시
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (existingReview || !user) return;
    let alive = true;
    fetch(`${API_BASE}/places/${placeId}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!alive || !data) return;
        const mine = (data.reviews ?? []).find((r: any) => String(r.user_id) === String(user.id));
        if (!mine) return;
        if (Date.now() - new Date(mine.created_at).getTime() >= REVIEW_EDIT_WINDOW_MS) {
          Alert.alert("이미 리뷰를 썼어요", "이 장소엔 리뷰를 남겼어요. 쓴 지 7일이 지나 고칠 수 없어요.", [
            { text: "확인", onPress: () => onAlreadyWritten?.() },
          ]);
          return;
        }
        const target: ExistingReview = {
          id: mine.id,
          rating: mine.rating,
          title: mine.title ?? null,
          content: mine.content ?? "",
          image_urls: mine.image_urls ?? [],
        };
        setEditTarget(target);
        // 확인하는 사이 이미 쓰기 시작했으면 쓴 내용은 그대로 둠
        setRating((v) => v || target.rating);
        setTitle((v) => v || (target.title ?? ""));
        setContent((v) => v || target.content);
        setImages((v) => (v.length ? v : target.image_urls));
      })
      .catch(() => {}); // 확인 실패는 무시 — 올릴 때 서버가 다시 막아 줌
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [placeId, user?.id]);

  // 남은 칸만큼만 고르게(글쓰기 usePostCreate와 같은 규칙). 예전엔 늘 10장까지 골라져 넘친 사진이 말없이 잘렸고
  // 같은 사진을 또 고르면 두 번 들어갔음(2026-12-18 버그 찾기)
  async function pickImages() {
    const room = MAX_IMAGES - images.length;
    if (room <= 0) return;
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsMultipleSelection: true,
      selectionLimit: room,
      quality: 0.8,
    });
    if (!result.canceled) {
      const picked = result.assets.map((a) => a.uri);
      setImages((prev) => [...prev, ...picked.filter((u) => !prev.includes(u))].slice(0, MAX_IMAGES));
    }
  }

  function removeImage(uri: string) {
    setImages((prev) => prev.filter((u) => u !== uri));
  }

  // 401이면 토큰을 한 번 갱신해 다시 보냄(utils/authFetch). 예전엔 며칠 만에 연 앱에서
  // 백그라운드 갱신이 끝나기 전에 리뷰를 올리면 서버 401 "유효하지 않거나 만료된 토큰입니다."만 뜨고
  // 다시 눌러도 같았음(2026-12-18 버그 찾기). 새 토큰을 못 얻어 재시도도 못 했으면 만료 안내를 띄움
  async function authFetch(url: string, init: RequestInit & { headers?: Record<string, string> }): Promise<Response> {
    const auth = { token: tokenRef.current };
    const used = auth.token;
    const res = await sharedAuthFetch(url, init, auth, refreshAccessToken);
    if (res.status === 401 && auth.token === used) throw new Error("로그인이 만료됐어요. 다시 로그인해주세요.");
    return res;
  }

  async function uploadSingleImage(uri: string): Promise<string> {
    const filename = `review_${placeId}_${Date.now()}_${Math.random().toString(36).slice(2)}.jpg`;
    const presigned = await authFetch(`${API_BASE}/community/upload-url`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ filename, kind: "review" }),
    });
    // 업로드 주소·올리기 결과를 확인 안 해서, 실패해도 없는 파일 주소로 리뷰가 저장돼 깨진 사진이 남았음(2026-12-02 오토파일럿)
    const presign = presigned.ok ? await presigned.json() : ({} as { url?: string; path?: string; bucket?: string });
    const { url } = presign;
    if (!url) throw new Error("사진을 올리지 못했어요. 잠시 후 다시 해 주세요.");
    const file = await fetch(uri);
    const blob = await file.blob();
    const put = await fetch(url, { method: "PUT", headers: { "Content-Type": "image/jpeg" }, body: blob });
    if (!put.ok) throw new Error("사진을 올리지 못했어요. 잠시 후 다시 해 주세요.");
    // 새 서버면 비공개 버킷 경로만, 옛 서버면 예전처럼 공개 주소(utils/uploadedPhoto, 사진 접근 7절 ③)
    return storedPhotoValue(presign, "post-images");
  }

  // 리뷰 저장 직전까지 다 올린 사진 — 예전엔 저장이 실패해 다시 누르면 사진 10장을 처음부터 다시 올려
  // 오래 걸렸고 버킷에 같은 사진이 쌓였음 → 이미 올린 건 주소를 재사용
  const uploadedRef = useRef(new Map<string, string>());
  // 연타로 저장이 두 번 가면 두 번째가 409 "이미 이 장소에 리뷰를 작성하셨습니다"를 띄웠음 — loading은 다음 렌더에야 버튼을 막음
  const submittingRef = useRef(false);

  async function submit(onSuccess: () => void) {
    if (submittingRef.current) return;
    if (rating === 0) {
      Alert.alert("별점 필요", "별점을 선택해주세요.");
      return;
    }
    if (!content.trim()) {
      Alert.alert("내용 필요", "리뷰 내용을 입력해주세요.");
      return;
    }

    submittingRef.current = true;
    setLoading(true);
    try {
      const uploadedUrls: string[] = [];
      for (const uri of images) {
        if (uri.startsWith("http")) {
          uploadedUrls.push(uri);
          continue;
        }
        const remote = uploadedRef.current.get(uri) ?? (await uploadSingleImage(uri));
        uploadedRef.current.set(uri, remote);
        uploadedUrls.push(remote);
      }

      const url = isEditMode
        ? `${API_BASE}/places/${placeId}/reviews/${editTarget!.id}`
        : `${API_BASE}/places/${placeId}/reviews`;

      // 작성도 토큰으로(서버가 작성자를 토큰에서 정함 — 본문 user_id는 예전 서버 호환용, 2026-12-02 보안 리뷰)
      const res = await authFetch(url, {
        method: isEditMode ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          user_id: user?.id ?? null,
          rating,
          title: title.trim() || undefined,
          content: content.trim(),
          image_urls: uploadedUrls,
        }),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => null);
        // 서버 리뷰 라우트는 { error }로 줌 — message만 읽어서 이미 쓴 장소면 "review post failed: 409" 영어가 떴음(2026-12-03 오토파일럿)
        throw new Error(body?.message ?? body?.error ?? `review ${isEditMode ? "edit" : "post"} failed: ${res.status}`);
      }

      if (mountedRef.current) onSuccess();
    } catch (err: any) {
      if (!mountedRef.current) return;
      Alert.alert("오류", errorText(err, `리뷰를 ${isEditMode ? "고치지" : "올리지"} 못했어요.`));
    } finally {
      submittingRef.current = false;
      if (mountedRef.current) setLoading(false);
    }
  }

  return {
    isEditMode,
    rating, setRating,
    title, setTitle,
    content, setContent,
    images,
    maxImages: MAX_IMAGES,
    loading,
    pickImages,
    removeImage,
    submit,
  };
}
