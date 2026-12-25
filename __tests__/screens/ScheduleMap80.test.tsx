// 80차 — 일정 지도(screens/schedules/components/ScheduleMap). 카메라 맞추기(onMapReady 이후)·초기 위치 우선순위·핀 번호.
import React from "react";
import { act, render, screen } from "@testing-library/react-native";
import { CITY_META } from "@/constants/cities";

const mockAnimate = jest.fn();
const mockFit = jest.fn();
let mockMapProps: Record<string, any> = {};

jest.mock("react-native-maps", () => {
  const R = jest.requireActual("react");
  const { View } = jest.requireActual("react-native");
  const MapView = R.forwardRef((props: any, ref: any) => {
    mockMapProps = props;
    R.useImperativeHandle(ref, () => ({ animateToRegion: mockAnimate, fitToCoordinates: mockFit }));
    return <View testID="map">{props.children}</View>;
  });
  const Polyline = (p: any) => <View testID="route" accessibilityHint={String(p.coordinates.length)} />;
  return { __esModule: true, default: MapView, Marker: View, Polyline, PROVIDER_GOOGLE: "google" };
});
jest.mock("@/components/NumberMarker", () => {
  const { Text } = jest.requireActual("react-native");
  return { __esModule: true, default: (p: { n: number; title: string }) => <Text>{`pin:${p.n}:${p.title}`}</Text> };
});
const mockPerm = jest.fn();
const mockPos = jest.fn();
jest.mock("expo-location", () => ({
  requestForegroundPermissionsAsync: () => mockPerm(),
  getCurrentPositionAsync: () => mockPos(),
  Accuracy: { Balanced: 3 },
}));

import ScheduleMap from "@/screens/schedules/components/ScheduleMap";

const sch = (id: number, lat: number | null, lng: number | null, activity = `장소${id}`) =>
  ({ id, latitude: lat, longitude: lng, activity }) as any;

beforeEach(() => {
  jest.clearAllMocks();
  mockPerm.mockResolvedValue({ status: "denied" });
  mockMapProps = {};
});

const ready = async () => {
  await act(async () => {
    mockMapProps.onMapReady();
  });
};

describe("ScheduleMap", () => {
  it("좌표 있는 일정만 핀으로, 1부터 번호", async () => {
    render(<ScheduleMap schedules={[sch(1, 35, 135), sch(2, null, null, "메모"), sch(3, 35.1, 135.1)]} />);
    await act(async () => {});
    expect(screen.getByText("pin:1:장소1")).toBeTruthy();
    expect(screen.getByText("pin:2:장소3")).toBeTruthy();
    expect(screen.queryByText(/메모/)).toBeNull();
  });

  it("numberOf가 있으면 그 번호로(목록 번호와 맞춤)", async () => {
    const list = [sch(1, null, null), sch(2, 35, 135)];
    render(<ScheduleMap schedules={list} numberOf={(s) => list.indexOf(s) + 1} />);
    await act(async () => {});
    expect(screen.getByText("pin:2:장소2")).toBeTruthy();
  });

  it("경로 점이 2개 이상일 때만 선을 그림", async () => {
    const { rerender } = render(<ScheduleMap schedules={[]} routePoints={[{ latitude: 1, longitude: 1 }]} />);
    await act(async () => {});
    expect(screen.queryByTestId("route")).toBeNull();
    rerender(<ScheduleMap schedules={[]} routePoints={[{ latitude: 1, longitude: 1 }, { latitude: 2, longitude: 2 }]} />);
    expect(screen.getByTestId("route").props.accessibilityHint).toBe("2");
  });

  it("지도 준비 전에는 카메라를 움직이지 않음", async () => {
    render(<ScheduleMap schedules={[sch(1, 35, 135), sch(2, 36, 136)]} />);
    await act(async () => {});
    expect(mockFit).not.toHaveBeenCalled();
    expect(mockAnimate).not.toHaveBeenCalled();
  });

  it("준비 후 일정이 여러 개면 모두 보이게 mockFit(기본 여백 40)", async () => {
    render(<ScheduleMap schedules={[sch(1, 35, 135), sch(2, 36, 136)]} />);
    await ready();
    expect(mockFit).toHaveBeenCalledWith(
      [{ latitude: 35, longitude: 135 }, { latitude: 36, longitude: 136 }],
      { edgePadding: { top: 40, right: 40, bottom: 40, left: 40 }, animated: true },
    );
  });

  it("fitPadding을 주면 그 여백으로", async () => {
    const pad = { top: 10, right: 20, bottom: 300, left: 20 };
    render(<ScheduleMap schedules={[sch(1, 35, 135), sch(2, 36, 136)]} fitPadding={pad} />);
    await ready();
    expect(mockFit.mock.calls[0][1].edgePadding).toBe(pad);
  });

  it("일정이 하나면 그 장소로 가까이 mockAnimate", async () => {
    render(<ScheduleMap schedules={[sch(1, 34.7, 135.5)]} />);
    await ready();
    expect(mockAnimate).toHaveBeenCalledWith({ latitude: 34.7, longitude: 135.5, latitudeDelta: 0.02, longitudeDelta: 0.02 }, 300);
    expect(mockFit).not.toHaveBeenCalled();
  });

  it("일정이 없는 날은 여행 도시 중심으로", async () => {
    const meta = CITY_META.Kyoto;
    render(<ScheduleMap schedules={[]} city="Kyoto" />);
    await ready();
    expect(mockAnimate).toHaveBeenCalledWith(
      { latitude: meta.center.lat, longitude: meta.center.lng, latitudeDelta: meta.region.latDelta, longitudeDelta: meta.region.lngDelta },
      300,
    );
  });

  it("일정도 도시도 없으면 카메라를 건드리지 않음", async () => {
    render(<ScheduleMap schedules={[]} />);
    await ready();
    expect(mockAnimate).not.toHaveBeenCalled();
  });

  it("초기 위치: 첫 일정 > 도시 중심", async () => {
    render(<ScheduleMap schedules={[sch(1, 33.5, 130.4)]} city="Kyoto" />);
    await act(async () => {});
    expect(mockMapProps.initialRegion).toEqual({ latitude: 33.5, longitude: 130.4, latitudeDelta: 0.05, longitudeDelta: 0.05 });
  });

  it("초기 위치: 일정·도시가 없고 위치 권한이 있으면 내 위치", async () => {
    mockPerm.mockResolvedValue({ status: "granted" });
    mockPos.mockResolvedValue({ coords: { latitude: 37.5, longitude: 127 } });
    render(<ScheduleMap schedules={[]} />);
    await act(async () => {});
    expect(mockMapProps.initialRegion).toEqual({ latitude: 37.5, longitude: 127, latitudeDelta: 0.05, longitudeDelta: 0.05 });
  });

  it("모르는 도시 이름이면 도시 중심 없이 기본 도시 영역", async () => {
    render(<ScheduleMap schedules={[]} city="atlantis" />);
    await ready();
    expect(mockAnimate).not.toHaveBeenCalled();
    expect(mockMapProps.initialRegion.latitude).toEqual(expect.any(Number));
  });

  it("높이 기본 220, 지정하면 그 값", async () => {
    const { rerender } = render(<ScheduleMap schedules={[]} />);
    await act(async () => {});
    expect(mockMapProps.style).toEqual({ height: 220 });
    rerender(<ScheduleMap schedules={[]} height={400} />);
    expect(mockMapProps.style).toEqual({ height: 400 });
  });

  it("내 위치 버튼은 끔, 파란 점은 켬", async () => {
    render(<ScheduleMap schedules={[]} />);
    await act(async () => {});
    expect(mockMapProps.showsMyLocationButton).toBe(false);
    expect(mockMapProps.showsUserLocation).toBe(true);
  });
});
