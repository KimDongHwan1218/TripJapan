// 화면 테스트 84차 — 새 여행 만들기 모달(AddTripModal): 단계(도시 → 날짜), 날짜 고르기·요약 줄, 겹친 여행 경고,
// 지난 여행 복사(copyFrom), 완료(createTrip/copyTrip) 성공 → 이동, 실패(401·500·네트워크·한글 메시지) → 토스트,
// 보내는 중 두 번 누르기·취소 막기. 단계 부품(AddTripSteps)은 목으로 props만 받음(달력 대신 날짜 버튼)
import React from "react";
jest.mock("react-native-safe-area-context", () => require("react-native-safe-area-context/jest/mock").default);
jest.mock("@expo/vector-icons", () => {
  const { Text } = jest.requireActual("react-native");
  const Icon = ({ name }: { name: string }) => <Text>{`icon:${name}`}</Text>;
  return new Proxy({}, { get: () => Icon });
});
import { render, screen, fireEvent, act, waitFor } from "@testing-library/react-native";
import AddTripModal from "@/screens/schedules/components/AddTripModal";

const mockNav = { navigate: jest.fn(), goBack: jest.fn() };
jest.mock("@react-navigation/native", () => ({ useNavigation: () => mockNav }));

const mockTrip = { createTrip: jest.fn(), copyTrip: jest.fn(), trips: [] as any[] };
jest.mock("@/contexts/TripContext", () => ({ useTrip: () => mockTrip }));
const mockToast = jest.fn();
jest.mock("@/contexts/ToastContext", () => ({ useToast: () => ({ showToast: mockToast }) }));

// 마지막 DateStep props — marks·minDate·onChangeCity 확인용
let mockDateProps: any = null;
jest.mock("@/screens/schedules/components/AddTripSteps", () => {
  const { Text, Pressable, View } = jest.requireActual("react-native");
  return {
    FlowHeader: ({ step, onCancel }: any) => (
      <View>
        <Text>{`step:${step}`}</Text>
        <Pressable onPress={onCancel}><Text>취소</Text></Pressable>
      </View>
    ),
    CityStep: ({ onPick }: any) => (
      <View>
        <Text>도시 고르기</Text>
        <Pressable onPress={() => onPick("Osaka")}><Text>pick:Osaka</Text></Pressable>
      </View>
    ),
    DateStep: (p: any) => {
      mockDateProps = p;
      return (
        <View>
          <Text>{`title:${p.title}`}</Text>
          <Text>{`sub:${p.sub}`}</Text>
          <Text>{`city:${p.cityLabel}`}</Text>
          {p.onChangeCity ? <Pressable onPress={p.onChangeCity}><Text>변경</Text></Pressable> : null}
          {["2027-01-03", "2027-01-05", "2027-01-08"].map((d) => (
            <Pressable key={d} onPress={() => p.onDayPress(d)}><Text>{`day:${d}`}</Text></Pressable>
          ))}
        </View>
      );
    },
    DateSummary: ({ label }: any) => <Text>{`summary:${label}`}</Text>,
  };
});

const onClose = jest.fn();
const createdTrip = { id: 42, city: "Osaka", start_date: "2027-01-05", end_date: "2027-01-08" };
const copyFrom = { id: 9, city: "Kyoto" as const, start_date: "2026-11-14", end_date: "2026-11-16", placeCount: 4 };
const day = (d: string) => fireEvent.press(screen.getByText(`day:${d}`));
const submit = () => fireEvent.press(screen.getByTestId("trip-create-submit"));
const deferred = <T,>() => {
  let resolve!: (v: T) => void;
  let reject!: (e: any) => void;
  const promise = new Promise<T>((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
};

let errSpy: jest.SpyInstance;
beforeEach(() => {
  jest.clearAllMocks();
  mockTrip.trips = [];
  mockDateProps = null;
  errSpy = jest.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => errSpy.mockRestore());

describe("단계", () => {
  test("도시 없이 열면 1단계(도시 고르기), 날짜 단계는 안 보임", () => {
    render(<AddTripModal visible onClose={onClose} />);
    expect(screen.getByText("step:1")).toBeTruthy();
    expect(screen.getByText("도시 고르기")).toBeTruthy();
    expect(screen.queryByTestId("trip-create-submit")).toBeNull();
  });

  test("도시를 고르면 2단계 — 제목·도시 이름(한글)·기본 설명", () => {
    render(<AddTripModal visible onClose={onClose} />);
    fireEvent.press(screen.getByText("pick:Osaka"));
    expect(screen.getByText("step:2")).toBeTruthy();
    expect(screen.getByText("title:언제 가나요?")).toBeTruthy();
    expect(screen.getByText("city:오사카")).toBeTruthy();
    expect(screen.getByText("sub:날짜는 나중에 바꿀 수 있어요")).toBeTruthy();
  });

  test("initialCity가 있으면 바로 2단계", () => {
    render(<AddTripModal visible onClose={onClose} initialCity="Tokyo" />);
    expect(screen.getByText("step:2")).toBeTruthy();
    expect(screen.getByText("city:도쿄")).toBeTruthy();
  });

  test("닫힌 채(visible=false)로는 initialCity가 있어도 단계를 바꾸지 않음 → 열리면 2단계", () => {
    const { rerender } = render(<AddTripModal visible={false} onClose={onClose} initialCity="Kobe" />);
    rerender(<AddTripModal visible onClose={onClose} initialCity="Kobe" />);
    expect(screen.getByText("step:2")).toBeTruthy();
    expect(screen.getByText("city:고베")).toBeTruthy();
  });

  test("'변경'은 도시 목록(1단계)으로", () => {
    render(<AddTripModal visible onClose={onClose} initialCity="Tokyo" />);
    fireEvent.press(screen.getByText("변경"));
    expect(screen.getByText("step:1")).toBeTruthy();
  });

  test("minDate는 오늘(YYYY-MM-DD)", () => {
    render(<AddTripModal visible onClose={onClose} initialCity="Tokyo" />);
    expect(mockDateProps.minDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  test("'취소' → onClose(false), 상태 초기화(다시 열면 1단계)", () => {
    const { rerender } = render(<AddTripModal visible onClose={onClose} />);
    fireEvent.press(screen.getByText("pick:Osaka"));
    fireEvent.press(screen.getByText("취소"));
    expect(onClose).toHaveBeenCalledWith(false);
    rerender(<AddTripModal visible onClose={onClose} />);
    expect(screen.getByText("step:1")).toBeTruthy();
  });
});

describe("날짜 고르기·요약 줄", () => {
  test("처음엔 '가는 날을 골라 주세요', 완료 버튼은 비활성", () => {
    render(<AddTripModal visible onClose={onClose} initialCity="Osaka" />);
    expect(screen.getByText("summary:가는 날을 골라 주세요")).toBeTruthy();
    expect(screen.getByTestId("trip-create-submit")).toBeDisabled();
  });

  test("가는 날만 → '1.5(화) – 오는 날 고르기', 아직 비활성", () => {
    render(<AddTripModal visible onClose={onClose} initialCity="Osaka" />);
    day("2027-01-05");
    expect(screen.getByText("summary:1.5(화) – 오는 날 고르기 · 당일치기면 한 번 더")).toBeTruthy();
    expect(screen.getByTestId("trip-create-submit")).toBeDisabled();
  });

  test("오는 날까지 → '3박 4일', 활성", () => {
    render(<AddTripModal visible onClose={onClose} initialCity="Osaka" />);
    day("2027-01-05");
    day("2027-01-08");
    expect(screen.getByText("summary:1.5(화) – 1.8(금) · 3박 4일")).toBeTruthy();
    expect(screen.getByTestId("trip-create-submit")).not.toBeDisabled();
  });

  test("같은 날 두 번 → 당일치기", () => {
    render(<AddTripModal visible onClose={onClose} initialCity="Osaka" />);
    day("2027-01-05");
    day("2027-01-05");
    expect(screen.getByText("summary:1.5(화) · 당일치기")).toBeTruthy();
  });

  test("가는 날보다 앞 날짜를 누르면 가는 날이 바뀜(오는 날은 아직)", () => {
    render(<AddTripModal visible onClose={onClose} initialCity="Osaka" />);
    day("2027-01-05");
    day("2027-01-03");
    expect(screen.getByText("summary:1.3(일) – 오는 날 고르기 · 당일치기면 한 번 더")).toBeTruthy();
  });

  test("기간을 다 고른 뒤 다시 누르면 새 가는 날부터", () => {
    render(<AddTripModal visible onClose={onClose} initialCity="Osaka" />);
    day("2027-01-03");
    day("2027-01-05");
    day("2027-01-08");
    expect(screen.getByText("summary:1.8(금) – 오는 날 고르기 · 당일치기면 한 번 더")).toBeTruthy();
  });

  test("달력 표시(marks): 시작·중간·끝", () => {
    render(<AddTripModal visible onClose={onClose} initialCity="Osaka" />);
    day("2027-01-05");
    day("2027-01-08");
    const m = mockDateProps.marks;
    expect(Object.keys(m)).toEqual(["2027-01-05", "2027-01-06", "2027-01-07", "2027-01-08"]);
    expect(m["2027-01-05"].startingDay).toBe(true);
    expect(m["2027-01-08"].endingDay).toBe(true);
    expect(m["2027-01-06"].startingDay).toBeUndefined();
  });

  test("marks: 가는 날만이면 그 하루가 시작이자 끝, 아무것도 안 골랐으면 빈 객체", () => {
    render(<AddTripModal visible onClose={onClose} initialCity="Osaka" />);
    expect(mockDateProps.marks).toEqual({});
    day("2027-01-05");
    expect(mockDateProps.marks["2027-01-05"]).toMatchObject({ startingDay: true, endingDay: true });
  });

  test("이미 있는 여행과 겹치면 설명 줄이 경고로 바뀜", () => {
    mockTrip.trips = [{ id: 1, city: "Tokyo", start_date: "2027-01-07", end_date: "2027-01-10" }];
    render(<AddTripModal visible onClose={onClose} initialCity="Osaka" />);
    day("2027-01-05");
    day("2027-01-08");
    expect(screen.getByText("sub:이 기간에 이미 도쿄 여행(1월 7일(목)~1월 10일(일))이 있어요")).toBeTruthy();
  });

  test("겹치지 않는 여행은 경고 없음", () => {
    mockTrip.trips = [{ id: 1, city: "Tokyo", start_date: "2027-02-01", end_date: "2027-02-03" }];
    render(<AddTripModal visible onClose={onClose} initialCity="Osaka" />);
    day("2027-01-05");
    day("2027-01-08");
    expect(screen.getByText("sub:날짜는 나중에 바꿀 수 있어요")).toBeTruthy();
  });
});

describe("지난 여행 복사(copyFrom)", () => {
  test("바로 2단계, 도시는 copyFrom 것, 제목·설명(장소 수), '변경' 없음", () => {
    render(<AddTripModal visible onClose={onClose} initialCity="Osaka" copyFrom={copyFrom} />);
    expect(screen.getByText("step:2")).toBeTruthy();
    expect(screen.getByText("city:교토")).toBeTruthy();
    expect(screen.getByText("title:언제 다시 가나요?")).toBeTruthy();
    expect(screen.getByText("sub:지난 일정 그대로(장소 4곳) · 가는 날만 고르면 돼요")).toBeTruthy();
    expect(screen.queryByText("변경")).toBeNull();
    expect(mockDateProps.onChangeCity).toBeUndefined();
  });

  test("가는 날 한 번이면 같은 일수(3일)로 끝날이 정해짐", () => {
    render(<AddTripModal visible onClose={onClose} copyFrom={copyFrom} />);
    day("2027-01-05");
    expect(screen.getByText("summary:1.5(화) – 1.7(목) · 2박 3일")).toBeTruthy();
    expect(screen.getByTestId("trip-create-submit")).not.toBeDisabled();
  });

  test("완료 → copyTrip(id, 가는 날), createTrip은 안 부름, 이동", async () => {
    mockTrip.copyTrip.mockResolvedValue({ id: 50, city: "Kyoto", start_date: "2027-01-05", end_date: "2027-01-07" });
    render(<AddTripModal visible onClose={onClose} copyFrom={copyFrom} />);
    day("2027-01-05");
    submit();
    await waitFor(() => expect(onClose).toHaveBeenCalledWith(true));
    expect(mockTrip.copyTrip).toHaveBeenCalledWith(9, "2027-01-05");
    expect(mockTrip.createTrip).not.toHaveBeenCalled();
    expect(mockNav.navigate).toHaveBeenCalledWith("SchedulingScreen", { id: 50, title: "Kyoto", start_date: "2027-01-05", end_date: "2027-01-07" });
  });

  test("복사 중 하루짜리 여행이면 당일치기", () => {
    render(<AddTripModal visible onClose={onClose} copyFrom={{ ...copyFrom, end_date: "2026-11-14" }} />);
    day("2027-01-05");
    expect(screen.getByText("summary:1.5(화) · 당일치기")).toBeTruthy();
  });
});

describe("완료(createTrip)", () => {
  const pickRange = () => {
    render(<AddTripModal visible onClose={onClose} initialCity="Osaka" />);
    day("2027-01-05");
    day("2027-01-08");
  };

  test("성공(200) → createTrip(도시·기간), onClose(true), 일정 화면으로 이동", async () => {
    mockTrip.createTrip.mockResolvedValue(createdTrip);
    pickRange();
    submit();
    await waitFor(() => expect(mockNav.navigate).toHaveBeenCalled());
    expect(mockTrip.createTrip).toHaveBeenCalledWith({ city: "Osaka", start_date: "2027-01-05", end_date: "2027-01-08" });
    expect(onClose).toHaveBeenCalledWith(true);
    expect(mockNav.navigate).toHaveBeenCalledWith("SchedulingScreen", { id: 42, title: "Osaka", start_date: "2027-01-05", end_date: "2027-01-08" });
    expect(mockToast).not.toHaveBeenCalled();
  });

  test("401(axios 영어 메시지) → 한글 기본 문구 토스트, 닫지 않음", async () => {
    mockTrip.createTrip.mockRejectedValue(Object.assign(new Error("Request failed with status code 401"), { response: { status: 401, data: {} } }));
    pickRange();
    submit();
    await waitFor(() => expect(mockToast).toHaveBeenCalledWith("여행 생성에 실패했어요. 잠시 후 다시 시도해주세요.", "error"));
    expect(onClose).not.toHaveBeenCalled();
    expect(mockNav.navigate).not.toHaveBeenCalled();
  });

  test("500 + 서버 한글 message → 그 문구 그대로", async () => {
    mockTrip.createTrip.mockRejectedValue(Object.assign(new Error("Request failed with status code 500"), { response: { status: 500, data: { message: "서버가 잠시 아파요" } } }));
    pickRange();
    submit();
    await waitFor(() => expect(mockToast).toHaveBeenCalledWith("서버가 잠시 아파요", "error"));
  });

  test("500 + 서버 영어 message → 기본 문구(영어를 보여 주지 않음)", async () => {
    mockTrip.createTrip.mockRejectedValue({ response: { status: 500, data: { message: "Internal Server Error" } } });
    pickRange();
    submit();
    await waitFor(() => expect(mockToast).toHaveBeenCalledWith("여행 생성에 실패했어요. 잠시 후 다시 시도해주세요.", "error"));
  });

  test("네트워크 오류('Network request failed') → 기본 문구", async () => {
    mockTrip.createTrip.mockRejectedValue(new TypeError("Network request failed"));
    pickRange();
    submit();
    await waitFor(() => expect(mockToast).toHaveBeenCalledWith("여행 생성에 실패했어요. 잠시 후 다시 시도해주세요.", "error"));
  });

  test("message 없는 한글 Error(컨텍스트가 던진 안내) → 그 문구", async () => {
    mockTrip.createTrip.mockRejectedValue(new Error("로그인이 필요해요"));
    pickRange();
    submit();
    await waitFor(() => expect(mockToast).toHaveBeenCalledWith("로그인이 필요해요", "error"));
  });

  test("실패 뒤 다시 누르면 다시 요청(재시도) → 성공", async () => {
    mockTrip.createTrip.mockRejectedValueOnce(new Error("x")).mockResolvedValueOnce(createdTrip);
    pickRange();
    submit();
    await waitFor(() => expect(mockToast).toHaveBeenCalledTimes(1));
    submit();
    await waitFor(() => expect(onClose).toHaveBeenCalledWith(true));
    expect(mockTrip.createTrip).toHaveBeenCalledTimes(2);
  });

  test("보내는 중 두 번 눌러도 한 번만 요청", async () => {
    const d = deferred<any>();
    mockTrip.createTrip.mockReturnValue(d.promise);
    pickRange();
    submit();
    submit();
    expect(mockTrip.createTrip).toHaveBeenCalledTimes(1);
    await act(async () => d.resolve(createdTrip));
    expect(onClose).toHaveBeenCalledWith(true);
  });

  test("보내는 중 '취소' → 닫지 않고 기다려 달라는 안내", async () => {
    const d = deferred<any>();
    mockTrip.createTrip.mockReturnValue(d.promise);
    pickRange();
    submit();
    fireEvent.press(screen.getByText("취소"));
    expect(mockToast).toHaveBeenCalledWith("여행을 만드는 중이에요. 잠시만 기다려 주세요.", "info");
    expect(onClose).not.toHaveBeenCalled();
    await act(async () => d.resolve(createdTrip));
  });

  test("보내는 중엔 버튼이 로딩(비활성), 끝나면 풀림(실패 시)", async () => {
    const d = deferred<any>();
    mockTrip.createTrip.mockReturnValue(d.promise);
    pickRange();
    submit();
    await waitFor(() => expect(screen.getByTestId("trip-create-submit")).toBeDisabled());
    await act(async () => d.reject(new Error("x")));
    expect(screen.getByTestId("trip-create-submit")).not.toBeDisabled();
  });

  test("오는 날을 안 고르면 눌러도 요청 없음", () => {
    render(<AddTripModal visible onClose={onClose} initialCity="Osaka" />);
    day("2027-01-05");
    submit();
    expect(mockTrip.createTrip).not.toHaveBeenCalled();
  });
});
