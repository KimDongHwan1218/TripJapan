// 일정 지도(ScheduleMap) — GPS는 내 위치가 첫 화면 중심이 될 때만 켬(code-review.md 니루톡·일정 4). 지도는 jest.setup의 목
import React from "react";
import { render, act } from "@testing-library/react-native";
import ScheduleMap from "@/screens/schedules/components/ScheduleMap";

const mockGetPos = jest.fn(async () => ({ coords: { latitude: 35, longitude: 139 } }));
const mockAsk = jest.fn(async () => ({ status: "granted" }));
jest.mock("expo-location", () => ({
  requestForegroundPermissionsAsync: () => mockAsk(),
  getCurrentPositionAsync: () => mockGetPos(),
  Accuracy: { Balanced: 3 },
}));

const sched = (id: number, lat: number | null) =>
  ({ id, activity: `곳 ${id}`, latitude: lat, longitude: lat == null ? null : 139.7 } as any);

beforeEach(() => jest.clearAllMocks());

async function flush() {
  await act(async () => {});
}

test("도시를 넘기면 권한은 묻되 GPS는 켜지 않음(일정 탭·지난 여행)", async () => {
  render(<ScheduleMap schedules={[]} city="Kyoto" />);
  await flush();
  expect(mockAsk).toHaveBeenCalledTimes(1);
  expect(mockGetPos).not.toHaveBeenCalled();
});

test("좌표 있는 일정이 있으면 GPS를 켜지 않음", async () => {
  render(<ScheduleMap schedules={[sched(1, 35.6)]} />);
  await flush();
  expect(mockGetPos).not.toHaveBeenCalled();
});

test("일정 좌표도 도시도 없으면 내 위치를 중심으로 받으려고 GPS 한 번", async () => {
  render(<ScheduleMap schedules={[sched(1, null)]} />);
  await flush();
  expect(mockGetPos).toHaveBeenCalledTimes(1);
});

test("권한을 거절하면 GPS 안 켬", async () => {
  mockAsk.mockResolvedValueOnce({ status: "denied" });
  render(<ScheduleMap schedules={[]} />);
  await flush();
  expect(mockGetPos).not.toHaveBeenCalled();
});
