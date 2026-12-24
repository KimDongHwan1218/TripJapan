// 일정 탭 빈 화면(screens/schedules/components/ScheduleViews EmptyTrip) — 다녀온 여행 리뷰 구역(로딩·오류·다시 시도·0곳 숨김),
// 도시 사진 6개, "다른 도시" 개수, 여행기록 줄(여행이 있을 때만).
import React from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { CITY_META } from "@/constants/cities";
import type { Trip } from "@/contexts/TripContext";
import { EmptyTrip, type VisitedPlace } from "@/screens/schedules/components/ScheduleViews";

const trip = { id: 1, city: "Osaka", start_date: "2026-12-10", end_date: "2026-12-14" } as unknown as Trip;
const place = (id: number, reviewed: boolean): VisitedPlace => ({
  id,
  name: `장소${id}`,
  address: "오사카 주오구",
  category: null,
  thumbnail_url: null,
  reviewed,
});

function setup(over: Partial<React.ComponentProps<typeof EmptyTrip>> = {}) {
  const p: React.ComponentProps<typeof EmptyTrip> = {
    onPressCity: jest.fn(),
    onPressOtherCity: jest.fn(),
    onPressViewHistory: jest.fn(),
    hasTrips: false,
    recentlyEndedTrip: null,
    visitedPlaces: [],
    visitedPlacesLoading: false,
    visitedPlacesError: false,
    onRetryVisitedPlaces: jest.fn(),
    onWriteVisitedReview: jest.fn(),
    onPublishTripReview: jest.fn(),
    ...over,
  };
  render(<EmptyTrip {...p} />);
  return p;
}

describe("EmptyTrip", () => {
  it("처음 쓰는 사람: 큰 제목, 도시 6개, 다른 도시(나머지 개수), 여행기록 줄 없음", () => {
    const p = setup();
    expect(screen.getByText("어디로\n떠날까요?")).toBeTruthy();
    for (const c of ["Tokyo", "Osaka", "Kyoto", "Fukuoka", "Sapporo", "Okinawa"] as const) {
      expect(screen.getByText(CITY_META[c].label.ko)).toBeTruthy();
    }
    const others = Object.keys(CITY_META).length - 6;
    expect(screen.getByText(`나고야·나라·요코하마 등 ${others}곳`)).toBeTruthy();
    expect(screen.queryByText("여행기록")).toBeNull();
    fireEvent.press(screen.getByText(CITY_META.Fukuoka.label.ko));
    expect(p.onPressCity).toHaveBeenCalledWith("Fukuoka");
    fireEvent.press(screen.getByText("다른 도시"));
    expect(p.onPressOtherCity).toHaveBeenCalled();
  });

  it("여행이 있으면 여행기록 줄로 이동", () => {
    const p = setup({ hasTrips: true });
    fireEvent.press(screen.getByText("여행기록"));
    expect(p.onPressViewHistory).toHaveBeenCalled();
  });

  it("끝난 여행이 있어도 다녀온 곳 0곳이면 리뷰 구역을 통째로 숨김", () => {
    setup({ recentlyEndedTrip: trip });
    expect(screen.queryByText(/여행은 어떠셨나요/)).toBeNull();
    expect(screen.getByText("다음엔 어디로\n떠날까요?")).toBeTruthy();
  });

  it("불러오기 실패: 오류 줄과 '다시 시도'", () => {
    const p = setup({ recentlyEndedTrip: trip, visitedPlacesError: true });
    expect(screen.getByText(`${CITY_META.Osaka.label.ko} 여행은 어떠셨나요?`)).toBeTruthy();
    expect(screen.getByText("다녀온 곳을 불러오지 못했어요")).toBeTruthy();
    fireEvent.press(screen.getByText("다시 시도"));
    expect(p.onRetryVisitedPlaces).toHaveBeenCalled();
  });

  it("로딩 중(목록 없음): 제목은 있고 장소 줄·오류 줄은 없음", () => {
    setup({ recentlyEndedTrip: trip, visitedPlacesLoading: true });
    expect(screen.getByText(/여행은 어떠셨나요/)).toBeTruthy();
    expect(screen.queryByText("다녀온 곳을 불러오지 못했어요")).toBeNull();
    expect(screen.queryByText(/리뷰 \d+\/\d+곳/)).toBeNull();
  });

  it("다녀온 곳 목록: 리뷰 n/전체, 안 쓴 곳은 '리뷰 쓰기', 쓴 곳은 '작성 완료', 하나라도 썼으면 후기 올리기", () => {
    const visited = [place(1, true), place(2, false), place(3, false)];
    const p = setup({ recentlyEndedTrip: trip, visitedPlaces: visited });
    expect(screen.getByText("리뷰 1/3곳")).toBeTruthy();
    expect(screen.getAllByText("작성 완료")).toHaveLength(1);
    const write = screen.getAllByText("리뷰 쓰기");
    expect(write).toHaveLength(2);
    fireEvent.press(write[0]);
    expect(p.onWriteVisitedReview).toHaveBeenCalledWith(visited[1]);
    fireEvent.press(screen.getByText("리뷰 모아 여행후기로 올리기"));
    expect(p.onPublishTripReview).toHaveBeenCalled();
  });

  it("리뷰를 하나도 안 썼으면 후기 올리기 버튼 없음", () => {
    setup({ recentlyEndedTrip: trip, visitedPlaces: [place(1, false)] });
    expect(screen.getByText("리뷰 0/1곳")).toBeTruthy();
    expect(screen.queryByText("리뷰 모아 여행후기로 올리기")).toBeNull();
  });

  it("다시 받는 중이라도 목록이 있으면 그대로 보여 줌(#99)", () => {
    setup({ recentlyEndedTrip: trip, visitedPlaces: [place(1, false)], visitedPlacesLoading: true });
    expect(screen.getByText("장소1")).toBeTruthy();
  });
});
