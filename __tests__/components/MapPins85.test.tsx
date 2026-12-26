// 지도 핀·일정 지도 — NumberMarker(번호 핀·SettledMarker·CountPin·pinSize), SelectedPin(선택한 장소 핀), ScheduleMap(일정 지도).
// 핀은 tracksViewChanges를 처음 500ms만 켰다 끄는지(꺼지지 않으면 안드로이드가 초당 27프레임 다시 그림, 2026-11-05),
// 바뀔 때(번호·좌표·mapKey) 다시 켜는지. 일정 지도는 좌표 없는 일정을 걸러 번호를 매기는지, 처음 위치를 일정 → 여행 도시 →
// 내 위치 → 도쿄 순으로 잡는지(교토 여행인데 도쿄가 보이던 버그 2026-10-08), 지도 준비 뒤에만 카메라를 움직이는지.
// 2026-12-26 오토파일럿(tests-screens-85). 공통 목은 __tests__/jest.setup.tsx — 지도 목은 여기서 props를 보려고 다시 덮음
import React from "react";
import { Platform, PixelRatio, StyleSheet } from "react-native";
import { render, screen, act } from "@testing-library/react-native";
import NumberMarker, { SettledMarker, CountPin, pinSize } from "@/components/NumberMarker";
import SelectedPin from "@/components/SelectedPin";
import ScheduleMap from "@/screens/schedules/components/ScheduleMap";
import { CITY_META, cityRegion } from "@/constants/cities";
import { colors } from "@/styles";
import type { Schedule } from "@/contexts/TripContext";

const mockCamera = { fitToCoordinates: jest.fn(), animateToRegion: jest.fn(), animateCamera: jest.fn() };
jest.mock("react-native-maps", () => {
  const R = jest.requireActual("react");
  const { View } = jest.requireActual("react-native");
  const MapView = R.forwardRef((props: Record<string, unknown> & { children?: React.ReactNode }, ref: React.Ref<unknown>) => {
    R.useImperativeHandle(ref, () => mockCamera);
    return (
      <View testID="map" {...props}>
        {props.children}
      </View>
    );
  });
  const Marker = (props: Record<string, unknown> & { children?: React.ReactNode }) => (
    <View testID="marker" {...props}>
      {props.children}
    </View>
  );
  const Polyline = (props: Record<string, unknown>) => <View testID="polyline" {...props} />;
  return { __esModule: true, default: MapView, Marker, Polyline, PROVIDER_GOOGLE: "google" };
});

const mockPerm = jest.fn();
const mockPos = jest.fn();
jest.mock("expo-location", () => ({
  requestForegroundPermissionsAsync: () => mockPerm(),
  getCurrentPositionAsync: (o: unknown) => mockPos(o),
  Accuracy: { Balanced: 3 },
}));

const MAX_PIN = Platform.OS === "android" ? Math.floor(100 / PixelRatio.get()) : 44;
const marker = () => screen.getByTestId("marker");
const flat = (style: unknown) => (StyleSheet.flatten(style as never) ?? {}) as Record<string, unknown>;
// 글자에서 위로 올라가며 배경색이 있는 첫 View(핀 동그라미)의 스타일
function dotStyle(label: string) {
  type Node = { type: unknown; props: { style?: unknown }; parent: Node | null };
  let n = screen.getByText(label) as unknown as Node | null;
  while (n && !(n.type === "View" && flat(n.props.style).backgroundColor)) n = n.parent;
  return flat(n ? n.props.style : undefined);
}

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  mockPerm.mockResolvedValue({ status: "denied" });
  mockPos.mockResolvedValue({ coords: { latitude: 34.7, longitude: 135.5 } });
});
afterEach(() => {
  jest.useRealTimers();
});

describe("pinSize", () => {
  test("작은 핀은 그대로", () => expect(pinSize(20)).toBe(20));
  test("그리기 칸보다 큰 핀은 칸 크기로 자름", () => expect(pinSize(500)).toBe(MAX_PIN));
  test("경계값은 그대로", () => expect(pinSize(MAX_PIN)).toBe(MAX_PIN));
  test("0도 그대로(음수 방지는 하지 않음)", () => expect(pinSize(0)).toBe(0));
});

describe("NumberMarker", () => {
  test("번호를 글자로 그림", () => {
    render(<NumberMarker latitude={35} longitude={139} n={3} />);
    expect(screen.getByText("3")).toBeTruthy();
  });

  test("좌표·제목·가운데 기준점을 Marker에 넘김", () => {
    render(<NumberMarker latitude={35.1} longitude={139.2} n={1} title="도쿄타워" />);
    expect(marker().props.coordinate).toEqual({ latitude: 35.1, longitude: 139.2 });
    expect(marker().props.title).toBe("도쿄타워");
    expect(marker().props.anchor).toEqual({ x: 0.5, y: 0.5 });
  });

  test("제목이 없으면 title 없음", () => {
    render(<NumberMarker latitude={35} longitude={139} n={1} />);
    expect(marker().props.title).toBeUndefined();
  });

  test("처음엔 추적을 켬", () => {
    render(<NumberMarker latitude={35} longitude={139} n={1} />);
    expect(marker().props.tracksViewChanges).toBe(true);
  });

  test("499ms까지는 켜져 있음", () => {
    render(<NumberMarker latitude={35} longitude={139} n={1} />);
    act(() => jest.advanceTimersByTime(499));
    expect(marker().props.tracksViewChanges).toBe(true);
  });

  test("500ms 뒤 추적을 끔", () => {
    render(<NumberMarker latitude={35} longitude={139} n={1} />);
    act(() => jest.advanceTimersByTime(500));
    expect(marker().props.tracksViewChanges).toBe(false);
  });

  test("번호가 바뀌면 다시 켰다가 500ms 뒤 끔", () => {
    const { rerender } = render(<NumberMarker latitude={35} longitude={139} n={1} />);
    act(() => jest.advanceTimersByTime(600));
    rerender(<NumberMarker latitude={35} longitude={139} n={2} />);
    expect(marker().props.tracksViewChanges).toBe(true);
    expect(screen.getByText("2")).toBeTruthy();
    act(() => jest.advanceTimersByTime(500));
    expect(marker().props.tracksViewChanges).toBe(false);
  });

  test("같은 번호로 다시 그리면 꺼진 채 유지", () => {
    const { rerender } = render(<NumberMarker latitude={35} longitude={139} n={1} />);
    act(() => jest.advanceTimersByTime(600));
    rerender(<NumberMarker latitude={35} longitude={139} n={1} title="바뀐 제목" />);
    expect(marker().props.tracksViewChanges).toBe(false);
  });

  test("좌표만 바뀌면 추적은 다시 켜지지 않음(changeKey는 번호뿐)", () => {
    const { rerender } = render(<NumberMarker latitude={35} longitude={139} n={1} />);
    act(() => jest.advanceTimersByTime(600));
    rerender(<NumberMarker latitude={36} longitude={139} n={1} />);
    expect(marker().props.tracksViewChanges).toBe(false);
    expect(marker().props.coordinate).toEqual({ latitude: 36, longitude: 139 });
  });

  test("좌표가 같으면 coordinate 객체를 새로 만들지 않음(메모)", () => {
    const { rerender } = render(<NumberMarker latitude={35} longitude={139} n={1} />);
    const first = marker().props.coordinate;
    rerender(<NumberMarker latitude={35} longitude={139} n={1} title="x" />);
    expect(marker().props.coordinate).toBe(first);
  });

  test("지우면 타이머가 남지 않음", () => {
    const { unmount } = render(<NumberMarker latitude={35} longitude={139} n={1} />);
    expect(jest.getTimerCount()).toBeGreaterThan(0);
    unmount();
    expect(jest.getTimerCount()).toBe(0);
  });

  test("번호 동그라미는 브랜드 빨강, 크기는 pinSize(26)", () => {
    render(<NumberMarker latitude={35} longitude={139} n={9} />);
    const dot = dotStyle("9");
    expect(dot.backgroundColor).toBe(colors.primary);
    expect(dot.width).toBe(pinSize(26));
  });
});

describe("SettledMarker", () => {
  test("자식을 그림", () => {
    const { Text } = jest.requireActual("react-native");
    render(
      <SettledMarker coordinate={{ latitude: 1, longitude: 2 }}>
        <Text>자식</Text>
      </SettledMarker>
    );
    expect(screen.getByText("자식")).toBeTruthy();
  });

  test("나머지 props(zIndex·title)를 Marker로 넘김", () => {
    render(<SettledMarker coordinate={{ latitude: 1, longitude: 2 }} zIndex={5} title="핀" />);
    expect(marker().props.zIndex).toBe(5);
    expect(marker().props.title).toBe("핀");
  });

  test("changeKey 없이도 처음 켰다가 끔", () => {
    render(<SettledMarker coordinate={{ latitude: 1, longitude: 2 }} />);
    expect(marker().props.tracksViewChanges).toBe(true);
    act(() => jest.advanceTimersByTime(500));
    expect(marker().props.tracksViewChanges).toBe(false);
  });

  test("밖에서 tracksViewChanges를 줘도 자체 값이 이김", () => {
    render(<SettledMarker coordinate={{ latitude: 1, longitude: 2 }} tracksViewChanges={false} />);
    expect(marker().props.tracksViewChanges).toBe(true);
  });

  test("changeKey가 boolean으로 바뀌어도 다시 켬", () => {
    const { rerender } = render(<SettledMarker coordinate={{ latitude: 1, longitude: 2 }} changeKey={false} />);
    act(() => jest.advanceTimersByTime(500));
    rerender(<SettledMarker coordinate={{ latitude: 1, longitude: 2 }} changeKey={true} />);
    expect(marker().props.tracksViewChanges).toBe(true);
  });
});

describe("CountPin", () => {
  const dotOf = (n: number) => dotStyle(String(n));

  test("개수를 글자로", () => {
    render(<CountPin count={7} />);
    expect(screen.getByText("7")).toBeTruthy();
  });

  test("한 자리면 28", () => {
    render(<CountPin count={9} />);
    expect(dotOf(9).width).toBe(pinSize(28));
  });

  test("두 자리면 34", () => {
    render(<CountPin count={10} />);
    expect(dotOf(10).width).toBe(pinSize(34));
  });

  test("세 자리면 40(칸보다 크면 자름)", () => {
    render(<CountPin count={100} />);
    expect(dotOf(100).width).toBe(pinSize(40));
    expect(dotOf(100).height).toBe(pinSize(40));
  });

  test("둥근 정도는 크기의 절반", () => {
    render(<CountPin count={50} />);
    expect(dotOf(50).borderRadius).toBe(pinSize(34) / 2);
  });

  test("색 기본값은 브랜드 빨강", () => {
    render(<CountPin count={3} />);
    expect(dotOf(3).backgroundColor).toBe(colors.primary);
  });

  test("색을 주면 그 색", () => {
    render(<CountPin count={3} color="#123456" />);
    expect(dotOf(3).backgroundColor).toBe("#123456");
  });
});

describe("SelectedPin", () => {
  test("좌표·이름(title)·zIndex 1·가운데 기준점", () => {
    render(<SelectedPin latitude={34.69} longitude={135.5} name="오사카성" />);
    expect(marker().props.coordinate).toEqual({ latitude: 34.69, longitude: 135.5 });
    expect(marker().props.title).toBe("오사카성");
    expect(marker().props.zIndex).toBe(1);
    expect(marker().props.anchor).toEqual({ x: 0.5, y: 0.5 });
  });

  test("이름표 글자는 그리지 않음(2026-12-24 잘림 문제로 뺌)", () => {
    render(<SelectedPin latitude={34.69} longitude={135.5} name="오사카성" />);
    expect(screen.queryByText("오사카성")).toBeNull();
  });

  test("이름이 없으면 title 없음", () => {
    render(<SelectedPin latitude={1} longitude={2} />);
    expect(marker().props.title).toBeUndefined();
  });

  test("500ms 뒤 추적을 끔", () => {
    render(<SelectedPin latitude={1} longitude={2} />);
    expect(marker().props.tracksViewChanges).toBe(true);
    act(() => jest.advanceTimersByTime(500));
    expect(marker().props.tracksViewChanges).toBe(false);
  });

  test("mapKey가 바뀌면(지도 준비) 다시 찍음", () => {
    const { rerender } = render(<SelectedPin latitude={1} longitude={2} mapKey={0} />);
    act(() => jest.advanceTimersByTime(600));
    rerender(<SelectedPin latitude={1} longitude={2} mapKey={1} />);
    expect(marker().props.tracksViewChanges).toBe(true);
  });

  test("좌표가 바뀌면 다시 찍음", () => {
    const { rerender } = render(<SelectedPin latitude={1} longitude={2} />);
    act(() => jest.advanceTimersByTime(600));
    rerender(<SelectedPin latitude={1.5} longitude={2} />);
    expect(marker().props.tracksViewChanges).toBe(true);
    expect(marker().props.coordinate).toEqual({ latitude: 1.5, longitude: 2 });
  });

  test("이름만 바뀌면 꺼진 채", () => {
    const { rerender } = render(<SelectedPin latitude={1} longitude={2} name="a" />);
    act(() => jest.advanceTimersByTime(600));
    rerender(<SelectedPin latitude={1} longitude={2} name="b" />);
    expect(marker().props.tracksViewChanges).toBe(false);
    expect(marker().props.title).toBe("b");
  });
});

describe("ScheduleMap", () => {
  const sc = (id: number, lat: number | null, lng: number | null, activity = `일정${id}`): Schedule => ({
    id, trip_day_id: 1, activity, notes: null, time: "10:00", place_name: activity, latitude: lat, longitude: lng, place_id: null,
  });
  const map = () => screen.getByTestId("map");
  const flush = () => act(async () => {});
  const ready = () => act(() => (map().props.onMapReady as () => void)());

  test("좌표 있는 일정만 핀, 번호는 1부터", async () => {
    render(<ScheduleMap schedules={[sc(1, 35, 139), sc(2, null, null), sc(3, 35.1, 139.1)]} />);
    await flush();
    expect(screen.getAllByTestId("marker")).toHaveLength(2);
    expect(screen.getByText("1")).toBeTruthy();
    expect(screen.getByText("2")).toBeTruthy();
    expect(screen.queryByText("3")).toBeNull();
  });

  test("위도만 있는 일정도 거름", async () => {
    render(<ScheduleMap schedules={[sc(1, 35, null), sc(2, 35, 139)]} />);
    await flush();
    expect(screen.getAllByTestId("marker")).toHaveLength(1);
  });

  test("핀 제목은 일정 이름", async () => {
    render(<ScheduleMap schedules={[sc(1, 35, 139, "센소지")]} />);
    await flush();
    expect(marker().props.title).toBe("센소지");
  });

  test("numberOf를 주면 그 번호(목록 번호와 맞춤)", async () => {
    render(<ScheduleMap schedules={[sc(1, 35, 139), sc(5, 35.2, 139.2)]} numberOf={(s) => s.id * 10} />);
    await flush();
    expect(screen.getByText("10")).toBeTruthy();
    expect(screen.getByText("50")).toBeTruthy();
  });

  test("첫 일정이 있으면 처음 위치는 그 장소(0.05)", async () => {
    render(<ScheduleMap schedules={[sc(1, 35.5, 139.5)]} city="Osaka" />);
    await flush();
    expect(map().props.initialRegion).toEqual({ latitude: 35.5, longitude: 139.5, latitudeDelta: 0.05, longitudeDelta: 0.05 });
  });

  test("일정이 없으면 여행 도시 중심", async () => {
    render(<ScheduleMap schedules={[]} city="Kyoto" />);
    await flush();
    const m = CITY_META.Kyoto;
    expect(map().props.initialRegion).toEqual({
      latitude: m.center.lat, longitude: m.center.lng, latitudeDelta: m.region.latDelta, longitudeDelta: m.region.lngDelta,
    });
  });

  test("일정·도시가 없고 위치 권한이 없으면 도쿄(1.25배)", async () => {
    render(<ScheduleMap schedules={[]} />);
    await flush();
    expect(map().props.initialRegion).toEqual(cityRegion("Tokyo", 1.25));
    expect(mockPos).not.toHaveBeenCalled();
  });

  test("모르는 도시 이름이면 도시 중심 없이 도쿄로", async () => {
    render(<ScheduleMap schedules={[]} city="Atlantis" />);
    await flush();
    expect(map().props.initialRegion).toEqual(cityRegion("Tokyo", 1.25));
  });

  test("일정·도시가 없고 위치 권한이 있으면 내 위치", async () => {
    mockPerm.mockResolvedValue({ status: "granted" });
    render(<ScheduleMap schedules={[]} />);
    await flush();
    await flush();
    expect(mockPos).toHaveBeenCalledWith({ accuracy: 3 });
    expect(map().props.initialRegion).toEqual({ latitude: 34.7, longitude: 135.5, latitudeDelta: 0.05, longitudeDelta: 0.05 });
  });

  test("도시가 있으면 내 위치보다 도시 우선(교토 여행에 도쿄가 보이던 버그)", async () => {
    mockPerm.mockResolvedValue({ status: "granted" });
    render(<ScheduleMap schedules={[]} city="Kyoto" />);
    await flush();
    await flush();
    expect(map().props.initialRegion.latitude).toBe(CITY_META.Kyoto.center.lat);
  });

  test("위치 권한 요청이 실패해도 화면은 그대로(도쿄)", async () => {
    mockPerm.mockResolvedValue({ status: "undetermined" });
    render(<ScheduleMap schedules={[]} />);
    await flush();
    expect(map().props.initialRegion).toEqual(cityRegion("Tokyo", 1.25));
  });

  test("경로 점이 둘 이상이면 선", async () => {
    const pts = [{ latitude: 1, longitude: 2 }, { latitude: 3, longitude: 4 }];
    render(<ScheduleMap schedules={[]} routePoints={pts} />);
    await flush();
    expect(screen.getByTestId("polyline").props.coordinates).toBe(pts);
    expect(screen.getByTestId("polyline").props.strokeColor).toBe(colors.primary);
  });

  test("경로 점이 하나·없음이면 선 없음", async () => {
    const { rerender } = render(<ScheduleMap schedules={[]} routePoints={[{ latitude: 1, longitude: 2 }]} />);
    await flush();
    expect(screen.queryByTestId("polyline")).toBeNull();
    rerender(<ScheduleMap schedules={[]} />);
    expect(screen.queryByTestId("polyline")).toBeNull();
  });

  test("높이 기본 220, 주면 그 값", async () => {
    const { rerender } = render(<ScheduleMap schedules={[]} />);
    await flush();
    expect(map().props.style).toEqual({ height: 220 });
    rerender(<ScheduleMap schedules={[]} height={400} />);
    expect(map().props.style).toEqual({ height: 400 });
  });

  test("파란 점은 보이고 내 위치 버튼은 숨김", async () => {
    render(<ScheduleMap schedules={[]} />);
    await flush();
    expect(map().props.showsUserLocation).toBe(true);
    expect(map().props.showsMyLocationButton).toBe(false);
  });

  test("지도 준비 전엔 카메라를 움직이지 않음", async () => {
    render(<ScheduleMap schedules={[sc(1, 35, 139), sc(2, 36, 140)]} />);
    await flush();
    expect(mockCamera.fitToCoordinates).not.toHaveBeenCalled();
    expect(mockCamera.animateToRegion).not.toHaveBeenCalled();
  });

  test("준비 뒤 일정이 둘 이상이면 전부 보이게 맞춤(기본 여백 40)", async () => {
    render(<ScheduleMap schedules={[sc(1, 35, 139), sc(2, null, null), sc(3, 36, 140)]} />);
    await flush();
    ready();
    expect(mockCamera.fitToCoordinates).toHaveBeenCalledWith(
      [{ latitude: 35, longitude: 139 }, { latitude: 36, longitude: 140 }],
      { edgePadding: { top: 40, right: 40, bottom: 40, left: 40 }, animated: true }
    );
  });

  test("fitPadding을 주면 그 여백", async () => {
    const pad = { top: 10, right: 20, bottom: 300, left: 20 };
    render(<ScheduleMap schedules={[sc(1, 35, 139), sc(2, 36, 140)]} fitPadding={pad} />);
    await flush();
    ready();
    expect(mockCamera.fitToCoordinates.mock.calls[0][1]).toEqual({ edgePadding: pad, animated: true });
  });

  test("일정이 하나면 그 장소로 가까이(0.02)", async () => {
    render(<ScheduleMap schedules={[sc(1, 35, 139)]} />);
    await flush();
    ready();
    expect(mockCamera.animateToRegion).toHaveBeenCalledWith({ latitude: 35, longitude: 139, latitudeDelta: 0.02, longitudeDelta: 0.02 }, 300);
    expect(mockCamera.fitToCoordinates).not.toHaveBeenCalled();
  });

  test("일정 없는 날은 여행 도시 중심으로", async () => {
    render(<ScheduleMap schedules={[]} city="Osaka" />);
    await flush();
    ready();
    expect(mockCamera.animateToRegion).toHaveBeenCalledWith(
      expect.objectContaining({ latitude: CITY_META.Osaka.center.lat, longitude: CITY_META.Osaka.center.lng }),
      300
    );
  });

  test("일정도 도시도 없으면 카메라를 움직이지 않음", async () => {
    render(<ScheduleMap schedules={[]} />);
    await flush();
    ready();
    expect(mockCamera.animateToRegion).not.toHaveBeenCalled();
    expect(mockCamera.fitToCoordinates).not.toHaveBeenCalled();
  });

  test("좌표가 같은 채 다시 그리면 카메라를 다시 움직이지 않음", async () => {
    const list = [sc(1, 35, 139), sc(2, 36, 140)];
    const { rerender } = render(<ScheduleMap schedules={list} />);
    await flush();
    ready();
    rerender(<ScheduleMap schedules={[...list.map((s) => ({ ...s, activity: "새 이름" }))]} />);
    expect(mockCamera.fitToCoordinates).toHaveBeenCalledTimes(1);
  });

  test("Day를 넘겨 좌표가 바뀌면 다시 맞춤", async () => {
    const { rerender } = render(<ScheduleMap schedules={[sc(1, 35, 139), sc(2, 36, 140)]} />);
    await flush();
    ready();
    rerender(<ScheduleMap schedules={[sc(3, 34, 135)]} />);
    expect(mockCamera.animateToRegion).toHaveBeenCalledWith({ latitude: 34, longitude: 135, latitudeDelta: 0.02, longitudeDelta: 0.02 }, 300);
  });

  test("ref로 지도 메서드를 밖에 넘김", async () => {
    const ref = React.createRef<{ fitToCoordinates: unknown }>();
    render(<ScheduleMap ref={ref as never} schedules={[]} />);
    await flush();
    expect(ref.current?.fitToCoordinates).toBe(mockCamera.fitToCoordinates);
  });
});
