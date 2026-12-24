// 여행 만들기 모달(screens/schedules/components/AddTripModal) — 도시 → 날짜 → 완료 흐름, 요약 줄, 만들기 중복·취소 막기,
// 실패 토스트, 지난 여행 복사, 같은 기간 경고, 하드웨어 뒤로. 2026-12-24 오토파일럿(tests-screens-26). 공통 목은 __tests__/jest.setup.tsx
import React from "react";
import { Modal } from "react-native";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { CITY_META } from "@/constants/cities";

// 달력: 날짜 버튼 몇 개 + 칠해진 날짜 수(markedDates)·minDate를 글자로
jest.mock("react-native-calendars", () => {
  const { Pressable, Text, View } = jest.requireActual("react-native");
  const DAYS = ["2027-01-03", "2027-01-05", "2027-01-08"];
  return {
    Calendar: (p: { minDate: string; markedDates: Record<string, unknown>; onDayPress: (d: { dateString: string }) => void }) => (
      <View>
        <Text>{`marks:${Object.keys(p.markedDates).length}`}</Text>
        <Text>{`min:${p.minDate}`}</Text>
        {DAYS.map((d) => (
          <Pressable key={d} onPress={() => p.onDayPress({ dateString: d })}>
            <Text>{`day:${d}`}</Text>
          </Pressable>
        ))}
      </View>
    ),
  };
});

const mockNavigate = jest.fn();
jest.mock("@react-navigation/native", () => ({ useNavigation: () => ({ navigate: mockNavigate }) }));

const mockCreateTrip = jest.fn();
const mockCopyTrip = jest.fn();
let mockTrips: { id: number; city: string; start_date: string; end_date: string }[] = [];
jest.mock("@/contexts/TripContext", () => ({
  useTrip: () => ({ createTrip: mockCreateTrip, copyTrip: mockCopyTrip, trips: mockTrips }),
}));
const mockShowToast = jest.fn();
jest.mock("@/contexts/ToastContext", () => ({ useToast: () => ({ showToast: mockShowToast }) }));

import AddTripModal from "@/screens/schedules/components/AddTripModal";

const KYOTO = CITY_META.Kyoto.label.ko;
const pressDay = (d: string) => fireEvent.press(screen.getByText(`day:${d}`));
const submit = () => fireEvent.press(screen.getByTestId("trip-create-submit"));

beforeEach(() => {
  jest.clearAllMocks();
  mockTrips = [];
  jest.spyOn(console, "error").mockImplementation(() => {});
});

describe("AddTripModal 흐름", () => {
  it("visible=false면 아무것도 그리지 않음", () => {
    render(<AddTripModal visible={false} onClose={jest.fn()} />);
    expect(screen.queryByText("어디로 떠나세요?")).toBeNull();
  });

  it("도시를 고르면 날짜 단계로 — 질문·도시 줄·처음 요약 줄", () => {
    render(<AddTripModal visible onClose={jest.fn()} />);
    expect(screen.getByText("어디로 떠나세요?")).toBeTruthy();
    fireEvent.press(screen.getByText(KYOTO));
    expect(screen.getByText("언제 가나요?")).toBeTruthy();
    expect(screen.getByText(KYOTO)).toBeTruthy();
    expect(screen.getByText("날짜는 나중에 바꿀 수 있어요")).toBeTruthy();
    expect(screen.getByText("가는 날을 골라 주세요")).toBeTruthy();
    expect(screen.getByText("marks:0")).toBeTruthy();
  });

  it("initialCity가 있으면 도시 단계를 건너뜀", () => {
    render(<AddTripModal visible onClose={jest.fn()} initialCity="Kyoto" />);
    expect(screen.queryByText("어디로 떠나세요?")).toBeNull();
    expect(screen.getByText("언제 가나요?")).toBeTruthy();
  });

  it("날짜를 안 고르면 '완료'를 눌러도 만들지 않음", () => {
    render(<AddTripModal visible onClose={jest.fn()} initialCity="Kyoto" />);
    submit();
    pressDay("2027-01-05");
    submit();
    expect(mockCreateTrip).not.toHaveBeenCalled();
  });

  it("가는 날 → 오는 날 순으로 요약 줄이 바뀌고 기간 전체가 칠해짐", () => {
    render(<AddTripModal visible onClose={jest.fn()} initialCity="Kyoto" />);
    pressDay("2027-01-05");
    expect(screen.getByText("1.5(화) – 오는 날 고르기 · 당일치기면 한 번 더")).toBeTruthy();
    expect(screen.getByText("marks:1")).toBeTruthy();
    pressDay("2027-01-08");
    expect(screen.getByText("1.5(화) – 1.8(금) · 3박 4일")).toBeTruthy();
    expect(screen.getByText("marks:4")).toBeTruthy();
  });

  it("같은 날을 두 번 누르면 당일치기", () => {
    render(<AddTripModal visible onClose={jest.fn()} initialCity="Kyoto" />);
    pressDay("2027-01-05");
    pressDay("2027-01-05");
    expect(screen.getByText("1.5(화) · 당일치기")).toBeTruthy();
  });

  it("가는 날보다 앞 날을 누르면 가는 날을 다시 고름", () => {
    render(<AddTripModal visible onClose={jest.fn()} initialCity="Kyoto" />);
    pressDay("2027-01-05");
    pressDay("2027-01-03");
    expect(screen.getByText("1.3(일) – 오는 날 고르기 · 당일치기면 한 번 더")).toBeTruthy();
  });

  it("기간을 다 고른 뒤 또 누르면 새 가는 날부터", () => {
    render(<AddTripModal visible onClose={jest.fn()} initialCity="Kyoto" />);
    pressDay("2027-01-03");
    pressDay("2027-01-05");
    pressDay("2027-01-08");
    expect(screen.getByText("1.8(금) – 오는 날 고르기 · 당일치기면 한 번 더")).toBeTruthy();
  });

  it("'변경'을 누르면 도시 목록으로 돌아감", () => {
    render(<AddTripModal visible onClose={jest.fn()} />);
    fireEvent.press(screen.getByText(KYOTO));
    fireEvent.press(screen.getByTestId("trip-create-change-city"));
    expect(screen.getByText("어디로 떠나세요?")).toBeTruthy();
  });

  it("'취소'는 흐름 전체를 닫음(만든 게 아님)", () => {
    const onClose = jest.fn();
    render(<AddTripModal visible onClose={onClose} initialCity="Kyoto" />);
    fireEvent.press(screen.getByText("취소"));
    expect(onClose).toHaveBeenCalledWith(false);
  });

  it("하드웨어 뒤로: 직접 고른 도시면 도시 단계로, 앞 화면에서 골라 왔으면 닫음", () => {
    const onClose = jest.fn();
    const { unmount } = render(<AddTripModal visible onClose={onClose} />);
    fireEvent.press(screen.getByText(KYOTO));
    act(() => screen.UNSAFE_getByType(Modal).props.onRequestClose());
    expect(screen.getByText("어디로 떠나세요?")).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();
    unmount();

    render(<AddTripModal visible onClose={onClose} initialCity="Kyoto" />);
    act(() => screen.UNSAFE_getByType(Modal).props.onRequestClose());
    expect(onClose).toHaveBeenCalledWith(false);
  });
});

describe("AddTripModal 만들기", () => {
  it("성공하면 createTrip(도시·기간) → onClose(true) → 새 여행 일정 화면으로", async () => {
    mockCreateTrip.mockResolvedValue({ id: 42, city: "Kyoto", start_date: "2027-01-05", end_date: "2027-01-08" });
    const onClose = jest.fn();
    render(<AddTripModal visible onClose={onClose} initialCity="Kyoto" />);
    pressDay("2027-01-05");
    pressDay("2027-01-08");
    await act(async () => submit());
    expect(mockCreateTrip).toHaveBeenCalledWith({ city: "Kyoto", start_date: "2027-01-05", end_date: "2027-01-08" });
    expect(onClose).toHaveBeenCalledWith(true);
    expect(mockNavigate).toHaveBeenCalledWith("SchedulingScreen", { id: 42, title: "Kyoto", start_date: "2027-01-05", end_date: "2027-01-08" });
  });

  it("서버가 한글 message를 주면 그 문구로 오류 토스트, 창은 그대로", async () => {
    mockCreateTrip.mockRejectedValue({ response: { data: { message: "이미 같은 기간에 여행이 있어요" } } });
    const onClose = jest.fn();
    render(<AddTripModal visible onClose={onClose} initialCity="Kyoto" />);
    pressDay("2027-01-05");
    pressDay("2027-01-08");
    await act(async () => submit());
    expect(mockShowToast).toHaveBeenCalledWith("이미 같은 기간에 여행이 있어요", "error");
    expect(onClose).not.toHaveBeenCalled();
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it("영어 오류(axios 기본 문구)면 한글 기본 문구로", async () => {
    mockCreateTrip.mockRejectedValue(new Error("Request failed with status code 404"));
    render(<AddTripModal visible onClose={jest.fn()} initialCity="Kyoto" />);
    pressDay("2027-01-05");
    pressDay("2027-01-05");
    await act(async () => submit());
    expect(mockShowToast).toHaveBeenCalledWith("여행 생성에 실패했어요. 잠시 후 다시 시도해주세요.", "error");
  });

  it("실패 뒤 다시 누르면 다시 보냄(보내는 중 잠금이 풀림)", async () => {
    mockCreateTrip.mockRejectedValueOnce(new Error("Network request failed"));
    mockCreateTrip.mockResolvedValueOnce({ id: 1, city: "Kyoto", start_date: "2027-01-05", end_date: "2027-01-05" });
    render(<AddTripModal visible onClose={jest.fn()} initialCity="Kyoto" />);
    pressDay("2027-01-05");
    pressDay("2027-01-05");
    await act(async () => submit());
    await act(async () => submit());
    expect(mockCreateTrip).toHaveBeenCalledTimes(2);
    expect(mockNavigate).toHaveBeenCalledTimes(1);
  });

  it("보내는 중 두 번 눌러도 한 번만 만들고, '취소'는 기다려 달라는 안내만", async () => {
    let resolve!: (v: unknown) => void;
    mockCreateTrip.mockReturnValue(new Promise((r) => (resolve = r)));
    const onClose = jest.fn();
    render(<AddTripModal visible onClose={onClose} initialCity="Kyoto" />);
    pressDay("2027-01-05");
    pressDay("2027-01-08");
    act(() => {
      submit();
      submit();
    });
    expect(mockCreateTrip).toHaveBeenCalledTimes(1);
    fireEvent.press(screen.getByText("취소"));
    expect(mockShowToast).toHaveBeenCalledWith("여행을 만드는 중이에요. 잠시만 기다려 주세요.", "info");
    expect(onClose).not.toHaveBeenCalled();
    await act(async () => resolve({ id: 7, city: "Kyoto", start_date: "2027-01-05", end_date: "2027-01-08" }));
    expect(onClose).toHaveBeenCalledWith(true);
  });
});

describe("AddTripModal 지난 여행 복사·같은 기간", () => {
  const copyFrom = { id: 9, city: "Osaka" as const, start_date: "2026-05-01", end_date: "2026-05-03", placeCount: 7 };

  it("복사: 질문·설명이 바뀌고 '변경'이 없으며 가는 날 하나로 기간이 정해짐", () => {
    render(<AddTripModal visible onClose={jest.fn()} copyFrom={copyFrom} />);
    expect(screen.getByText("언제 다시 가나요?")).toBeTruthy();
    expect(screen.getByText("지난 일정 그대로(장소 7곳) · 가는 날만 고르면 돼요")).toBeTruthy();
    expect(screen.getByText(CITY_META.Osaka.label.ko)).toBeTruthy();
    expect(screen.queryByTestId("trip-create-change-city")).toBeNull();
    pressDay("2027-01-05");
    expect(screen.getByText("1.5(화) – 1.7(목) · 2박 3일")).toBeTruthy();
  });

  it("복사로 완료하면 copyTrip(원래 id, 가는 날)", async () => {
    mockCopyTrip.mockResolvedValue({ id: 10, city: "Osaka", start_date: "2027-01-05", end_date: "2027-01-07" });
    const onClose = jest.fn();
    render(<AddTripModal visible onClose={onClose} copyFrom={copyFrom} />);
    pressDay("2027-01-05");
    await act(async () => submit());
    expect(mockCopyTrip).toHaveBeenCalledWith(9, "2027-01-05");
    expect(mockCreateTrip).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledWith(true);
  });

  it("고른 기간에 이미 여행이 있으면 설명 줄이 그 여행을 알려 줌", () => {
    mockTrips = [{ id: 3, city: "Osaka", start_date: "2027-01-04", end_date: "2027-01-06" }];
    render(<AddTripModal visible onClose={jest.fn()} initialCity="Kyoto" />);
    expect(screen.getByText("날짜는 나중에 바꿀 수 있어요")).toBeTruthy();
    pressDay("2027-01-05");
    expect(screen.getByText(`이 기간에 이미 ${CITY_META.Osaka.label.ko} 여행(1월 4일(월)~1월 6일(수))이 있어요`)).toBeTruthy();
  });

  it("겹치지 않는 여행은 경고하지 않음", () => {
    mockTrips = [{ id: 3, city: "Osaka", start_date: "2027-01-06", end_date: "2027-01-07" }];
    render(<AddTripModal visible onClose={jest.fn()} initialCity="Kyoto" />);
    pressDay("2027-01-03");
    pressDay("2027-01-05");
    expect(screen.getByText("날짜는 나중에 바꿀 수 있어요")).toBeTruthy();
  });
});
