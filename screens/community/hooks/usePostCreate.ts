import { useRef, useState } from "react";
import { Alert } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { ENV } from "@/config/env";
import { useAuth } from "@/contexts/AuthContext";
import { authFetch as sharedAuthFetch } from "@/utils/authFetch";
import { errorText } from "@/utils/korean";
import { storedPhotoValue } from "@/utils/uploadedPhoto";

const API_BASE = ENV.API_BASE_URL;
const MAX_IMAGES = 10;

// initialImages: 수정 모드에서 기존 글의 이미지 URL(이미 업로드된 것) — 새로 고르지 않으면 그대로 유지
export function usePostCreate(initialImages: string[] = []) {
  const { accessToken, refreshAccessToken } = useAuth();
  // 사진 올리기·저장은 길어서(콜드스타트 30~60초) 그사이 갱신된 토큰을 쓰도록 ref로 읽음(리뷰 쓰기 useReviewWrite와 같은 규칙)
  const tokenRef = useRef(accessToken);
  tokenRef.current = accessToken;
  const [loading, setLoading] = useState(false);
  const [images, setImages] = useState<string[]>(initialImages);
  const busy = useRef(false);
  // 고른 사진(로컬 uri) → 이미 올려 저장할 값. 일부만 실패해 다시 누를 때 올린 건 재사용.
  // 예전엔 images를 올린 주소로 바꿔 두고 "http로 시작하면 올린 것"으로 봤는데, 새 서버는 주소가 아닌 경로(u1/post/….jpg)를 줘서
  // 그 방식이면 경로를 다시 올리려 하고(로컬 파일이 아님) 미리보기도 깨짐(사진 접근 7절 ③) → 리뷰 쓰기(useReviewWrite)처럼 지도 따로
  const uploaded = useRef(new Map<string, string>());

  // 고른 사진은 뒤에 붙임(10장까지). 예전엔 통째로 바꿔서 다시 고르면 앞서 고른 사진이, 수정 모드에선 원래 글 사진까지
  // 사라졌음(2026-12-02 오토파일럿)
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

  function removeImage(index: number) {
    setImages((prev) => prev.filter((_, i) => i !== index));
  }

  // 401이면 토큰을 한 번 갱신해 다시 보냄(utils/authFetch). 예전엔 며칠 만에 연 앱에서 백그라운드 갱신이 끝나기 전에
  // 글을 올리면 "유효하지 않거나 만료된 토큰입니다."(사진이 있으면 "사진을 올리지 못했어요")만 뜨고 다시 눌러도 같았음
  // — 리뷰 쓰기는 2026-12-18에 고쳤는데 글쓰기는 그대로였음(버그 찾기). 사진 여러 장이 동시에 401이어도 갱신 요청은 AuthContext가 하나로 묶고, 받은 새 토큰은 같은 auth로 뒤 요청(저장)이 이어 씀
  function authed(auth: { token: string | null }) {
    return (url: string, init: RequestInit) => sharedAuthFetch(url, init, auth, refreshAccessToken);
  }

  async function uploadSingleImage(uri: string, send: (url: string, init: RequestInit) => Promise<Response>): Promise<string> {
    const filename = `post_${Date.now()}_${Math.random().toString(36).slice(2)}.jpg`;

    const presigned = await send(`${API_BASE}/community/upload-url`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ filename, kind: "post" }),
    });

    // 실패(로그인 만료 등)면 "Presigned URL 에러" 같은 개발용 문구가 그대로 보였음
    const presign = presigned.ok ? await presigned.json() : ({} as { url?: string; path?: string; bucket?: string });
    const { url } = presign;
    if (!url) throw new Error("사진을 올리지 못했어요. 잠시 후 다시 해 주세요.");

    const file = await fetch(uri);
    const blob = await file.blob();

    const uploadRes = await fetch(url, {
      method: "PUT",
      headers: { "Content-Type": "image/jpeg" },
      body: blob,
    });

    if (!uploadRes.ok) throw new Error("이미지 업로드 실패");

    // 새 서버면 비공개 버킷 경로만, 옛 서버면 예전처럼 공개 주소(utils/uploadedPhoto, 사진 접근 7절 ③)
    return storedPhotoValue(presign, "post-images");
  }

  async function submitPost(params: {
    userId: number | undefined;
    boardType: string;
    title: string;
    body: string;
    editPostId?: number;
    onSuccess: (newPost: any) => void;
  }) {
    const { userId, boardType, title, body, editPostId, onSuccess } = params;

    if (!title.trim() || !body.trim()) {
      Alert.alert("입력 오류", "제목과 내용을 모두 입력해주세요.");
      return;
    }

    // 등록 연타 막기 — loading은 다시 그려진 뒤에야 버튼을 막아서, 그 전의 두 번째 탭으로 같은 글이 두 개 생길 수 있었음(2026-12-03 24회차)
    if (busy.current) return;
    busy.current = true;
    try {
      setLoading(true);
      const send = authed({ token: tokenRef.current });

      // 이미 업로드된 이미지(수정 모드의 기존 URL)는 다시 올리지 않음. 한 장씩 차례로 올리던 것을 동시에(순서는 유지)
      // 일부만 실패하면 올라간 사진은 주소로 바꿔 둠 — 예전엔 Promise.all이라 성공한 것도 버려져 다시 누르면 전부 다시 올렸음
      const settled = await Promise.allSettled(
        images.map((uri) => {
          if (uri.startsWith("http")) return Promise.resolve(uri);
          const done = uploaded.current.get(uri);
          return done ? Promise.resolve(done) : uploadSingleImage(uri, send).then((v) => (uploaded.current.set(uri, v), v));
        })
      );
      if (settled.some((r) => r.status === "rejected")) {
        throw new Error("사진 일부를 올리지 못했어요. 다시 눌러 주세요.");
      }
      const uploadedUrls = settled.map((r) => (r as PromiseFulfilledResult<string>).value);

      const payload = { category: boardType, title: title.trim(), content: body.trim(), image_urls: uploadedUrls };
      // 수정이면 PATCH — 예전엔 글 상세의 "수정"이 빈 작성 화면을 열어서 저장하면 새 글이 하나 더 생겼음
      const res = editPostId
        ? await send(`${API_BASE}/community/posts/${editPostId}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          })
        : await send(`${API_BASE}/community/posts`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ user_id: userId, ...payload }),
          });

      const newPost = await res.json();
      if (!res.ok) throw new Error(newPost?.message ?? "게시글 저장 실패");
      onSuccess(newPost);
    } catch (err: any) {
      Alert.alert("글을 올리지 못했어요", errorText(err, "잠시 후 다시 시도해 주세요."));
    } finally {
      busy.current = false;
      setLoading(false);
    }
  }

  return { loading, images, pickImages, removeImage, submitPost };
}
