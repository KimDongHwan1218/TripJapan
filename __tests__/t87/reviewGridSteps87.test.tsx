// 87차: 장소 상세 리뷰 카드(ReviewCard), 사진 격자(ImageGrid), 여행 만들기 단계 부품(AddTripSteps)
import React from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { ReviewCard, CATEGORY_LABEL } from "@/screens/search/components/ReviewCard";
import type { Review } from "@/screens/search/hooks/usePlaceDetail";
import ImageGrid from "@/components/ui/ImageGrid";
import { FlowHeader, CityStep, DateStep, DateSummary } from "@/screens/schedules/components/AddTripSteps";
import { CITY_AREAS, CITY_META } from "@/constants/cities";

// 달력은 네이티브 느낌의 큰 부품 — 받은 props만 확인하고 날짜 누름을 흉내 내는 가짜로
jest.mock("react-native-calendars", () => {
  const { Pressable, Text } = jest.requireActual("react-native");
  return {
    Calendar: (p: { minDate: string; markingType: string; onDayPress: (d: { dateString: string }) => void }) => (
      <Pressable testID="calendar" onPress={() => p.onDayPress({ dateString: "2027-01-05" })}>
        <Text>{`min:${p.minDate} type:${p.markingType}`}</Text>
      </Pressable>
    ),
  };
});

const JA = /[\u3040-\u30ff]/;
const DAY = 24 * 60 * 60 * 1000;

function review(over: Partial<Review> = {}): Review {
  return {
    id: 7,
    user_id: "u1",
    rating: 4,
    title: null,
    content: "맛있어요",
    image_urls: [],
    created_at: new Date(Date.now() - DAY).toISOString(),
    nickname: "여행자",
    profile_image: null,
    ...over,
  };
}

describe("ReviewCard", () => {
  it("닉네임·내용·별 4개 채움 + 1개 빈 별", () => {
    render(<ReviewCard review={review()} isMine={false} />);
    expect(screen.getByText("여행자")).toBeTruthy();
    expect(screen.getByText("맛있어요")).toBeTruthy();
    expect(screen.getAllByText("icon:star")).toHaveLength(4);
    expect(screen.getAllByText("icon:star-outline")).toHaveLength(1);
  });

  it("닉네임이 없으면 '익명'", () => {
    render(<ReviewCard review={review({ nickname: null })} isMine={false} />);
    expect(screen.getByText("익명")).toBeTruthy();
  });

  it("프로필 사진이 없으면 사람 아이콘 자리", () => {
    render(<ReviewCard review={review()} isMine={false} />);
    expect(screen.getByText("icon:person")).toBeTruthy();
  });

  it("그릴 수 없는 경로(서명 전 경로)면 사람 아이콘", () => {
    render(<ReviewCard review={review({ profile_image: "u1/profile/a.jpg" })} isMine={false} />);
    expect(screen.getByText("icon:person")).toBeTruthy();
  });

  it("주소가 있는 프로필 사진이면 사람 아이콘 대신 사진", () => {
    render(<ReviewCard review={review({ profile_image: "https://x.test/me.jpg" })} isMine={false} />);
    expect(screen.queryByText("icon:person")).toBeNull();
  });

  it("제목이 있으면 보임", () => {
    render(<ReviewCard review={review({ title: "최고의 라멘" })} isMine={false} />);
    expect(screen.getByText("최고의 라멘")).toBeTruthy();
  });

  it("120자 이하면 더보기 없음", () => {
    render(<ReviewCard review={review({ content: "가".repeat(120) })} isMine={false} />);
    expect(screen.queryByText("더보기")).toBeNull();
  });

  it("120자 넘으면 잘라서 … + 더보기, 누르면 전체 + 접기", () => {
    const long = "가".repeat(130);
    render(<ReviewCard review={review({ content: long })} isMine={false} />);
    expect(screen.getByText(`${"가".repeat(120)}…`)).toBeTruthy();
    fireEvent.press(screen.getByText("더보기"));
    expect(screen.getByText(long)).toBeTruthy();
    fireEvent.press(screen.getByText("접기"));
    expect(screen.getByText(`${"가".repeat(120)}…`)).toBeTruthy();
  });

  it("남의 리뷰는 신고만, 누르면 onReport(id)", () => {
    const onReport = jest.fn();
    render(<ReviewCard review={review()} isMine={false} onReport={onReport} />);
    expect(screen.queryByText("수정")).toBeNull();
    expect(screen.queryByText("삭제")).toBeNull();
    fireEvent.press(screen.getByText("신고"));
    expect(onReport).toHaveBeenCalledWith(7);
  });

  it("내 리뷰 7일 안: 수정(onEdit 리뷰 통째)·삭제(onDelete id), 신고 없음", () => {
    const onEdit = jest.fn();
    const onDelete = jest.fn();
    const r = review();
    render(<ReviewCard review={r} isMine onEdit={onEdit} onDelete={onDelete} />);
    expect(screen.queryByText("신고")).toBeNull();
    fireEvent.press(screen.getByText("수정"));
    expect(onEdit).toHaveBeenCalledWith(r);
    fireEvent.press(screen.getByText("삭제"));
    expect(onDelete).toHaveBeenCalledWith(7);
  });

  it("내 리뷰 7일 지나면 수정·삭제·신고 모두 없음", () => {
    render(<ReviewCard review={review({ created_at: new Date(Date.now() - 8 * DAY).toISOString() })} isMine />);
    expect(screen.queryByText("수정")).toBeNull();
    expect(screen.queryByText("삭제")).toBeNull();
    expect(screen.queryByText("신고")).toBeNull();
  });

  it("콜백 없이 눌러도 터지지 않음", () => {
    render(<ReviewCard review={review()} isMine={false} />);
    expect(() => fireEvent.press(screen.getByText("신고"))).not.toThrow();
  });

  it("사진이 있으면 격자(사진 크게 보기)", () => {
    render(<ReviewCard review={review({ image_urls: ["https://x.test/1.jpg"] })} isMine={false} />);
    expect(screen.getByLabelText("사진 크게 보기")).toBeTruthy();
  });

  it("CATEGORY_LABEL에 시설 이름(코인락커·충전)이 있음", () => {
    expect(CATEGORY_LABEL.locker).toBe("코인락커");
    expect(CATEGORY_LABEL.charging).toBe("충전");
  });
});

// onLayout으로 폭을 알려 줘야 2장 이상 격자가 그려짐
function layout(width = 300) {
  const root = screen.UNSAFE_root.findAll((n) => typeof n.props.onLayout === "function")[0];
  fireEvent(root, "layout", { nativeEvent: { layout: { width, height: 0, x: 0, y: 0 } } });
}

describe("ImageGrid", () => {
  it("빈 배열이면 아무것도 안 그림", () => {
    const { toJSON } = render(<ImageGrid images={[]} />);
    expect(toJSON()).toBeNull();
  });

  it("1장이면 폭을 몰라도 바로 그림", () => {
    render(<ImageGrid images={["https://x.test/1.jpg"]} />);
    expect(screen.getByLabelText("사진 크게 보기")).toBeTruthy();
  });

  it("2장은 폭을 안 뒤에 두 칸", () => {
    render(<ImageGrid images={["https://x.test/1.jpg", "https://x.test/2.jpg"]} />);
    expect(screen.queryByLabelText("사진 1장째 크게 보기")).toBeNull();
    layout();
    expect(screen.getByLabelText("사진 1장째 크게 보기")).toBeTruthy();
    expect(screen.getByLabelText("사진 2장째 크게 보기")).toBeTruthy();
  });

  it("5장이면 큰 칸 + 작은 칸 2개, 마지막 작은 칸에 +2", () => {
    render(<ImageGrid images={[1, 2, 3, 4, 5].map((i) => `https://x.test/${i}.jpg`)} />);
    layout();
    expect(screen.getByLabelText("사진 1장째 크게 보기")).toBeTruthy();
    expect(screen.getByText("+2")).toBeTruthy();
  });

  it("3장이면 +숫자 덮개 없음", () => {
    render(<ImageGrid images={[1, 2, 3].map((i) => `https://x.test/${i}.jpg`)} />);
    layout();
    expect(screen.queryByText(/^\+\d/)).toBeNull();
  });

  it("사진을 누르면 크게 보기 열림, 닫기로 닫힘", () => {
    render(<ImageGrid images={["https://x.test/1.jpg"]} />);
    expect(screen.queryByLabelText("사진 닫기")).toBeNull();
    fireEvent.press(screen.getByLabelText("사진 크게 보기"));
    expect(screen.getByLabelText("사진 닫기")).toBeTruthy();
    fireEvent.press(screen.getByLabelText("사진 닫기"));
    expect(screen.queryByLabelText("사진 닫기")).toBeNull();
  });

  it("빈 값(만료 서명 주소를 뺀 자리)은 눌러도 크게 보기 안 열림", () => {
    render(<ImageGrid images={[""]} />);
    fireEvent.press(screen.getByLabelText("사진 크게 보기"));
    expect(screen.queryByLabelText("사진 닫기")).toBeNull();
  });
});

describe("AddTripSteps", () => {
  it("FlowHeader: 취소와 'n / 2', 취소 누르면 onCancel", () => {
    const onCancel = jest.fn();
    render(<FlowHeader step={1} onCancel={onCancel} />);
    expect(screen.getByText("1 / 2")).toBeTruthy();
    fireEvent.press(screen.getByText("취소"));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it("FlowHeader: 2단계 표시", () => {
    render(<FlowHeader step={2} onCancel={jest.fn()} />);
    expect(screen.getByText("2 / 2")).toBeTruthy();
  });

  it("CityStep: 질문·설명과 모든 지역 이름", () => {
    render(<CityStep onPick={jest.fn()} />);
    expect(screen.getByText("어디로 떠나세요?")).toBeTruthy();
    expect(screen.getByText("도시를 누르면 날짜를 고를 수 있어요")).toBeTruthy();
    for (const a of CITY_AREAS) expect(screen.getAllByText(a.label).length).toBeGreaterThan(0); // "오키나와"는 지역·도시 이름이 같음
  });

  it("CityStep: 지역에 든 도시를 모두 한국어로, 일본어 글자 없음", () => {
    render(<CityStep onPick={jest.fn()} />);
    const keys = CITY_AREAS.flatMap((a) => a.cities);
    for (const k of keys) expect(screen.getAllByText(CITY_META[k].label.ko).length).toBeGreaterThan(0);
    expect(JA.test(JSON.stringify(screen.toJSON()))).toBe(false);
  });

  it("CityStep: 도시를 누르면 onPick(키)", () => {
    const onPick = jest.fn();
    render(<CityStep onPick={onPick} />);
    fireEvent.press(screen.getByText(CITY_META.Osaka.label.ko));
    expect(onPick).toHaveBeenCalledWith("Osaka");
  });

  const dateProps = {
    title: "언제 가세요?",
    cityLabel: "오사카",
    marks: {},
    minDate: "2026-12-26",
  };

  it("DateStep: 제목·도시·달력 설정(min·period)", () => {
    render(<DateStep {...dateProps} onDayPress={jest.fn()} />);
    expect(screen.getByText("언제 가세요?")).toBeTruthy();
    expect(screen.getByText("오사카")).toBeTruthy();
    expect(screen.getByText("min:2026-12-26 type:period")).toBeTruthy();
  });

  it("DateStep: sub가 있으면 보이고(겹침 경고 등), null이면 안 그림", () => {
    const { rerender } = render(<DateStep {...dateProps} sub="같은 기간에 다른 여행이 있어요" onDayPress={jest.fn()} />);
    expect(screen.getByText("같은 기간에 다른 여행이 있어요")).toBeTruthy();
    rerender(<DateStep {...dateProps} sub={null} onDayPress={jest.fn()} />);
    expect(screen.queryByText("같은 기간에 다른 여행이 있어요")).toBeNull();
  });

  it("DateStep: onChangeCity가 있으면 '변경', 누르면 호출", () => {
    const onChangeCity = jest.fn();
    render(<DateStep {...dateProps} onChangeCity={onChangeCity} onDayPress={jest.fn()} />);
    fireEvent.press(screen.getByTestId("trip-create-change-city"));
    expect(onChangeCity).toHaveBeenCalledTimes(1);
  });

  it("DateStep: onChangeCity가 없으면 '변경' 숨김(지난 여행 복사)", () => {
    render(<DateStep {...dateProps} onDayPress={jest.fn()} />);
    expect(screen.queryByText("변경")).toBeNull();
    expect(screen.queryByTestId("trip-create-change-city")).toBeNull();
  });

  it("DateStep: 달력 날짜 누름을 dateString으로 전달", () => {
    const onDayPress = jest.fn();
    render(<DateStep {...dateProps} onDayPress={onDayPress} />);
    fireEvent.press(screen.getByTestId("calendar"));
    expect(onDayPress).toHaveBeenCalledWith("2027-01-05");
  });

  it("DateSummary: 받은 글자 그대로", () => {
    render(<DateSummary label="12.29(월) – 1.2(금) · 4박 5일" />);
    expect(screen.getByText("12.29(월) – 1.2(금) · 4박 5일")).toBeTruthy();
  });
});
