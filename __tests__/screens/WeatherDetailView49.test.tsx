// 날씨 상세 화면 순수 UI(screens/home/WeatherDetailScreen.view) — 읽는 중·실패, 기간 줄, 날짜 줄(오늘·요일·강수),
// 예보 없는 날 안내, 지금 기온, 다른 도시 칩. 2026-12-25 오토파일럿(tests-screens-49)
import React from "react";
import { render, fireEvent, screen } from "@testing-library/react-native";
import WeatherDetailView from "@/screens/home/WeatherDetailScreen.view";
import type { DayWeather } from "@/domain/weather";

jest.mock("@react-navigation/native", () => ({ useNavigation: () => ({ navigate: jest.fn(), goBack: jest.fn() }) }));

const day = (date: string, over: Partial<DayWeather> = {}): DayWeather => ({ date, code: 0, minTemp: 3, maxTemp: 11, rainProb: 10, ...over });

const base = (over: Partial<React.ComponentProps<typeof WeatherDetailView>> = {}): React.ComponentProps<typeof WeatherDetailView> => ({
  city: "도쿄",
  loading: false,
  failed: false,
  onRetry: jest.fn(),
  range: null,
  onTrip: false,
  missing: 0,
  rows: [day("2026-12-25"), day("2026-12-26", { code: 61, rainProb: 70 }), day("2026-12-27", { rainProb: null })],
  todayStr: "2026-12-25",
  now: { temp: 7, code: 1 },
  today: day("2026-12-25"),
  cities: ["도쿄", "오사카"],
  onSelectCity: jest.fn(),
  ...over,
});

test("읽는 중: 제목·도시 칩은 있고 날짜 줄·실패 안내 없음", () => {
  render(<WeatherDetailView {...base({ loading: true })} />);
  expect(screen.getByText("도쿄 날씨")).toBeTruthy();
  expect(screen.getByText("다른 도시")).toBeTruthy();
  expect(screen.queryByText("12.25")).toBeNull();
  expect(screen.queryByText("날씨를 불러오지 못했어요.")).toBeNull();
});

test("실패: 안내 + 누르면 onRetry", () => {
  const onRetry = jest.fn();
  render(<WeatherDetailView {...base({ failed: true, onRetry })} />);
  expect(screen.getByText("날씨를 불러오지 못했어요.")).toBeTruthy();
  fireEvent.press(screen.getByLabelText("날씨 다시 불러오기"));
  expect(onRetry).toHaveBeenCalledTimes(1);
});

test("현재 동작 고정: 읽는 중이면서 실패면 빙글이만(실패 안내 없음)", () => {
  render(<WeatherDetailView {...base({ loading: true, failed: true })} />);
  expect(screen.queryByLabelText("날씨 다시 불러오기")).toBeNull();
});

test("여행 없음: 받은 날짜 범위 + '오늘부터', 안내 없음", () => {
  render(<WeatherDetailView {...base()} />);
  expect(screen.getByText("12.25 – 12.27")).toBeTruthy();
  expect(screen.getByText("오늘부터")).toBeTruthy();
  expect(screen.queryByText(/예보/)).toBeNull();
});

test("날짜 줄: 오늘은 '오늘', 다른 날은 요일, 강수 없으면 빈 칸, 기온 최저/최고", () => {
  render(<WeatherDetailView {...base()} />);
  expect(screen.getByText("오늘")).toBeTruthy();
  expect(screen.getByText("토")).toBeTruthy(); // 2026-12-26
  expect(screen.getByText("일")).toBeTruthy(); // 2026-12-27
  expect(screen.getByText("강수 70%")).toBeTruthy();
  expect(screen.getByText("강수 10%")).toBeTruthy();
  expect(screen.getAllByText("11°").length).toBeGreaterThanOrEqual(3);
});

test("강수 60% 이상인 날만 파랑 굵게(60 경계 포함)", () => {
  render(<WeatherDetailView {...base({ rows: [day("2026-12-25", { rainProb: 60 }), day("2026-12-26", { rainProb: 59 })] })} />);
  const color = (t: string) => [screen.getByText(t).props.style].flat(Infinity).reduce((c: string | undefined, x: any) => x?.color ?? c, undefined);
  expect(color("강수 60%")).not.toBe(color("강수 59%"));
});

test("여행 중 예보 있음: 여행 기간 + '내 여행 날짜', 남은 날 안내", () => {
  render(<WeatherDetailView {...base({ onTrip: true, range: { start: "2026-12-25", end: "2026-12-31" }, missing: 3 })} />);
  expect(screen.getByText("12.25 – 12.31")).toBeTruthy();
  expect(screen.getByText("내 여행 날짜")).toBeTruthy();
  expect(screen.getByText("남은 3일은 아직 예보가 없어요.")).toBeTruthy();
});

test("당일치기면 날짜 한 번만", () => {
  render(<WeatherDetailView {...base({ onTrip: true, range: { start: "2026-12-25", end: "2026-12-25" } })} />);
  expect(screen.getAllByText("12.25")).toHaveLength(2); // 기간 줄 + 날짜 줄
  expect(screen.queryByText("12.25 – 12.25")).toBeNull();
});

test("여행은 있는데 예보 밖이면 '2주 전부터' 안내", () => {
  render(<WeatherDetailView {...base({ range: { start: "2027-02-01", end: "2027-02-05" } })} />);
  expect(screen.getByText("여행 날짜(2.1 – 2.5) 예보는 2주 전부터 나와요.")).toBeTruthy();
});

test("지금: 큰 기온 + 상태·오늘 최저 최고", () => {
  render(<WeatherDetailView {...base()} />);
  expect(screen.getByText("7°")).toBeTruthy();
  expect(screen.getByText("구름 조금 · 최저 3° 최고 11°")).toBeTruthy();
});

test("지금 값이 없으면 오늘 코드로 상태 + 최저·최고 한 줄", () => {
  render(<WeatherDetailView {...base({ now: null, today: day("2026-12-25", { code: 71, minTemp: null }) })} />);
  expect(screen.getByText("눈 · 최저 — 최고 11°")).toBeTruthy();
});

test("현재 동작 고정: 날짜 줄이 0개면 기간이 빈 글자, 목록 없음", () => {
  render(<WeatherDetailView {...base({ rows: [] })} />);
  expect(screen.getByText("오늘부터")).toBeTruthy();
  expect(screen.queryByText(/강수/)).toBeNull();
});

test("다른 도시 칩: 누르면 그 도시, 지금 도시도 다시 부름", () => {
  const onSelectCity = jest.fn();
  render(<WeatherDetailView {...base({ onSelectCity })} />);
  fireEvent.press(screen.getByText("오사카"));
  fireEvent.press(screen.getAllByText("도쿄").slice(-1)[0]);
  expect(onSelectCity.mock.calls).toEqual([["오사카"], ["도쿄"]]);
});
