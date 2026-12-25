import React, { createContext, useContext, useEffect, useCallback, useMemo, useRef, useState } from "react";
import { AppState } from "react-native";
import axios from "axios";
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { TripCity } from "@/constants/cities";
import { ENV } from "@/config/env";
import { useAuth } from "@/contexts/AuthContext";
import { restoreSortOrder } from "@/domain/schedule";
import { pickClosestUpcomingTrip } from "@/domain/tripPhase";
import { clearPlaceListCaches } from "@/hooks/placeCacheBus";

export type Trip = {
  id: number;
  city: TripCity;
  start_date: string;
  end_date: string;
};

export type TripDay = {
  id: number;
  trip_id: number;
  date: string;
};

export type Schedule = {
  id: number;
  trip_day_id: number;
  activity: string;
  notes: string | null;
  time: string;

  place_name: string;
  latitude: number | null;
  longitude: number | null;
  place_id: string | null;
  // 그날 안의 순서(0부터). 2026-11-26 추가 — 예전 일정은 null일 수 있음(정렬은 domain/schedule sortSchedules)
  sort_order?: number | null;
};

export type LoadState<T> = {
  status: "idle" | "loading" | "success" | "error";
  data: T | null;
  error?: string;
};

type TripContextType = {
  trips: Trip[];
  tripsState: LoadState<Trip[]>;

  activeTrip: Trip | null;
  activeTripState: LoadState<Trip | null>;

  tripDays: TripDay[];
  schedules: Schedule[];

  createTrip: (payload: { city: TripCity; start_date: string; end_date: string }) => Promise<Trip>;
  // 지난 여행 일정을 그대로 새 여행으로(서버 POST /trips/:id/copy) — 같은 도시·일수, 시작일만 새로
  copyTrip: (tripId: number, start_date: string) => Promise<Trip>;
  deleteTrip: (tripId: number) => Promise<void>;
  addSchedule: (tripdayid: number, payload: any) => Promise<void>;
  updateSchedule: (scheduleid: number, payload: any) => Promise<void>;
  deleteSchedule: (scheduleid: number) => Promise<void>;
  reorderSchedules: (tripDayId: number, ids: number[]) => Promise<void>;

  loadTrips: (opts?: { silent?: boolean }) => Promise<void>;
  loadTripFull: (tripId: number, opts?: { silent?: boolean }) => Promise<void>;
  resyncIfFailed: () => void;
  setActiveTripById: (tripId: number) => Promise<void>;
};

const TripContext = createContext<TripContextType | null>(null);

const TRIP_CACHE_PREFIX = "@trip_cache_v1:";
type TripCache = {
  trips: Trip[];
  active: { trip: Trip; trip_days: TripDay[]; schedules: Schedule[] } | null;
};
const API_BASE = ENV.API_BASE_URL;

export function TripProvider({ children }: { children: React.ReactNode }) {
  const { accessToken, refreshAccessToken, user } = useAuth();
  // 불러오기 함수는 토큰을 ref로 읽음 — 예전엔 accessToken이 의존성이라, 앱 시작 직후 백그라운드
  // 토큰 갱신(AuthContext)이 끝나 토큰이 바뀌면 여행 목록·상세를 처음부터 한 번 더 받았음(2026-10-29)
  const tokenRef = useRef(accessToken);
  tokenRef.current = accessToken;
  // 아래 동작 함수들은 useCallback(…, [])로 고정함 — 예전엔 value와 함수 12개가 렌더마다 새것이라, activeTrip만 읽는 화면까지
  // 일정 한 칸 추가·순서 끌기·로딩 상태 변경 때마다 전부 다시 그려졌음(2026-12-24 코드 리뷰 6). 그래서 함수 안에서 쓰는
  // 값은 전부 ref로 읽어야 함(토큰은 tokenRef, 갱신 함수는 refreshRef, 목록은 tripsRef·schedulesRef·activeTripRef)
  const refreshRef = useRef(refreshAccessToken);
  refreshRef.current = refreshAccessToken;
  const headers = () => (tokenRef.current ? { Authorization: `Bearer ${tokenRef.current}` } : undefined);
  // 쓰기 요청(일정 추가·수정·순서·삭제, 여행 삭제)이 401이면 토큰을 한 번 갱신해 다시 보냄 — 여행 만들기만 이렇게 하고
  // 나머지는 그냥 실패해서, 며칠 안 켠 앱을 열자마자(백그라운드 갱신이 잠든 서버 때문에 늦을 때) 일정을 고치면
  // '실패'만 뜨고 다시 해도 같았음(코드 리뷰 일정·타비톡 8, 2026-12-03 오토파일럿 23회차)
  const withAuth = async <T,>(send: (h: { Authorization: string } | undefined) => Promise<T>): Promise<T> => {
    const used = tokenRef.current;
    try {
      return await send(headers());
    } catch (e: any) {
      if (e?.response?.status !== 401) throw e;
      // 앱 시작 때 백그라운드 갱신이 먼저 끝나 refreshToken이 바뀌면 이 갱신은 null을 돌려줌(옛 세션 응답 무시 규칙) →
      // 그땐 이미 저장된 새 accessToken으로 다시 보냄. 안 그러면 로그인이 멀쩡한데 '만료'가 떴음(23회차 리뷰)
      const newToken = (await refreshRef.current()) ?? (await AsyncStorage.getItem("accessToken").catch(() => null));
      if (!newToken || newToken === used) throw new Error("로그인이 만료됐어요. 다시 로그인해주세요.");
      return send({ Authorization: `Bearer ${newToken}` });
    }
  };
  const userId = user?.id != null ? String(user.id) : null;
  const userIdRef = useRef(userId);
  userIdRef.current = userId;
  // 일정 장소가 바뀌면 둘러보기 지도·목록 캐시를 비움 — 서버가 '이미 담은 곳'을 내린 새 순서가 바로 보이게(hooks/placeCacheBus.ts)
  const placesChanged = () => clearPlaceListCaches(userIdRef.current);
  // 마지막으로 본 여행·일정을 기기에 저장해 두고 앱을 켜자마자 보여줌(그 뒤 서버에서 새로 받아 덮어씀).
  // 무료 서버 슬립·순차 요청 때문에 "앱 껐다 켜면 일정이 한참 안 뜸"(사용자) — 사용자별 key
  const cacheKey = userId ? `${TRIP_CACHE_PREFIX}${userId}` : null;

  const [trips, setTrips] = useState<Trip[]>([]);
  const [tripsState, setTripsState] = 
  useState<LoadState<Trip[]>>({
    status: "idle",
    data: null,
  });

  const [activeTrip, setActiveTrip] = useState<Trip | null>(null);
  const [activeTripState, setActiveTripState] =
    useState<LoadState<Trip | null>>({ 
      status: "idle" 
    , data: null 
  });

  const [tripDays, setTripDays] = useState<TripDay[]>([]);
  const [schedules, setSchedules] = useState<Schedule[]>([]);

  const activeTripRef = useRef<Trip | null>(null);
  activeTripRef.current = activeTrip;
  // 삭제·되돌리기에서 "지금 값"을 읽으려고. setState updater 안에서 바깥 변수에 담으면 updater가 다음 렌더에
  // 늦게 실행될 때(같은 이벤트에서 setState를 여러 번 부르면 그럴 수 있음) 빈 값을 읽었음(2026-12-02 코드 리뷰)
  const tripsRef = useRef<Trip[]>([]);
  tripsRef.current = trips;
  const schedulesRef = useRef<Schedule[]>([]);
  schedulesRef.current = schedules;

  // silent: 저장해 둔 데이터를 이미 보여주고 있을 때 — 로딩 상태로 바꾸지 않고, 실패해도 기존 화면 유지
  // 요청 번호: 앱 시작 때 저장된 여행 A(silent)와 새로 고른 여행 B를 동시에 받는데, 늦게 온 A가 B를 덮어
  // 끝난 여행이 다시 보이는 경주가 있었음(2026-12-02 코드 리뷰) → 마지막 요청의 응답만 반영
  const loadSeq = useRef(0);
  // 로그인 세션 번호 — 로그아웃 때 올림. 잠든 서버(30~60초) 때문에 늦게 온 이전 계정의 목록·상세 응답이 로그아웃으로 비운 뒤
  // (또는 다른 계정으로 로그인한 뒤) 들어와 다음 사람 화면에 이전 사람 여행이 보이고, 그 계정 저장본에까지 쓰였음
  // (2026-12-18 공통 버그 찾기) → 응답이 왔을 때 세션이 바뀌었으면 버림
  const sessionRef = useRef(0);
  // 앱 시작 때 저장된 토큰이 만료됐으면(7일) 첫 목록·상세 요청이 401 — silent라 저장본이 그대로 남고,
  // 백그라운드 갱신으로 새 토큰이 와도 다시 안 불러서 다른 기기에서 바꾼 일정이 안 보였음(2026-12-03 훅 규칙 점검)
  // → 401이었다고 표시해 두고, 토큰이 바뀌면 한 번 다시 받음(아래 effect)
  const authFailed = useRef(false);
  // 401인데 그사이 토큰이 이미 바뀌었으면(갱신 응답이 401보다 먼저 옴) 아래 effect는 이미 지나가서 다시 안 받았음
  // → 옛 일정이 남거나 '로딩 실패'가 안 풀림(20회차 버그 찾기). 그 경우엔 새 토큰으로 바로 다시 요청
  const markAuth = (e: any, used: string | null, retry: () => void) => {
    if (e?.response?.status !== 401) return false;
    if (tokenRef.current && tokenRef.current !== used) {
      retry();
      return true;
    }
    authFailed.current = true;
    return false;
  };
  // 저장본을 보여 준 채 조용히 받기(silent)가 네트워크 문제로 실패했는지 — 아래 resyncIfFailed 참고
  const syncFailed = useRef(false);
  // 응답이 없거나(오프라인) 5xx(잠든 서버)일 때만 다시 받을 실패로 셈 — 404(다른 기기에서 지운 여행) 등은 다시 받아도 같아서
  // 앱 복귀·일정 탭마다 헛요청이 났음(27차 검토)
  const isRetryable = (e: unknown) => {
    const st = (e as any)?.response?.status;
    return st == null || st >= 500;
  };
  // 여행 목록을 기기에서 바꾼 횟수(만들기·복사·지우기). 목록 요청을 보낸 뒤 바뀌었으면 그 응답은 옛 목록 — 아래 loadTrips 참고
  const tripsEditSeq = useRef(0);
  // 지금 받는 중인 상세의 여행 id — 아래 deleteTrip 참고
  const loadingTripId = useRef<number | null>(null);
  // 일정 쓰기(추가·수정·삭제·순서) 시작 횟수와 진행 중 개수. 앱 시작·복귀 때 조용히 받는 상세(잠든 서버면 30~60초)가 보낸 뒤에
  // 일정을 고치면, 고치기 전 일정을 들고 늦게 와 방금 추가한 장소가 화면에서 사라지고(서버엔 있어 다시 추가하면 중복)
  // 끌어 옮긴 순서가 원래대로 튀었음(28차 버그 찾기) → 그런 응답은 보던 여행의 일정만 버리고 다음 복귀·탭 진입 때 다시 받음
  const schedWriteSeq = useRef(0);
  const schedWritesPending = useRef(0);
  const trackWrite = async <T,>(run: () => Promise<T>): Promise<T> => {
    schedWriteSeq.current++;
    schedWritesPending.current++;
    try {
      return await run();
    } finally {
      schedWritesPending.current--;
    }
  };
  const loadTripFull = useCallback(async (tripId: number, opts?: { silent?: boolean }) => {
    const my = ++loadSeq.current;
    loadingTripId.current = tripId;
    if (!opts?.silent) setActiveTripState({ status: "loading", data: null });
    const used = tokenRef.current;
    const writes = schedWriteSeq.current;
    const pendingAtSend = schedWritesPending.current;
    try {
      const res = await axios.get(`${API_BASE}/trips/${tripId}/full`, { headers: headers() });
      if (my !== loadSeq.current) return;
      const { trip, trip_days, schedules } = res.data;
      // 위 schedWriteSeq 참고 — 보내기 전·후에 이 여행 일정을 고쳤으면 기기 쪽 일정이 더 새것
      const stale =
        activeTripRef.current?.id === tripId && (writes !== schedWriteSeq.current || pendingAtSend > 0);

      setActiveTrip(trip);
      setTripDays(trip_days);
      if (stale) syncFailed.current = true;
      else setSchedules(schedules);

      setActiveTripState({ status: "success", data: trip });
    } catch (e) {
      if (my === loadSeq.current && markAuth(e, used, () => loadTripFull(tripId, opts))) return;
      if (opts?.silent && my === loadSeq.current && isRetryable(e)) syncFailed.current = true;
      if (opts?.silent || my !== loadSeq.current) return;
      setActiveTripState({
        status: "error",
        data: null,
        error: "여행 상세 로딩 실패",
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 여행 목록을 받고, 지금 보여줄 여행(진행 중이거나 가장 가까운 예정 여행)이 바뀌었으면 그 상세를 받음.
  // (예전엔 목록이 끝난 뒤 별도 effect가 상세를 요청해 순서대로 기다렸음)
  const loadTrips = useCallback(
    async (opts?: { silent?: boolean }) => {
      if (!tokenRef.current) {
        setTrips([]);
        setTripsState({ status: "idle", data: null });
        return;
      }
      if (!opts?.silent) setTripsState({ status: "loading", data: null });
      const used = tokenRef.current;
      const session = sessionRef.current;
      const edit = tripsEditSeq.current;
      try {
        const res = await axios.get(`${API_BASE}/trips`, { headers: headers() });
        if (session !== sessionRef.current) return;
        // 앱 시작 때 조용히 받는 목록(잠든 서버라 30~60초)이 오기 전에 여행을 만들면, 만들기 전 목록이 늦게 와 방금 만든 여행을
        // 목록에서 지우고 '가장 가까운 여행'을 옛 목록으로 다시 골라 일정 화면이 새 여행에서 다른 여행으로 바뀌었음(지운 여행도
        // 같은 식으로 되살아남, 20차 버그 찾기) → 그사이 기기에서 목록을 바꿨으면 이 응답은 버리고 지금 목록을 그대로 둠
        if (edit !== tripsEditSeq.current) {
          if (!opts?.silent) setTripsState({ status: "success", data: tripsRef.current });
          return;
        }
        const list: Trip[] = res.data;
        setTrips(list);
        setTripsState({ status: "success", data: list });

        // 진행중이거나 예정인 여행이 하나도 없으면(전부 종료됨) activeTrip을 null로 두어
        // "진행중인 여행 없음" 화면이 뜨도록 함 — 이미 끝난 여행을 억지로 active로 잡지 않음
        const next = pickClosestUpcomingTrip(list);
        if (next?.id !== activeTripRef.current?.id) {
          if (next) {
            await loadTripFull(next.id, { silent: opts?.silent });
          } else {
            // 앱 시작 때 저장본의 여행(어제 끝난 여행 등) 상세를 목록과 동시에 받는데, 여기서 비운 뒤 그 상세 응답이 늦게 오면
            // 요청 번호가 그대로라 끝난 여행이 다시 '보던 여행'으로 살아났음(홈·일정에 지난 여행, 저장본에도 다시 기록 —
            // 다음 실행 때 또 반복). 다음 여행이 있을 땐 loadTripFull이 번호를 올려 괜찮았고, 비울 때만 빠져 있었음 → 여기서도 올림
            loadSeq.current++;
            activeTripRef.current = null;
            setActiveTrip(null);
            setTripDays([]);
            setSchedules([]);
            setActiveTripState({ status: "idle", data: null });
          }
        }
      } catch (e) {
        if (session !== sessionRef.current) return;
        if (markAuth(e, used, () => loadTrips(opts))) return;
        if (opts?.silent) {
          if (isRetryable(e)) syncFailed.current = true;
          return;
        }
        setTripsState({
          status: "error",
          data: null,
          error: "여행 목록 로딩 실패",
        });
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [loadTripFull]
  );

  const setActiveTripById = useCallback(
    async (tripId: number) => {
      await loadTripFull(tripId);
    },
    [loadTripFull]
  );

  // 여행 만들기·복사 공용 — accessToken이 만료됐을 수 있음(장시간 미사용 등) — 401이면 한 번 갱신해서 재시도.
  // 갱신도 실패하면 "생성이 안 된다"고 조용히 묻히지 않도록 명확한 메시지로 던짐
  const postTripWithRefresh = (path: string, payload: object) => {
    if (!tokenRef.current) throw new Error("로그인이 필요해요.");
    // 401이면 갱신해 한 번 더(withAuth — 시작 때 갱신과 겹쳐도 새 토큰으로). 갱신도 안 되면 명확한 메시지로 던짐
    return withAuth((h) => axios.post(`${API_BASE}${path}`, payload, { headers: h }));
  };

  const createTrip = useCallback(async (payload: { city: TripCity; start_date: string; end_date: string }): Promise<Trip> => {
    const res = await postTripWithRefresh("/trips", payload);
    // 서버가 { trip, trip_days } 반환
    const newTrip: Trip = res.data.trip;
    const newTripDays: TripDay[] = res.data.trip_days ?? [];
    tripsEditSeq.current++;
    setTrips((prev) => [...prev, newTrip]);
    // 생성 즉시 active로 설정 (loadTripFull 없이)
    // 요청 번호도 올림 — 앱 시작·목록 새로 고침 때 보낸 상세 요청(잠든 서버라 늦음)이 만들기 뒤에 도착하면 방금 만든 여행을
    // 옛 여행으로 덮어, 새 여행 일정 화면에 다른 여행의 날짜·일정이 떴음. 그 요청이 남긴 '로딩 중/실패' 표시도 여기서 정리
    loadSeq.current++;
    setActiveTrip(newTrip);
    activeTripRef.current = newTrip;
    setTripDays(newTripDays);
    setSchedules([]);
    setActiveTripState({ status: "success", data: newTrip });
    // 서버는 다가오는 여행(도시·날짜)·일정 좌표로 순서를 바꾸므로 여행·일정 쓰기마다 비움(서버도 모든 쓰기 뒤 맥락 캐시를 비움)
    placesChanged();
    return newTrip;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const copyTrip = useCallback(async (tripId: number, start_date: string): Promise<Trip> => {
    const res = await postTripWithRefresh(`/trips/${tripId}/copy`, { start_date });
    const newTrip: Trip = res.data.trip;
    tripsEditSeq.current++;
    setTrips((prev) => [...prev, newTrip]);
    placesChanged(); // 복사된 일정 장소가 새로 생김 — 상세 받기가 실패해도 서버엔 이미 있으니 먼저 비움
    // 복사된 일정까지 받아야 해서 full로 다시 읽음
    await loadTripFull(newTrip.id);
    return newTrip;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadTripFull]);

  const addSchedule = useCallback((tripdayid: number, payload: any) => trackWrite(async () => {//trip은 activeTrip
    try {
      const res = await withAuth((h) => axios.post(`${API_BASE}/schedules`, {
        trip_day_id: tripdayid,
        ...payload
      }, { headers: h }))
      setSchedules((prev) => [...prev, res.data]);
      placesChanged();
    }
    catch (e: any) {
      console.error("스케줄 추가 실패", e?.response?.data ?? e?.message);
      throw e;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), []);

  const updateSchedule = useCallback((scheduleid: number, payload: any) => trackWrite(async () => {
    try {
      const res = await withAuth((h) => axios.patch(`${API_BASE}/schedules/${scheduleid}`, payload, { headers: h }));
      // 서버는 { message, schedule }을 돌려줌 — res.data를 그대로 넣으면 일정 한 칸이 깨짐
      // 순서(sort_order)는 기기 값을 유지 — 이 PATCH는 순서를 바꾸지 않는데(서버가 지움), 끌어서 옮긴 직후 시간·이름을 바꾸면
      // 순서 저장(/reorder, 요청이 더 많아 늦게 끝남)보다 먼저 끝난 응답이 옛 순서를 들고 와 그 일정이 원래 자리로 튀었음(16차 버그 찾기)
      setSchedules((prev) => prev.map((sch) => sch.id === scheduleid ? { ...res.data.schedule, sort_order: sch.sort_order } : sch));
      placesChanged(); // 장소·좌표를 바꿨을 수 있음
    }
    catch (e) {
      console.error("스케줄 수정 실패", e);
      throw e;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), []);

  // 드래그한 순서 저장. 화면은 바로 바꾸고 서버에 저장, 실패하면 되돌림.
  // 예전엔 편집 화면 상태에만 있어서 일정 화면으로 돌아가면 시간순으로 초기화됨(2026-11-26 박현욱 제보)
  // 같은 날을 연달아 옮기면 마지막 저장만 실패 시 되돌림 — 앞 요청이 늦게 실패해 뒤에 옮긴 순서까지 되돌리지 않게
  const reorderSeq = useRef(new Map<number, number>());
  // 같은 날 순서 저장은 앞 요청이 끝난 뒤에 보냄. 연달아 두 번 끌면 두 요청이 동시에 서버로 가는데, 서버는 일정마다 sort_order를
  // 따로 update(Promise.all)라 두 요청의 update가 섞이거나 앞 요청이 나중에 처리돼, 화면은 마지막 순서인데 서버엔 앞 순서·뒤섞인
  // 순서가 남았음 — 다시 들어오면 순서가 바뀌어 있음(28차 버그 찾기)
  const reorderChain = useRef(new Map<number, Promise<unknown>>());
  const reorderSchedules = useCallback((tripDayId: number, ids: number[]) => {
    const before = schedulesRef.current;
    const my = (reorderSeq.current.get(tripDayId) ?? 0) + 1;
    reorderSeq.current.set(tripDayId, my);
    setSchedules((prev) => {
      const rank = new Map(ids.map((id, i) => [id, i]));
      return prev.map((s) => (rank.has(s.id) ? { ...s, sort_order: rank.get(s.id)! } : s));
    });
    const prevSave = reorderChain.current.get(tripDayId) ?? Promise.resolve();
    const save = trackWrite(async () => {
      await prevSave.catch(() => {});
      try {
        await withAuth((h) => axios.patch(`${API_BASE}/schedules/reorder`, { trip_day_id: tripDayId, ids }, { headers: h }));
      } catch (e: any) {
        console.error("순서 저장 실패", e?.response?.data ?? e?.message);
        // 목록 통째(before)가 아니라 옮긴 일정의 순서만 되돌림 — 그사이 추가·수정한 일정이 사라지지 않게(domain/schedule)
        if (reorderSeq.current.get(tripDayId) === my) setSchedules((prev) => restoreSortOrder(prev, before, ids));
        throw e;
      }
    });
    reorderChain.current.set(tripDayId, save);
    return save;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const deleteTrip = useCallback(async (tripId: number) => {
    await withAuth((h) => axios.delete(`${API_BASE}/trips/${tripId}`, { headers: h }));
    placesChanged(); // 여행을 지우면 그 일정 장소도 같이 빠짐

    // 지운 여행이 보던 여행인지는 setState 전에 판단 — updater 안에서 정하면 늦게 실행돼 늘 false였고,
    // 보던 여행을 지워도 다음 여행을 안 불렀음. 다른 여행(지난 여행)을 지울 때 보던 일정까지 비우던 것도 고침
    const wasActive = activeTripRef.current?.id === tripId;
    const remaining = tripsRef.current.filter((t) => t.id !== tripId);

    tripsEditSeq.current++;
    setTrips((prev) => prev.filter((t) => t.id !== tripId));
    setTripDays((prev) => prev.filter((d) => d.trip_id !== tripId));
    if (!wasActive) {
      // 여행 기록에서 예정 여행 B를 눌러 상세를 받는 중(잠든 서버면 30초+)에 돌아와 B를 지우면, 늦게 온 B 상세가 그대로
      // 반영돼 지운 여행이 일정 화면의 '보던 여행'으로 살아났음(추가·수정은 전부 404) → 그 요청을 버리고 로딩 표시도 되돌림
      if (loadingTripId.current === tripId) {
        loadSeq.current++;
        loadingTripId.current = null;
        const cur = activeTripRef.current;
        setActiveTripState(cur ? { status: "success", data: cur } : { status: "idle", data: null });
      }
      return;
    }

    // 지운 여행의 상세 요청(앱 시작 때 조용한 새로 고침 등)이 늦게 와도 되살리지 않게 버림
    loadSeq.current++;
    activeTripRef.current = null;
    setActiveTrip(null);
    setActiveTripState({ status: "idle", data: null });
    setSchedules([]);
    // 남은 여행 중 진행중/예정인 여행이 없으면 activeTrip은 null로 유지 (이미 끝난 여행을 다시 active로 잡지 않음)
    const next = pickClosestUpcomingTrip(remaining);
    if (next) {
      await loadTripFull(next.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadTripFull]);

  const deleteSchedule = useCallback((scheduleid: number) => trackWrite(async () => {
    try {
      await withAuth((h) => axios.delete(`${API_BASE}/schedules/${scheduleid}`, { headers: h }));
      setSchedules((prev) => prev.filter((sch) => sch.id !== scheduleid));
      placesChanged();
    }
    catch (e: any) {
      // 404 = 서버엔 이미 없음(앞 요청은 성공했는데 응답만 늦었거나 끊김) — 실패로 알리면 지워진 일정이 목록에 남아
      // 다시 지울 수도 없었음 → 화면에서도 지우고 성공으로 봄
      if (e?.response?.status === 404) {
        setSchedules((prev) => prev.filter((sch) => sch.id !== scheduleid));
        placesChanged();
        return;
      }
      console.error("스케줄 삭제 실패", e);
      throw e; // 화면이 실패를 알 수 있게(삭제 실패 알림이 한 번도 안 떴음)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), []);

  // 앱 시작(또는 로그인한 사용자 변경) 시: 저장해 둔 여행을 먼저 보여주고, 목록과 (저장된) 상세를 동시에 새로 받음
  useEffect(() => {
    if (!userId || !tokenRef.current) return;
    let cancelled = false;
    (async () => {
      let cachedActiveId: number | null = null;
      let hasCache = false;
      try {
        const raw = cacheKey ? await AsyncStorage.getItem(cacheKey) : null;
        if (raw && !cancelled) {
          const cached = JSON.parse(raw) as TripCache;
          hasCache = true;
          setTrips(cached.trips ?? []);
          setTripsState({ status: "success", data: cached.trips ?? [] });
          if (cached.active?.trip) {
            setActiveTrip(cached.active.trip);
            setTripDays(cached.active.trip_days ?? []);
            setSchedules(cached.active.schedules ?? []);
            setActiveTripState({ status: "success", data: cached.active.trip });
            activeTripRef.current = cached.active.trip;
            cachedActiveId = cached.active.trip.id;
          }
        }
      } catch {
        // 저장 데이터가 깨졌으면 무시하고 서버에서 받음
      }
      if (cancelled) return;
      await Promise.all([
        loadTrips({ silent: hasCache }),
        cachedActiveId != null ? loadTripFull(cachedActiveId, { silent: true }) : null,
      ]);
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  // 위 authFailed 참고 — 만료 토큰으로 실패한 뒤 새 토큰이 오면 목록과 보고 있던 여행을 조용히 다시 받음
  useEffect(() => {
    if (!accessToken || !authFailed.current) return;
    authFailed.current = false;
    const activeId = activeTripRef.current?.id;
    loadTrips({ silent: true });
    if (activeId != null) loadTripFull(activeId, { silent: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accessToken]);

  // 오프라인(지하철·비행기 모드)으로 앱을 켜면 저장본을 보여 준 채 조용히 받기가 실패하는데, 예전엔 그 뒤 다시 받는 곳이 없어
  // (401만 토큰 바뀔 때 다시 받음) 네트워크가 돌아와도 앱을 껐다 켜기 전까지 다른 기기에서 고친 일정·새 여행이 안 보였음
  // (화면엔 실패 표시도 없음, 2026-12-21 버그 찾기 25차) → 앱으로 돌아올 때(AppState active)·일정 탭에 들어올 때 한 번 더 조용히 받음.
  // 실패한 적이 없으면 아무것도 안 함(탭 오갈 때마다 요청 X)
  const resyncBusy = useRef(false);
  const resyncIfFailed = useCallback(() => {
    if (!syncFailed.current || resyncBusy.current || !tokenRef.current) return;
    syncFailed.current = false;
    resyncBusy.current = true;
    const activeId = activeTripRef.current?.id;
    Promise.all([loadTrips({ silent: true }), activeId != null ? loadTripFull(activeId, { silent: true }) : null]).finally(() => {
      resyncBusy.current = false;
    });
  }, [loadTrips, loadTripFull]);
  useEffect(() => {
    const sub = AppState.addEventListener("change", (st) => st === "active" && resyncIfFailed());
    return () => sub.remove();
  }, [resyncIfFailed]);

  // 바뀔 때마다 기기에 저장(짧게 모아서) — 다음 실행 때 바로 보여줄 데이터
  useEffect(() => {
    if (!cacheKey || tripsState.status !== "success") return;
    const t = setTimeout(() => {
      const data: TripCache = {
        trips,
        active: activeTrip ? { trip: activeTrip, trip_days: tripDays, schedules } : null,
      };
      AsyncStorage.setItem(cacheKey, JSON.stringify(data)).catch(() => {});
    }, 400);
    return () => clearTimeout(t);
  }, [cacheKey, tripsState.status, trips, activeTrip, tripDays, schedules]);

  // 로그아웃/계정 전환 시 이전 사용자의 일정이 화면에 남아있지 않도록 초기화(기기에 저장한 일정도 삭제)
  useEffect(() => {
    if (!accessToken) {
      sessionRef.current++;
      loadSeq.current++; // 진행 중인 상세 요청(loadTripFull)도 버림
      syncFailed.current = false; // 이전 계정의 실패로 다음 사람 화면을 다시 받지 않게
      setTrips([]);
      setTripsState({ status: "idle", data: null });
      setActiveTrip(null);
      setTripDays([]);
      setSchedules([]);
      setActiveTripState({ status: "idle", data: null });
      AsyncStorage.getAllKeys()
        .then((keys) => AsyncStorage.multiRemove(keys.filter((k) => k.startsWith(TRIP_CACHE_PREFIX))))
        .catch(() => {});
    }
  }, [accessToken]);

  const value = useMemo(
    () => ({
      trips,
      tripsState,
      activeTrip,
      activeTripState,
      tripDays,
      schedules,
      createTrip,
      copyTrip,
      deleteTrip,
      addSchedule,
      updateSchedule,
      deleteSchedule,
      reorderSchedules,
      loadTrips,
      loadTripFull,
      resyncIfFailed,
      setActiveTripById,
    }),
    [
      trips,
      tripsState,
      activeTrip,
      activeTripState,
      tripDays,
      schedules,
      createTrip,
      copyTrip,
      deleteTrip,
      addSchedule,
      updateSchedule,
      deleteSchedule,
      reorderSchedules,
      loadTrips,
      loadTripFull,
      resyncIfFailed,
      setActiveTripById,
    ]
  );

  return (
    <TripContext.Provider value={value}>
      {children}
    </TripContext.Provider>
  );
}

export function useTrip() {
  const ctx = useContext(TripContext);
  if (!ctx) throw new Error("useTrip must be used within TripProvider");
  return ctx;
}
