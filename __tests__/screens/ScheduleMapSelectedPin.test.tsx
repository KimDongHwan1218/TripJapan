// 일정 작은 지도(screens/schedules/components/ScheduleMap)와 선택 핀(components/SelectedPin) — 처음 카메라(일정·도시·내 위치·기본),
// 지도 준비 뒤 카메라 맞춤(0·1·여럿), 핀 번호, 경로선, 위치 권한 거절. 2026-12-24 오토파일럿(tests-screens-26). 공통 목은 __tests__/jest.setup.tsx
import React from "react";
import { act, render, screen, waitFor } from "@testing-library/react-native";
import { CITY_META, cityRegion, DEFAULT_CITY } from "@/constants/cities";

// 지도 목을 이 파일에서 덮음 — 받은 props와 ref 호출을 기록
const mockAnimate = jest.fn();
const mockFit = jest.fn();
const mockMapProps: { current: any } = { current: null };
const mockMarkers: any[] = [];
const mockLines: any[] = [];
jest.mock("react-native-maps", () => {
  const R = jest.requireActual("react");
  const { View } = jest.requireActual("react-native");
  const MapView = R.forwardRef((props: any, ref: any) => {
    mockMapProps.current = props;
    R.useImperativeHandle(ref, () => ({ fitToCoordinates: mockFit, animateToRegion: mockAnimate }));
    return <View testID="map">{props.children}</View>;
  });
  const Marker = (props: any) => {
    mockMarkers.push(props);
    return <View>{props.children}</View>;
  };
  const Polyline = (props: any) => {
    mockLines.push(props);
    return null;
  };
  return { __esModule: true, default: MapView, Marker, Polyline, PROVIDER_GOOGLE: "google" };
});

const mockRequestPerm = jest.fn();
const mockGetPos = jest.fn();
jest.mock("expo-location", () => ({
  requestForegroundPermissionsAsync: (...a: unknown[]) => mockRequestPerm(...a),
  getCurrentPositionAsync: (...a: unknown[]) => mockGetPos(...a),
  Accuracy: { Balanced: 3 },
}));

import ScheduleMap from "@/screens/schedules/components/ScheduleMap";
import SelectedPin from "@/components/SelectedPin";

const sch = (id: number, lat: number | null, lng: number | null, activity = `장소${id}`) =>
  ({ id, latitude: lat, longitude: lng, activity }) as any;

const mapReady = () => act(() => mockMapProps.current.onMapReady());

beforeEach(() => {
  jest.clearAllMocks();
  mockMarkers.length = 0;
  mockLines.length = 0;
  mockRequestPerm.mockResolvedValue({ status: "denied" });
});

describe("ScheduleMap 처음 카메라", () => {
  it("좌표 있는 첫 일정 중심(좌표 없는 메모 일정은 건너뜀)", async () => {
    render(<ScheduleMap schedules={[sch(1, null, null), sch(2, 35.0, 135.7)]} city="Kyoto" />);
    expect(mockMapProps.current.initialRegion).toEqual({ latitude: 35.0, longitude: 135.7, latitudeDelta: 0.05, longitudeDelta: 0.05 });
    await waitFor(() => expect(mockRequestPerm).toHaveBeenCalled());
  });

  it("일정이 없으면 여행 도시 중심(내 위치·도쿄가 아님)", async () => {
    render(<ScheduleMap schedules={[]} city="Kyoto" />);
    const m = CITY_META.Kyoto;
    expect(mockMapProps.current.initialRegion).toEqual({
      latitude: m.center.lat,
      longitude: m.center.lng,
      latitudeDelta: m.region.latDelta,
      longitudeDelta: m.region.lngDelta,
    });
    await waitFor(() => expect(mockRequestPerm).toHaveBeenCalled());
  });

  it("도시도 없고 위치 권한도 거절이면 기본 도시 지역", async () => {
    render(<ScheduleMap schedules={[]} />);
    await waitFor(() => expect(mockRequestPerm).toHaveBeenCalled());
    expect(mockGetPos).not.toHaveBeenCalled();
    expect(mockMapProps.current.initialRegion).toEqual(cityRegion(DEFAULT_CITY, 1.25));
  });

  it("도시가 없고 위치를 허용하면 내 위치 중심", async () => {
    mockRequestPerm.mockResolvedValue({ status: "granted" });
    mockGetPos.mockResolvedValue({ coords: { latitude: 34.7, longitude: 135.5 } });
    render(<ScheduleMap schedules={[]} />);
    await waitFor(() =>
      expect(mockMapProps.current.initialRegion).toEqual({ latitude: 34.7, longitude: 135.5, latitudeDelta: 0.05, longitudeDelta: 0.05 })
    );
  });

  it("알 수 없는 도시 문자열이면 기본 지역으로(터지지 않음)", async () => {
    render(<ScheduleMap schedules={[]} city="Nowhere" />);
    await waitFor(() => expect(mockRequestPerm).toHaveBeenCalled());
    expect(mockMapProps.current.initialRegion).toEqual(cityRegion(DEFAULT_CITY, 1.25));
  });
});

describe("ScheduleMap 지도 준비 뒤 카메라", () => {
  it("지도 준비 전엔 카메라를 움직이지 않음", async () => {
    render(<ScheduleMap schedules={[sch(1, 35, 135), sch(2, 35.1, 135.1)]} />);
    await waitFor(() => expect(mockRequestPerm).toHaveBeenCalled());
    expect(mockFit).not.toHaveBeenCalled();
    expect(mockAnimate).not.toHaveBeenCalled();
  });

  it("일정 여럿이면 전부 보이게 fitToCoordinates(기본 여백 40, fitPadding 있으면 그것)", async () => {
    const pad = { top: 10, right: 20, bottom: 300, left: 20 };
    render(<ScheduleMap schedules={[sch(1, 35, 135), sch(2, null, null), sch(3, 35.1, 135.1)]} fitPadding={pad} />);
    await waitFor(() => expect(mockRequestPerm).toHaveBeenCalled());
    mapReady();
    expect(mockFit).toHaveBeenCalledWith(
      [
        { latitude: 35, longitude: 135 },
        { latitude: 35.1, longitude: 135.1 },
      ],
      { edgePadding: pad, animated: true }
    );
  });

  it("일정 하나면 그 장소로 가까이(0.02)", async () => {
    render(<ScheduleMap schedules={[sch(1, 35, 135)]} />);
    await waitFor(() => expect(mockRequestPerm).toHaveBeenCalled());
    mapReady();
    expect(mockAnimate).toHaveBeenCalledWith({ latitude: 35, longitude: 135, latitudeDelta: 0.02, longitudeDelta: 0.02 }, 300);
    expect(mockFit).not.toHaveBeenCalled();
  });

  it("일정 없는 날로 넘기면 도시 중심으로 되돌아감", async () => {
    const { rerender } = render(<ScheduleMap schedules={[sch(1, 35, 135), sch(2, 35.1, 135.1)]} city="Osaka" />);
    await waitFor(() => expect(mockRequestPerm).toHaveBeenCalled());
    mapReady();
    rerender(<ScheduleMap schedules={[]} city="Osaka" />);
    expect(mockAnimate).toHaveBeenLastCalledWith(expect.objectContaining({ latitude: CITY_META.Osaka.center.lat }), 300);
  });
});

describe("ScheduleMap 핀·경로", () => {
  it("좌표 있는 일정만 1부터 번호 핀, numberOf가 있으면 그 번호", async () => {
    const list = [sch(1, 35, 135), sch(2, null, null), sch(3, 35.1, 135.1)];
    const { unmount } = render(<ScheduleMap schedules={list} />);
    await waitFor(() => expect(mockRequestPerm).toHaveBeenCalled());
    expect(screen.getByText("1")).toBeTruthy();
    expect(screen.getByText("2")).toBeTruthy();
    expect(screen.queryByText("3")).toBeNull();
    unmount();

    render(<ScheduleMap schedules={list} numberOf={(s) => s.id} />);
    await waitFor(() => expect(mockRequestPerm).toHaveBeenCalled());
    expect(screen.getByText("3")).toBeTruthy();
    expect(screen.queryByText("2")).toBeNull();
  });

  it("경로선은 점이 둘 이상일 때만", async () => {
    const { rerender } = render(<ScheduleMap schedules={[]} routePoints={[{ latitude: 1, longitude: 1 }]} />);
    await waitFor(() => expect(mockRequestPerm).toHaveBeenCalled());
    expect(mockLines).toHaveLength(0);
    rerender(<ScheduleMap schedules={[]} routePoints={[{ latitude: 1, longitude: 1 }, { latitude: 2, longitude: 2 }]} />);
    expect(mockLines.length).toBeGreaterThan(0);
  });
});

describe("SelectedPin", () => {
  it("가운데 기준(anchor 0.5)·이름은 말풍선(title)·좌표 그대로", () => {
    render(<SelectedPin latitude={35} longitude={135} name="기요미즈데라" />);
    const p = mockMarkers[mockMarkers.length - 1];
    expect(p.coordinate).toEqual({ latitude: 35, longitude: 135 });
    expect(p.anchor).toEqual({ x: 0.5, y: 0.5 });
    expect(p.title).toBe("기요미즈데라");
    expect(p.tracksViewChanges).toBe(true);
  });

  it("잠시 뒤 핀 그림 추적을 끄고, 지도가 준비되면(mapKey 바뀜) 다시 켬", () => {
    jest.useFakeTimers();
    try {
      const { rerender } = render(<SelectedPin latitude={35} longitude={135} />);
      act(() => jest.advanceTimersByTime(1000));
      expect(mockMarkers[mockMarkers.length - 1].tracksViewChanges).toBe(false);
      rerender(<SelectedPin latitude={35} longitude={135} mapKey={1} />);
      expect(mockMarkers[mockMarkers.length - 1].tracksViewChanges).toBe(true);
    } finally {
      jest.useRealTimers();
    }
  });
});
