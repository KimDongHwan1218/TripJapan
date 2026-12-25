// 65차: 공용 부품(Button·EmptyState·IconButton·Text·Skeleton)과 일정 편집 화면(TripEditScreen.view)
// — 테스트에서 import가 가장 적던 파일. 로딩·빈·오류·경계값 위주.
import React from "react";
import { Animated, StyleSheet } from "react-native";
import { render, fireEvent } from "@testing-library/react-native";

jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useNavigation: () => ({ goBack: jest.fn(), navigate: jest.fn() }),
}));
jest.mock("@/screens/schedules/components/SortableScheduleList", () => {
  const { Text } = require("react-native");
  return (p: any) => <Text testID="sortable">{`count:${p.schedules.length}|seg:${p.segments ? p.segments.length : "none"}`}</Text>;
});

import Button from "@/components/ui/Button";
import EmptyState from "@/components/ui/EmptyState";
import IconButton from "@/components/ui/IconButton";
import Text, { TextInput } from "@/components/ui/Text";
import Skeleton from "@/components/ui/Skeleton";
import TripEditScreenView from "@/screens/schedules/TripEditScreen.view";
import { colors } from "@/styles";

const flat = (s: any) => StyleSheet.flatten(s) ?? {};

afterEach(() => jest.clearAllMocks());

describe("Button", () => {
  it("라벨을 보여 주고 누르면 onPress", () => {
    const onPress = jest.fn();
    const { getByText } = render(<Button label="저장" onPress={onPress} />);
    fireEvent.press(getByText("저장"));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
  it("disabled면 눌러도 호출 안 됨", () => {
    const onPress = jest.fn();
    const { getByText } = render(<Button label="저장" onPress={onPress} disabled />);
    fireEvent.press(getByText("저장"));
    expect(onPress).not.toHaveBeenCalled();
  });
  it("loading이면 disabled를 안 줘도 눌러지지 않음", () => {
    const onPress = jest.fn();
    const { UNSAFE_root } = render(<Button label="저장" onPress={onPress} loading />);
    // Pressable 호스트 뷰를 직접 누름
    const host = UNSAFE_root.findAll((n: any) => typeof n.type === "string" && n.props.accessibilityState)[0];
    if (host) fireEvent.press(host);
    expect(onPress).not.toHaveBeenCalled();
  });
  it("primary 글자는 흰색", () => {
    const { getByText } = render(<Button label="확인" />);
    expect(flat(getByText("확인").props.style).color).toBe(colors.textWhite);
  });
  it("secondary 글자는 브랜드색", () => {
    const { getByText } = render(<Button label="확인" variant="secondary" />);
    expect(flat(getByText("확인").props.style).color).toBe(colors.primary);
  });
  it("size lg는 글자 16, sm은 14", () => {
    const { getByText, rerender } = render(<Button label="A" size="lg" />);
    expect(flat(getByText("A").props.style).fontSize).toBe(16);
    rerender(<Button label="A" size="sm" />);
    expect(flat(getByText("A").props.style).fontSize).toBe(14);
  });
  it("textStyle이 기본 글자 스타일을 덮음", () => {
    const { getByText } = render(<Button label="A" textStyle={{ color: "#123456" }} />);
    expect(flat(getByText("A").props.style).color).toBe("#123456");
  });
});

describe("EmptyState", () => {
  it("제목만 주면 제목과 기본 아이콘", () => {
    const { getByText, queryByText } = render(<EmptyState title="아직 글이 없어요" />);
    expect(getByText("아직 글이 없어요")).toBeTruthy();
    expect(getByText("icon:alert-circle-outline")).toBeTruthy();
    expect(queryByText("다시 시도")).toBeNull();
  });
  it("설명이 있으면 한 줄 더", () => {
    const { getByText } = render(<EmptyState title="불러오지 못했어요" description="잠시 후 다시" />);
    expect(getByText("잠시 후 다시")).toBeTruthy();
  });
  it("빈 문자열 설명은 그리지 않음", () => {
    const { toJSON } = render(<EmptyState title="T" description="" />);
    expect(JSON.stringify(toJSON())).not.toContain('""');
  });
  it("버튼 라벨+onAction이 둘 다 있어야 버튼이 보이고 누르면 호출", () => {
    const onAction = jest.fn();
    const { getByText } = render(<EmptyState title="T" actionLabel="다시 시도" onAction={onAction} />);
    fireEvent.press(getByText("다시 시도"));
    expect(onAction).toHaveBeenCalledTimes(1);
  });
  it("onAction 없이 라벨만이면 버튼 안 보임", () => {
    const { queryByText } = render(<EmptyState title="T" actionLabel="다시 시도" />);
    expect(queryByText("다시 시도")).toBeNull();
  });
  it("아이콘을 바꿀 수 있음", () => {
    const { getByText } = render(<EmptyState title="T" icon="cloud-offline-outline" />);
    expect(getByText("icon:cloud-offline-outline")).toBeTruthy();
  });
  it("compact면 세로로 늘리지 않음(flex 0)", () => {
    const { toJSON } = render(<EmptyState title="T" compact />);
    expect(flat((toJSON() as any).props.style).flex).toBe(0);
  });
});

describe("IconButton", () => {
  it("접근성 이름·역할이 붙고 누르면 호출", () => {
    const onPress = jest.fn();
    const { getByLabelText } = render(<IconButton name="close" label="닫기" onPress={onPress} />);
    const btn = getByLabelText("닫기");
    expect(btn.props.accessibilityRole).toBe("button");
    fireEvent.press(btn);
    expect(onPress).toHaveBeenCalled();
  });
  it("disabled면 호출 안 되고 상태가 disabled", () => {
    const onPress = jest.fn();
    const { getByLabelText } = render(<IconButton name="close" label="닫기" onPress={onPress} disabled />);
    const btn = getByLabelText("닫기");
    fireEvent.press(btn);
    expect(onPress).not.toHaveBeenCalled();
    expect(btn.props.accessibilityState).toEqual(expect.objectContaining({ disabled: true }));
    expect(flat(btn.props.style).opacity).toBe(0.4);
  });
  it("아이콘 이름을 그대로 그림", () => {
    const { getByText } = render(<IconButton name="share-outline" label="공유" />);
    expect(getByText("icon:share-outline")).toBeTruthy();
  });
  it("터치 영역을 사방 8 넓힘", () => {
    const { getByLabelText } = render(<IconButton name="close" label="닫기" />);
    expect(getByLabelText("닫기").props.hitSlop).toEqual({ top: 8, bottom: 8, left: 8, right: 8 });
  });
});

describe("Text", () => {
  it("기본은 Regular 글꼴, 자간 -2.5%(14 → -0.35), 글자 크기 설정 무시", () => {
    const { getByText } = render(<Text>가</Text>);
    const node = getByText("가");
    const s = flat(node.props.style);
    expect(s.fontFamily).toBe("Pretendard-Regular");
    expect(s.letterSpacing).toBe(-0.35);
    expect(s.fontWeight).toBeUndefined();
    expect(node.props.allowFontScaling).toBe(false);
  });
  it("fontWeight 700 → Bold 파일, 600 → SemiBold, 500 → Medium", () => {
    const fam = (w: any) => flat(render(<Text style={{ fontWeight: w }}>x</Text>).getByText("x").props.style).fontFamily;
    expect(fam("700")).toBe("Pretendard-Bold");
    expect(fam("600")).toBe("Pretendard-SemiBold");
    expect(fam("500")).toBe("Pretendard-Medium");
    expect(fam("bold")).toBe("Pretendard-Bold");
  });
  it("letterSpacing을 직접 주면 그 값(0 포함)을 지킴", () => {
    const { getByText } = render(<Text style={{ letterSpacing: 0 }}>x</Text>);
    expect(flat(getByText("x").props.style).letterSpacing).toBe(0);
  });
  it("fontSize 20이면 자간 -0.5", () => {
    const { getByText } = render(<Text style={{ fontSize: 20 }}>x</Text>);
    expect(flat(getByText("x").props.style).letterSpacing).toBe(-0.5);
  });
  it("Pretendard가 아닌 글꼴을 지정하면 손대지 않음", () => {
    const { getByText } = render(<Text style={{ fontFamily: "monospace", fontWeight: "700" }}>x</Text>);
    const s = flat(getByText("x").props.style);
    expect(s.fontFamily).toBe("monospace");
    expect(s.fontWeight).toBe("700");
    expect(s.letterSpacing).toBeUndefined();
  });
  it("allowFontScaling을 직접 넘기면 그 값", () => {
    const { getByText } = render(<Text allowFontScaling>x</Text>);
    expect(getByText("x").props.allowFontScaling).toBe(true);
  });
  it("배열 스타일·스타일 없음도 처리", () => {
    const { getByText } = render(<Text style={[{ fontSize: 10 }, null, { fontWeight: "800" }]}>x</Text>);
    const s = flat(getByText("x").props.style);
    expect(s.fontFamily).toBe("Pretendard-Bold");
    expect(s.letterSpacing).toBe(-0.25);
  });
  it("TextInput도 같은 글꼴 규칙", () => {
    const { getByPlaceholderText } = render(<TextInput placeholder="입력" />);
    const node = getByPlaceholderText("입력");
    expect(flat(node.props.style).fontFamily).toBe("Pretendard-Regular");
    expect(node.props.allowFontScaling).toBe(false);
  });
});

describe("Skeleton", () => {
  it("기본 너비 100%·높이 16, 회색 배경", () => {
    const { toJSON } = render(<Skeleton />);
    const s = flat((toJSON() as any).props.style);
    expect(s.width).toBe("100%");
    expect(s.height).toBe(16);
    expect(s.backgroundColor).toBe(colors.neutral200);
  });
  it("크기·모서리를 넘기면 반영, style이 마지막에 덮음", () => {
    const { toJSON } = render(<Skeleton width={40} height={0} radius={20} style={{ height: 8 }} />);
    const s = flat((toJSON() as any).props.style);
    expect(s.width).toBe(40);
    expect(s.borderRadius).toBe(20);
    expect(s.height).toBe(8);
  });
  it("언마운트하면 깜빡임 반복을 멈춤", () => {
    const stop = jest.fn();
    jest.spyOn(Animated, "loop").mockReturnValue({ start: jest.fn(), stop, reset: jest.fn() } as any);
    const { unmount } = render(<Skeleton />);
    expect(stop).not.toHaveBeenCalled();
    unmount();
    expect(stop).toHaveBeenCalledTimes(1);
    (Animated.loop as jest.Mock).mockRestore();
  });
});

// ---------- 일정 편집 화면 ----------
const day = (id: number, date: string) => ({ id, trip_id: 1, day_number: id, date }) as any;
const sch = (id: number, lat: number | null, lng: number | null, activity = `일정${id}`) =>
  ({ id, activity, latitude: lat, longitude: lng }) as any;
const place = (o: any = {}) => ({ id: 7, name: "센소지", address: "도쿄 아사쿠사", latitude: 35.7, longitude: 139.8, thumbnail_url: null, avg_rating: null, ...o });

const baseProps = (o: any = {}) => ({
  schedulesByDay: [{ day: day(1, "2027-01-05"), schedules: [sch(1, 35, 139), sch(2, null, null)] }],
  currentDayIndex: 0,
  query: "",
  onChangeQuery: jest.fn(),
  onSearch: jest.fn(),
  searchResults: [],
  selectedPlace: null,
  onSelectPlace: jest.fn(),
  onClearSearch: jest.fn(),
  onAddPlace: jest.fn(),
  addingPlace: false,
  mapRef: React.createRef<any>(),
  mapRegion: null,
  onMapLongPress: jest.fn(),
  onReorder: jest.fn(),
  onDelete: jest.fn(),
  onDone: jest.fn(),
  ...o,
});

describe("TripEditScreenView", () => {
  it("Day 헤더와 일정 목록 개수", () => {
    const { getByText, getByTestId } = render(<TripEditScreenView {...baseProps()} />);
    expect(getByText(/^Day 1 \| /)).toBeTruthy();
    expect(getByTestId("sortable").props.children).toBe("count:2|seg:none");
  });
  it("일정이 없는 날(빈 배열)이면 헤더 없이 빈 목록", () => {
    const { queryByText, getByTestId } = render(<TripEditScreenView {...baseProps({ schedulesByDay: [] })} />);
    expect(queryByText(/^Day /)).toBeNull();
    expect(getByTestId("sortable").props.children).toBe("count:0|seg:none");
  });
  it("currentDayIndex가 범위를 넘어도 깨지지 않음", () => {
    const { queryByText, getByTestId } = render(<TripEditScreenView {...baseProps({ currentDayIndex: 5 })} />);
    expect(queryByText(/^Day /)).toBeNull();
    expect(getByTestId("sortable").props.children).toBe("count:0|seg:none");
  });
  it("두 번째 날이면 Day 2", () => {
    const p = baseProps({
      schedulesByDay: [
        { day: day(1, "2027-01-05"), schedules: [] },
        { day: day(2, "2027-01-06"), schedules: [sch(3, 1, 1)] },
      ],
      currentDayIndex: 1,
    });
    const { getByText } = render(<TripEditScreenView {...p} />);
    expect(getByText(/^Day 2 \| /)).toBeTruthy();
  });
  it("날짜 문자열이 비면 Day 뒤가 빈칸", () => {
    const { getByText } = render(<TripEditScreenView {...baseProps({ schedulesByDay: [{ day: day(1, ""), schedules: [] }] })} />);
    expect(getByText("Day 1 | ")).toBeTruthy();
  });
  it("좌표 없는 일정은 지도 번호 핀에서 빠짐", () => {
    const { UNSAFE_queryAllByProps } = render(<TripEditScreenView {...baseProps()} />);
    expect(UNSAFE_queryAllByProps({ title: "일정1", n: 1 }).length).toBeGreaterThan(0);
    expect(UNSAFE_queryAllByProps({ title: "일정2" })).toHaveLength(0);
  });
  it("검색어 입력·제출·돋보기 버튼", () => {
    const p = baseProps();
    const { getByPlaceholderText, getByLabelText } = render(<TripEditScreenView {...p} />);
    const input = getByPlaceholderText("관광지를 검색하세요");
    fireEvent.changeText(input, "센소");
    expect(p.onChangeQuery).toHaveBeenCalledWith("센소");
    fireEvent(input, "submitEditing");
    fireEvent.press(getByLabelText("장소 검색"));
    expect(p.onSearch).toHaveBeenCalledTimes(2);
  });
  it("검색 결과가 없으면 드롭다운 없음, 있으면 이름·주소·별점(소수 1자리)", () => {
    const { queryByText, rerender, getByText } = render(<TripEditScreenView {...baseProps()} />);
    expect(queryByText("센소지")).toBeNull();
    rerender(<TripEditScreenView {...baseProps({ searchResults: [place({ avg_rating: 4 })] })} />);
    expect(getByText("센소지")).toBeTruthy();
    expect(getByText("도쿄 아사쿠사")).toBeTruthy();
    expect(getByText("4.0")).toBeTruthy();
  });
  it("별점이 0이어도 표시(null만 숨김)", () => {
    const { getByText, queryByText, rerender } = render(<TripEditScreenView {...baseProps({ searchResults: [place({ avg_rating: 0 })] })} />);
    expect(getByText("0.0")).toBeTruthy();
    rerender(<TripEditScreenView {...baseProps({ searchResults: [place({ avg_rating: null })] })} />);
    expect(queryByText("0.0")).toBeNull();
    expect(queryByText("icon:star")).toBeNull();
  });
  it("썸네일 없으면 자리 아이콘", () => {
    const { getByText } = render(<TripEditScreenView {...baseProps({ searchResults: [place()] })} />);
    expect(getByText("icon:location-outline")).toBeTruthy();
  });
  it("결과를 누르면 onSelectPlace에 그 장소", () => {
    const p = baseProps({ searchResults: [place()] });
    const { getByText } = render(<TripEditScreenView {...p} />);
    fireEvent.press(getByText("센소지"));
    expect(p.onSelectPlace).toHaveBeenCalledWith(expect.objectContaining({ id: 7 }));
  });
  it("선택 장소 배너: 취소·일정 추가", () => {
    const p = baseProps({ selectedPlace: place() });
    const { getByText } = render(<TripEditScreenView {...p} />);
    fireEvent.press(getByText("취소"));
    fireEvent.press(getByText("일정 추가"));
    expect(p.onClearSearch).toHaveBeenCalled();
    expect(p.onAddPlace).toHaveBeenCalled();
  });
  it("추가 중이면 '일정 추가' 글자가 사라짐(로딩)", () => {
    const { queryByText } = render(<TripEditScreenView {...baseProps({ selectedPlace: place(), addingPlace: true })} />);
    expect(queryByText("일정 추가")).toBeNull();
    expect(queryByText("취소")).toBeTruthy();
  });
  it("선택 장소가 없으면 배너 없음", () => {
    const { queryByText } = render(<TripEditScreenView {...baseProps()} />);
    expect(queryByText("일정 추가")).toBeNull();
  });
  it("편집 완료·뒤로 둘 다 onDone", () => {
    const p = baseProps();
    const { getByText, getByLabelText } = render(<TripEditScreenView {...p} />);
    fireEvent.press(getByText("편집 완료"));
    fireEvent.press(getByLabelText("뒤로"));
    expect(p.onDone).toHaveBeenCalledTimes(2);
  });
  it("segments를 목록에 넘김", () => {
    const { getByTestId } = render(<TripEditScreenView {...baseProps({ segments: [undefined, undefined] })} />);
    expect(getByTestId("sortable").props.children).toBe("count:2|seg:2");
  });
});
