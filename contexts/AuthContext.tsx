import React, { createContext, useContext, useState, useEffect, useRef, ReactNode } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { ENV } from "@/config/env";
import { syncPushTokenSilently, unregisterPushToken } from "@/services/notifications";



type User = {
  id: string;
  email?: string;
  phone?: string;
  bio?: string;
  name?: string;
  nickname?: string;
  profile_image?: string;
};

interface AuthData {
  user: User;
  accessToken: string;
  refreshToken: string;
}

type UpdateProfilePayload = {
  nickname?: string;
  bio?: string;
  profile_image?: string;
  phone?: string;
  email?: string;
};

type AuthContextType = {
  user: User | null;
  accessToken: string | null;
  loading: boolean;
  login: (data: AuthData) => Promise<void>;
  logout: () => Promise<void>;
  updateProfile: (payload: UpdateProfilePayload) => Promise<void>;
  deleteAccount: () => Promise<void>;
  refreshAccessToken: () => Promise<string | null>;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const API_BASE = ENV.API_BASE_URL;


  
  // refreshToken으로 accessToken을 조용히 재발급 — 실패해도 기존 세션은 그대로 둠 (네트워크 오류 등과 구분 안 함)
  // 갱신이 동시에 두 번 돌면(시작할 때 갱신 + 401 난 여행 만들기의 갱신) 먼저 끝난 쪽이 refreshToken을 바꿔
  // 뒤의 것이 "옛 세션 응답"으로 버려져 null → 멀쩡한데 "로그인이 만료됐어요"가 떴음(20회차 버그 찾기).
  // 진행 중인 갱신이 있으면 그 결과를 같이 씀
  const refreshing = useRef<Promise<string | null> | null>(null);
  const refreshAccessToken = (): Promise<string | null> => {
    if (!refreshing.current) {
      const p: Promise<string | null> = refreshOnce().finally(() => {
        if (refreshing.current === p) refreshing.current = null; // 로그인·로그아웃으로 이미 비웠으면 새 것을 지우지 않음
      });
      refreshing.current = p;
    }
    return refreshing.current;
  };
  const refreshOnce = async (): Promise<string | null> => {
    try {
      const savedRefresh = await AsyncStorage.getItem("refreshToken");
      if (!savedRefresh) return null;

      const res = await fetch(`${API_BASE}/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken: savedRefresh }),
      });
      // 콜드스타트면 응답이 30~60초 늦음 — 그사이 로그아웃·다른 계정 로그인을 했으면 이 응답은 옛 세션 것.
      // 예전엔 늦게 온 401이 새로 로그인한 계정을 로그아웃시키거나, 성공 응답이 옛 토큰을 다시 넣었음(2026-12-02 코드 리뷰)
      if ((await AsyncStorage.getItem("refreshToken")) !== savedRefresh) return null;
      // 서버가 refreshToken 자체를 거절(401)하면 저장된 세션은 더 이상 쓸 수 없음 — 서버 JWT_SECRET 변경
      // 등으로 토큰이 무효가 됐는데도 로그인된 척 남아서 좋아요/즐겨찾기 등이 조용히 전부 실패하던 문제가
      // 있었음 → 로그아웃해서 로그인 화면으로. (네트워크 오류·5xx는 세션 유지)
      if (res.status === 401) {
        await logout();
        return null;
      }
      if (!res.ok) return null;

      const data = await res.json();
      // 200인데 accessToken이 없으면(서버 응답 형식 변경·프록시 오류 페이지 등) 예전엔 undefined를 그대로 저장해
      // 다음 요청이 "Bearer undefined"로 나가 전부 401이 났음(코드 리뷰) → 실패로 보고 기존 세션은 건드리지 않음
      if (typeof data?.accessToken !== "string" || !data.accessToken) return null;
      setAccessToken(data.accessToken);
      await AsyncStorage.setItem("accessToken", data.accessToken);
      if (data.refreshToken) await AsyncStorage.setItem("refreshToken", data.refreshToken);
      return data.accessToken;
    } catch (e) {
      console.error("accessToken 재발급 실패:", e);
      return null;
    }
  };

  // 앱 시작 시 자동 로그인
  useEffect(() => {
    // 인트로 화면이 순간적으로 깜빡이고 사라지지 않도록 최소 노출 시간 보장 — 1200은 저장된 토큰으로
    // 바로 들어갈 수 있는데도 매번 1.2초를 기다리게 해서 느려 보였음 → 문구가 한 번 떠오를 정도만
    const MIN_LOADING_MS = 700;
    const startedAt = Date.now();

    const loadAuth = async () => {
      try {
        const savedUser = await AsyncStorage.getItem("user");
        const savedAccess = await AsyncStorage.getItem("accessToken");

        if (savedUser && savedAccess) {
          setUser(JSON.parse(savedUser));
          setAccessToken(savedAccess);
          void syncPushTokenSilently(savedAccess); // 권한이 이미 있을 때만, 창 없이(#147)
          // 저장된 토큰으로 일단 화면부터 띄우고, 갱신은 백그라운드에서 조용히 진행.
          // 예전엔 이 갱신이 끝날 때까지 스플래시에서 기다렸는데, 백엔드가 콜드스타트
          // 상태(무료 서버 슬립)면 이 요청 하나 때문에 앱이 30~60초씩 안 뜨는 문제가 있었음.
          // accessToken은 7일간 유효해서 굳이 시작할 때마다 막아서 기다릴 필요가 없음.
          refreshAccessToken();
        } else if (ENV.TEST_LOGIN_SECRET) {
          // 에뮬레이터 자동 테스트 빌드: 테스트 전용 계정으로 바로 로그인(docs/AUTOPILOT.md).
          // 카카오·구글은 브라우저를 거쳐 자동화가 깨지기 쉬움
          const res = await fetch(`${API_BASE}/auth/test-login`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ secret: ENV.TEST_LOGIN_SECRET }),
          });
          if (res.ok) await login(await res.json());
        }
      } catch (e) {
        console.error("Auth load error:", e);
      } finally {
        const elapsed = Date.now() - startedAt;
        const remaining = Math.max(0, MIN_LOADING_MS - elapsed);
        setTimeout(() => setLoading(false), remaining);
      }
    };

    loadAuth();
  }, []);

  // 로그인
  const login = async (data: AuthData) => {
    refreshing.current = null; // 다른 계정의 진행 중 갱신 결과(null)를 새 계정 요청이 같이 받지 않게(21회차 재검토)
    setUser(data.user);
    setAccessToken(data.accessToken);
    void syncPushTokenSilently(data.accessToken); // 로그아웃 때 지운 토큰을 다시 등록(권한 있을 때만)

    await AsyncStorage.setItem("user", JSON.stringify(data.user));
    await AsyncStorage.setItem("accessToken", data.accessToken);
    await AsyncStorage.setItem("refreshToken", data.refreshToken);
  };

  // 로그아웃
  const logout = async () => {
    refreshing.current = null; // 다른 계정의 진행 중 갱신 결과(null)를 새 계정 요청이 같이 받지 않게(21회차 재검토)
    // 로그아웃한 폰으로 알림이 계속 가지 않게 서버에서 이 폰 토큰을 먼저 지움(토큰이 있어야 지울 수 있음, #147)
    // 기다리지 않음 — 잠든 서버(30~60초) 때문에 로그아웃이 늦어지면 안 됨
    // 상태의 accessToken은 시작 때 갱신 실패로 불린 logout(첫 렌더 클로저)에선 null이라 서버에서 못 지웠음 → 저장된 값을 먼저 읽음
    const savedAccess = (await AsyncStorage.getItem("accessToken")) ?? accessToken;
    void unregisterPushToken(savedAccess);
    setUser(null);
    setAccessToken(null);

    await AsyncStorage.removeItem("user");
    await AsyncStorage.removeItem("accessToken");
    await AsyncStorage.removeItem("refreshToken");
  };


  // 인증이 필요한 요청을 보내고, 401이면 토큰을 한 번 갱신해 다시 보냄(TripContext의 withAuth와 같은 규칙).
  // 탈퇴·프로필 수정은 재시도가 없어서, 며칠 안 켠 앱에서 백그라운드 갱신이 잠든 서버 때문에 늦으면
  // 만료 토큰으로 나가 '실패'만 뜨고 다시 해도 같았음(코드 리뷰). auth.token은 갱신된 토큰으로 바뀌어
  // 프로필 수정처럼 요청을 두 번 보내는 곳에서 두 번째 요청이 또 401 → 또 갱신하지 않게 함
  const authFetch = async (url: string, init: RequestInit, auth: { token: string }): Promise<Response> => {
    const send = (token: string) =>
      fetch(url, { ...init, headers: { ...(init.headers as Record<string, string>), Authorization: `Bearer ${token}` } });
    const used = auth.token;
    const res = await send(used);
    if (res.status !== 401) return res;
    // 시작 때 백그라운드 갱신이 먼저 끝났으면 이 갱신은 null(옛 세션 응답 무시 규칙) → 저장된 새 토큰으로 다시 보냄
    const newToken = (await refreshAccessToken()) ?? (await AsyncStorage.getItem("accessToken").catch(() => null));
    if (!newToken || newToken === used) return res;
    auth.token = newToken;
    return send(newToken);
  };

const deleteAccount = async () => {
    if (!user?.id || !accessToken) {
      throw new Error("로그인 정보를 찾지 못했어요.");
    }

    // 예전엔 서버 오류를 삼키고 무조건 로그아웃해서, 탈퇴가 안 됐는데(서버에 경로도 없었음) 된 것처럼 보였음(2026-12-04)
    // → 서버가 성공했을 때만 로그아웃. 실패는 던져서 설정 화면이 "탈퇴하지 못했어요"를 띄움
    const response = await authFetch(`${API_BASE}/users/${user.id}`, { method: "DELETE" }, { token: accessToken });
    if (!response.ok) throw new Error(`탈퇴 실패 (code: ${response.status})`);

    await logout();
  };

  // 프로필 업데이트
  const updateProfile = async (payload: UpdateProfilePayload) => {
    if (!user || !accessToken) return;
    const auth = { token: accessToken };

    // 1️⃣ users 업데이트
    const userPayload: any = {};
    if (payload.phone !== undefined) userPayload.phone = payload.phone;
    if (payload.email !== undefined) userPayload.email = payload.email;

    if (Object.keys(userPayload).length > 0) {
      const res = await authFetch(
        `${API_BASE}/users/${user.id}`,
        { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(userPayload) },
        auth
      );

      if (!res.ok) throw new Error("유저 정보 업데이트 실패");
    }

    // 2️⃣ profiles 업데이트 (userId 기준)
    const profilePayload: any = {};
    if (payload.nickname !== undefined) profilePayload.nickname = payload.nickname;
    if (payload.bio !== undefined) profilePayload.bio = payload.bio;
    if (payload.profile_image !== undefined)
      profilePayload.profile_image = payload.profile_image;

    if (Object.keys(profilePayload).length > 0) {
      const res = await authFetch(
        `${API_BASE}/profiles/${user.id}`,
        { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(profilePayload) },
        auth
      );

      if (!res.ok) throw new Error("프로필 업데이트 실패");
    }

    // 3️⃣ 로컬 상태 병합 (ID 오염 없음)
    const nextUser: User = {
      ...user,
      ...userPayload,
      ...profilePayload,
    };

    setUser(nextUser);
    await AsyncStorage.setItem("user", JSON.stringify(nextUser));
  };

  return (
    <AuthContext.Provider value={{ user, accessToken, loading, login, logout, updateProfile, deleteAccount, refreshAccessToken }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
};
