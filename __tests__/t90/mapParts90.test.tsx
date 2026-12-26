// 90차: 지도·일정 부품 — 선택 핀(SelectedPin), 일정 지도(ScheduleMap: 카메라 맞춤·처음 영역·번호·경로선·내 위치),
// 끌어서 순서 바꾸는 일정 목록(SortableScheduleList), 시간 고르는 시트(TimeSheet)
import React from "react";
import { Alert, LayoutAnimation, Platform, StyleSheet } from "react-native";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import SelectedPin from "@/components/SelectedPin";
import ScheduleMap from "@/screens/schedules/components/ScheduleMap";
import SortableScheduleList from "@/screens/schedules/components/SortableScheduleList";
import TimeSheet from "@/screens/schedules/components/TimeSheet";
import { CITY_META, cityRegion, DEFAULT_CITY } from "@/constants/cities";
import type { Schedule } from "@/contexts/TripContext";

// 지도: 받은 props와 ref 메서드 호출을 기록하는 목(setup의 빈 함수 목 대신)
const mockMap = {
  props: null as any,
  animateToRegion: jest.fn(),
  fitToCoordinates: jest.fn(),
  markers: [] as any[],
  polylines: [] as any[],
};
jest.mock("react-native-maps", () => {
  const R = jest.requireActual("react");
  const { View } = jest.requireActual("react-native");
  const MapView = R.forwardRef((props: any, ref: any) => {
    mockMap.props = props;
    R.useImperativeHandle(ref, () => ({ animateToRegion: mockMap.animateToRegion, fitToCoordinates: mockMap.fitToCoordinates }));
    return <View testID="map">{props.children}</View>;
  });
  const Marker = (props: any) => {
    mockMap.markers.push(props);
    return <View testID="marker">{props.children}</View>;
  };
  const Polyline = (props: any) => {
    mockMap.polylines.push(props);
    return <View testID="polyline" />;
  };
  return { __esModule: true, default: MapView, Marker, Polyline, PROVIDER_GOOGLE: "google" };
});

const mockLocation = {
  requestForegroundPermissionsAsync: jest.fn(),
  getCurrentPositionAsync: jest.fn(),
};
jest.mock("expo-location", () => ({
  requestForegroundPermissionsAsync: (...a: unknown[]) => mockLocation.requestForegroundPermissionsAsync(...a),
  getCurrentPositionAsync: (...a: unknown[]) => mockLocation.getCurrentPositionAsync(...a),
  Accuracy: { Balanced: 3 },
}));

const flat = (style: unknown) => StyleSheet.flatten(style as any) ?? {};
const lastMarker = () => mockMap.markers[mockMap.markers.length - 1];

const sch = (id: number, over: Partial<Schedule> = {}): Schedule => ({
  id,
  trip_day_id: 1,
  activity: `장소${id}`,
  notes: null,
  time: "00:00:00",
  place_name: `장소${id}`,
  latitude: 35 + id / 100,
  longitude: 139 + id / 100,
  place_id: null,
  ...over,
});

beforeEach(() => {
  mockMap.props = null;
  mockMap.animateToRegion = jest.fn();
  mockMap.fitToCoordinates = jest.fn();
  mockMap.markers = [];
  mockMap.polylines = [];
  mockLocation.requestForegroundPermissionsAsync = jest.fn().mockResolvedValue({ status: "denied" });
  mockLocation.getCurrentPositionAsync = jest.fn();
});

describe("SelectedPin", () => {
  afterEach(() => jest.useRealTimers());

  it("좌표·가운데 기준점·이름(말풍선)·zIndex 1로 핀을 찍음", () => {
    render(<SelectedPin latitude={35.1} longitude={139.2} name="센소지" />);
    const m = lastMarker();
    expect(m.coordinate).toEqual({ latitude: 35.1, longitude: 139.2 });
    expect(m.anchor).toEqual({ x: 0.5, y: 0.5 });
    expect(m.title).toBe("센소지");
    expect(m.zIndex).toBe(1);
  });

  it("점은 지름 22 원, 테두리 3", () => {
    const { toJSON } = render(<SelectedPin latitude={1} longitude={2} />);
    const json = JSON.stringify(toJSON());
    expect(json).toContain('"width":22');
    expect(json).toContain('"borderRadius":11');
    expect(json).toContain('"borderWidth":3');
  });

  it("이름이 없으면 title 없음", () => {
    render(<SelectedPin latitude={1} longitude={2} />);
    expect(lastMarker().title).toBeUndefined();
  });

  it("처음엔 tracksViewChanges 켜고 500ms 뒤 끔", () => {
    jest.useFakeTimers();
    render(<SelectedPin latitude={1} longitude={2} />);
    expect(lastMarker().tracksViewChanges).toBe(true);
    act(() => jest.advanceTimersByTime(500));
    expect(lastMarker().tracksViewChanges).toBe(false);
  });

  it("mapKey가 바뀌면(지도 준비) 다시 켰다가 500ms 뒤 끔", () => {
    jest.useFakeTimers();
    const r = render(<SelectedPin latitude={1} longitude={2} mapKey={0} />);
    act(() => jest.advanceTimersByTime(600));
    expect(lastMarker().tracksViewChanges).toBe(false);
    r.rerender(<SelectedPin latitude={1} longitude={2} mapKey={1} />);
    expect(lastMarker().tracksViewChanges).toBe(true);
    act(() => jest.advanceTimersByTime(500));
    expect(lastMarker().tracksViewChanges).toBe(false);
  });

  it("좌표가 바뀌어도 다시 찍음", () => {
    jest.useFakeTimers();
    const r = render(<SelectedPin latitude={1} longitude={2} />);
    act(() => jest.advanceTimersByTime(600));
    r.rerender(<SelectedPin latitude={1.5} longitude={2} />);
    expect(lastMarker().tracksViewChanges).toBe(true);
    expect(lastMarker().coordinate).toEqual({ latitude: 1.5, longitude: 2 });
  });

  it("안드로이드면 100칸 상자로 감쌈(핀 잘림 방지)", () => {
    const prev = Platform.OS;
    Object.defineProperty(Platform, "OS", { get: () => "android", configurable: true });
    try {
      const { toJSON } = render(<SelectedPin latitude={1} longitude={2} />);
      expect(JSON.stringify(toJSON())).toContain('"collapsable":false');
    } finally {
      Object.defineProperty(Platform, "OS", { get: () => prev, configurable: true });
    }
  });
});

describe("ScheduleMap", () => {
  const ready = () => act(() => mockMap.props.onMapReady());

  it("기본 높이 220, height를 주면 그 값", () => {
    const r = render(<ScheduleMap schedules={[]} />);
    expect(flat(mockMap.props.style).height).toBe(220);
    r.rerender(<ScheduleMap schedules={[]} height={300} />);
    expect(flat(mockMap.props.style).height).toBe(300);
  });

  it("내 위치 파란 점은 보이고 내 위치 버튼은 숨김, 나침반 켬", () => {
    render(<ScheduleMap schedules={[]} />);
    expect(mockMap.props.showsUserLocation).toBe(true);
    expect(mockMap.props.showsMyLocationButton).toBe(false);
    expect(mockMap.props.showsCompass).toBe(true);
  });

  it("좌표 있는 일정만 번호 핀(1부터), 핀 제목은 일정 이름", () => {
    render(<ScheduleMap schedules={[sch(1), sch(2, { latitude: null, longitude: null }), sch(3)]} />);
    const ns = mockMap.markers.map((m) => m.title);
    expect(ns).toEqual(["장소1", "장소3"]);
    expect(screen.getByText("1")).toBeTruthy();
    expect(screen.getByText("2")).toBeTruthy();
    expect(screen.queryByText("3")).toBeNull();
  });

  it("numberOf가 있으면 그 번호(목록 번호와 맞춤)", () => {
    const numberOf = jest.fn((s: Schedule) => s.id * 10);
    render(<ScheduleMap schedules={[sch(1), sch(3)]} numberOf={numberOf} />);
    expect(screen.getByText("10")).toBeTruthy();
    expect(screen.getByText("30")).toBeTruthy();
    expect(numberOf).toHaveBeenCalledWith(expect.objectContaining({ id: 3 }), 1);
  });

  it("처음 영역: 첫 일정 좌표(델타 0.05)", () => {
    render(<ScheduleMap schedules={[sch(2, { latitude: null, longitude: null }), sch(4)]} city="Osaka" />);
    expect(mockMap.props.initialRegion).toEqual({ latitude: 35.04, longitude: 139.04, latitudeDelta: 0.05, longitudeDelta: 0.05 });
  });

  it("처음 영역: 일정이 없으면 여행 도시 중심(도쿄가 아니라)", () => {
    render(<ScheduleMap schedules={[]} city="Kyoto" />);
    const m = CITY_META.Kyoto;
    expect(mockMap.props.initialRegion).toEqual({
      latitude: m.center.lat,
      longitude: m.center.lng,
      latitudeDelta: m.region.latDelta,
      longitudeDelta: m.region.lngDelta,
    });
  });

  it("처음 영역: 도시도 위치도 없으면 기본 도시 1.25배", () => {
    render(<ScheduleMap schedules={[]} />);
    expect(mockMap.props.initialRegion).toEqual(cityRegion(DEFAULT_CITY, 1.25));
  });

  it("모르는 도시 이름이면 도시 중심 없이 기본 도시", () => {
    render(<ScheduleMap schedules={[]} city="Atlantis" />);
    expect(mockMap.props.initialRegion).toEqual(cityRegion(DEFAULT_CITY, 1.25));
  });

  it("위치 권한을 주면 내 위치가 처음 영역 후보가 됨(도시 없을 때)", async () => {
    mockLocation.requestForegroundPermissionsAsync = jest.fn().mockResolvedValue({ status: "granted" });
    mockLocation.getCurrentPositionAsync = jest.fn().mockResolvedValue({ coords: { latitude: 37.5, longitude: 127 } });
    render(<ScheduleMap schedules={[]} />);
    await act(async () => {});
    expect(mockLocation.getCurrentPositionAsync).toHaveBeenCalledWith({ accuracy: 3 });
    expect(mockMap.props.initialRegion).toEqual({ latitude: 37.5, longitude: 127, latitudeDelta: 0.05, longitudeDelta: 0.05 });
  });

  it("권한 거부면 현재 위치를 묻지 않음", async () => {
    render(<ScheduleMap schedules={[]} />);
    await act(async () => {});
    expect(mockLocation.getCurrentPositionAsync).not.toHaveBeenCalled();
  });

  it("지도 준비 전엔 카메라를 움직이지 않음", () => {
    render(<ScheduleMap schedules={[sch(1), sch(2)]} />);
    expect(mockMap.fitToCoordinates).not.toHaveBeenCalled();
    expect(mockMap.animateToRegion).not.toHaveBeenCalled();
  });

  it("준비 후 일정 2곳 이상이면 전부 보이게 맞춤(기본 여백 40)", () => {
    render(<ScheduleMap schedules={[sch(1), sch(2)]} />);
    ready();
    expect(mockMap.fitToCoordinates).toHaveBeenCalledWith(
      [
        { latitude: 35.01, longitude: 139.01 },
        { latitude: 35.02, longitude: 139.02 },
      ],
      { edgePadding: { top: 40, right: 40, bottom: 40, left: 40 }, animated: true },
    );
  });

  it("fitPadding을 주면 그 여백으로 맞춤(시트에 가리지 않게)", () => {
    const pad = { top: 10, right: 20, bottom: 300, left: 20 };
    render(<ScheduleMap schedules={[sch(1), sch(2)]} fitPadding={pad} />);
    ready();
    expect(mockMap.fitToCoordinates.mock.calls[0][1]).toEqual({ edgePadding: pad, animated: true });
  });

  it("한 곳이면 그 좌표로 확대(델타 0.02, 300ms)", () => {
    render(<ScheduleMap schedules={[sch(5)]} />);
    ready();
    expect(mockMap.animateToRegion).toHaveBeenCalledWith({ latitude: 35.05, longitude: 139.05, latitudeDelta: 0.02, longitudeDelta: 0.02 }, 300);
    expect(mockMap.fitToCoordinates).not.toHaveBeenCalled();
  });

  it("일정 없는 날이면 여행 도시 중심으로 이동", () => {
    render(<ScheduleMap schedules={[]} city="Fukuoka" />);
    ready();
    expect(mockMap.animateToRegion).toHaveBeenCalledWith(expect.objectContaining({ latitude: CITY_META.Fukuoka.center.lat }), 300);
  });

  it("일정도 도시도 없으면 준비돼도 움직이지 않음", () => {
    render(<ScheduleMap schedules={[]} />);
    ready();
    expect(mockMap.animateToRegion).not.toHaveBeenCalled();
    expect(mockMap.fitToCoordinates).not.toHaveBeenCalled();
  });

  it("Day를 넘겨 좌표가 바뀌면 다시 맞추고, 같은 좌표면 다시 안 맞춤", () => {
    const r = render(<ScheduleMap schedules={[sch(1), sch(2)]} />);
    ready();
    expect(mockMap.fitToCoordinates).toHaveBeenCalledTimes(1);
    r.rerender(<ScheduleMap schedules={[sch(1), sch(2, { activity: "이름만 바뀜" })]} />);
    expect(mockMap.fitToCoordinates).toHaveBeenCalledTimes(1);
    r.rerender(<ScheduleMap schedules={[sch(3), sch(4)]} />);
    expect(mockMap.fitToCoordinates).toHaveBeenCalledTimes(2);
  });

  it("경로선은 점이 2개 이상일 때만, 주 색 굵기 3", () => {
    const pts = [
      { latitude: 1, longitude: 2 },
      { latitude: 3, longitude: 4 },
    ];
    const r = render(<ScheduleMap schedules={[]} routePoints={[pts[0]]} />);
    expect(screen.queryByTestId("polyline")).toBeNull();
    r.rerender(<ScheduleMap schedules={[]} routePoints={pts} />);
    expect(screen.getByTestId("polyline")).toBeTruthy();
    const pl = mockMap.polylines[mockMap.polylines.length - 1];
    expect(pl.coordinates).toBe(pts);
    expect(pl.strokeWidth).toBe(3);
  });

  it("ref로 지도 메서드를 넘겨줌", () => {
    const ref = React.createRef<any>();
    render(<ScheduleMap ref={ref} schedules={[]} />);
    ref.current.animateToRegion({ latitude: 1 }, 10);
    expect(mockMap.animateToRegion).toHaveBeenCalledWith({ latitude: 1 }, 10);
  });
});

// PanResponder에 넘길 최소한의 터치 기록(한 손가락)
const touch = (pageY: number, ts: number) => ({
  nativeEvent: { pageY, pageX: 0, touches: [], changedTouches: [] },
  touchHistory: {
    numberActiveTouches: 1,
    indexOfSingleActiveTouch: 0,
    mostRecentTimeStamp: ts,
    touchBank: [
      {
        touchActive: true,
        startPageX: 0,
        startPageY: 0,
        startTimeStamp: 0,
        currentPageX: 0,
        currentPageY: pageY,
        currentTimeStamp: ts,
        previousPageX: 0,
        previousPageY: 0,
        previousTimeStamp: ts - 1,
      },
    ],
  },
});

describe("SortableScheduleList", () => {
  beforeEach(() => {
    jest.spyOn(LayoutAnimation, "configureNext").mockImplementation(() => {});
  });
  afterEach(() => jest.restoreAllMocks());

  const handles = () => screen.getAllByText("icon:reorder-three").map((t) => t.parent!.parent!);
  const findHandle = (i: number) => {
    // 아이콘 Text의 조상 중 panHandlers(onResponderGrant)가 붙은 View
    let n: any = screen.getAllByText("icon:reorder-three")[i];
    while (n && !n.props.onResponderGrant) n = n.parent;
    return n;
  };

  it("일정 이름·순번(1부터), 시간은 HH:MM만, 00:00은 숨김", () => {
    render(
      <SortableScheduleList schedules={[sch(1, { time: "09:30:00" }), sch(2)]} onReorder={jest.fn()} onDelete={jest.fn()} />,
    );
    expect(screen.getByText("장소1")).toBeTruthy();
    expect(screen.getByText("09:30")).toBeTruthy();
    expect(screen.getByText("1")).toBeTruthy();
    expect(screen.getByText("2")).toBeTruthy();
    expect(screen.queryByText("00:00")).toBeNull();
  });

  it("빈 목록이면 안내 문구", () => {
    render(<SortableScheduleList schedules={[]} onReorder={jest.fn()} onDelete={jest.fn()} />);
    expect(screen.getByText("일정이 없어요. 지도에서 장소를 추가해 보세요.")).toBeTruthy();
  });

  it("구간(시간 · 거리)은 줄 사이에만 — 마지막 줄 뒤엔 없음", () => {
    render(
      <SortableScheduleList
        schedules={[sch(1), sch(2)]}
        segments={[{ duration: "15분", distance: "1.2 km" }, { duration: "99분", distance: "9 km" }]}
        onReorder={jest.fn()}
        onDelete={jest.fn()}
      />,
    );
    expect(screen.getByText("15분 · 1.2 km")).toBeTruthy();
    expect(screen.queryByText("99분 · 9 km")).toBeNull();
  });

  it("빠진 구간(undefined)은 줄 사이 표시 없음", () => {
    render(
      <SortableScheduleList schedules={[sch(1), sch(2), sch(3)]} segments={[undefined, { duration: "5분", distance: "300 m" }]} onReorder={jest.fn()} onDelete={jest.fn()} />,
    );
    expect(screen.queryByText(/·/)).toBeTruthy();
    expect(screen.getAllByText(/ · /)).toHaveLength(1);
  });

  it("onMore가 없으면 '삭제' → 확인 창 → 삭제를 고르면 onDelete(id)", () => {
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    const onDelete = jest.fn();
    render(<SortableScheduleList schedules={[sch(7)]} onReorder={jest.fn()} onDelete={onDelete} />);
    fireEvent.press(screen.getByText("삭제"));
    expect(alert.mock.calls[0][0]).toBe("일정을 삭제할까요?");
    const btns = alert.mock.calls[0][2] as any[];
    expect(btns.map((b) => b.text)).toEqual(["취소", "삭제"]);
    expect(btns[1].style).toBe("destructive");
    expect(onDelete).not.toHaveBeenCalled();
    btns[1].onPress();
    expect(onDelete).toHaveBeenCalledWith(7);
  });

  it("onMore가 있으면 삭제 대신 ⋯ 버튼('이름 편집')이 그 일정을 넘김", () => {
    const onMore = jest.fn();
    render(<SortableScheduleList schedules={[sch(1), sch(2)]} onReorder={jest.fn()} onDelete={jest.fn()} onMore={onMore} />);
    expect(screen.queryByText("삭제")).toBeNull();
    fireEvent.press(screen.getByLabelText("장소2 편집"));
    expect(onMore).toHaveBeenCalledWith(expect.objectContaining({ id: 2 }));
  });

  it("부모가 schedules를 바꾸면 목록도 따라감", () => {
    const r = render(<SortableScheduleList schedules={[sch(1)]} onReorder={jest.fn()} onDelete={jest.fn()} />);
    r.rerender(<SortableScheduleList schedules={[sch(1), sch(9)]} onReorder={jest.fn()} onDelete={jest.fn()} />);
    expect(screen.getByText("장소9")).toBeTruthy();
  });

  it("손잡이로 첫 줄을 셋째 자리로 끌어 놓으면 onReorder(새 순서)", () => {
    const onReorder = jest.fn();
    render(<SortableScheduleList schedules={[sch(1), sch(2), sch(3)]} onReorder={onReorder} onDelete={jest.fn()} />);
    expect(handles()).toHaveLength(3);
    const h = findHandle(0);
    act(() => h.props.onResponderGrant(touch(36, 1)));
    act(() => h.props.onResponderMove(touch(72 * 2 + 36, 2)));
    act(() => h.props.onResponderRelease(touch(72 * 2 + 36, 3)));
    expect(onReorder).toHaveBeenCalledTimes(1);
    expect(onReorder.mock.calls[0][0].map((s: Schedule) => s.id)).toEqual([2, 3, 1]);
  });

  it("끄는 동안 따라다니는 줄(ghost)에 놓일 자리 번호가 보이고, 구간 글자는 숨김", () => {
    render(
      <SortableScheduleList
        schedules={[sch(1), sch(2), sch(3)]}
        segments={[{ duration: "5분", distance: "1 km" }, { duration: "6분", distance: "2 km" }]}
        onReorder={jest.fn()}
        onDelete={jest.fn()}
      />,
    );
    const h = findHandle(0);
    act(() => h.props.onResponderGrant(touch(36, 1)));
    act(() => h.props.onResponderMove(touch(72 + 36, 2)));
    // 줄 3개 + ghost 1개
    expect(screen.getAllByText("장소1")).toHaveLength(2);
    expect(flat(screen.getByText("5분 · 1 km").props.style).opacity).toBe(0);
  });

  it("같은 자리에 놓으면 onReorder 없음", () => {
    const onReorder = jest.fn();
    render(<SortableScheduleList schedules={[sch(1), sch(2)]} onReorder={onReorder} onDelete={jest.fn()} />);
    const h = findHandle(1);
    act(() => h.props.onResponderGrant(touch(72 + 36, 1)));
    act(() => h.props.onResponderRelease(touch(72 + 36, 2)));
    expect(onReorder).not.toHaveBeenCalled();
  });

  it("끌기가 취소(terminate)되면 순서 그대로, ghost 사라짐", () => {
    const onReorder = jest.fn();
    render(<SortableScheduleList schedules={[sch(1), sch(2)]} onReorder={onReorder} onDelete={jest.fn()} />);
    const h = findHandle(0);
    act(() => h.props.onResponderGrant(touch(36, 1)));
    act(() => h.props.onResponderMove(touch(72 + 36, 2)));
    act(() => h.props.onResponderTerminate(touch(72 + 36, 3)));
    expect(onReorder).not.toHaveBeenCalled();
    expect(screen.getAllByText("장소1")).toHaveLength(1);
  });
});

describe("TimeSheet", () => {
  it("제목과 현재 값 저장 버튼", () => {
    render(<TimeSheet visible title="시간 정하기" value="14:30" onClose={jest.fn()} onSave={jest.fn()} />);
    expect(screen.getByText("시간 정하기")).toBeTruthy();
    expect(screen.getByText("14:30 저장")).toBeTruthy();
  });

  it("값이 없으면 10:00부터", () => {
    render(<TimeSheet visible title="t" value={null} onClose={jest.fn()} onSave={jest.fn()} />);
    expect(screen.getByText("10:00 저장")).toBeTruthy();
  });

  it("저장 누르면 onSave(값), '시간 없음'은 onSave(null)", () => {
    const onSave = jest.fn();
    render(<TimeSheet visible title="t" value="08:00" onClose={jest.fn()} onSave={onSave} />);
    fireEvent.press(screen.getByText("08:00 저장"));
    fireEvent.press(screen.getByText("시간 없음"));
    expect(onSave.mock.calls).toEqual([["08:00"], [null]]);
  });

  it("다시 열면 바뀐 value로 맞춤", () => {
    const r = render(<TimeSheet visible={false} title="t" value="08:00" onClose={jest.fn()} onSave={jest.fn()} />);
    r.rerender(<TimeSheet visible title="t" value="21:00" onClose={jest.fn()} onSave={jest.fn()} />);
    expect(screen.getByText("21:00 저장")).toBeTruthy();
  });

  it("안드로이드 뒤로(onRequestClose)는 onClose", () => {
    const onClose = jest.fn();
    const { UNSAFE_getByType } = render(<TimeSheet visible title="t" value="08:00" onClose={onClose} onSave={jest.fn()} />);
    const { Modal } = jest.requireActual("react-native");
    UNSAFE_getByType(Modal).props.onRequestClose();
    expect(onClose).toHaveBeenCalled();
  });
});
