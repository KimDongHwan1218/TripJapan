// 글자 번역 container(TextTranslationScreen.container) — view는 목으로 props만 받음.
// 요청 본문·토큰, 상태코드별 오류 문구(401·429·500), 응답 JSON 깨짐, 연결 실패, 늦게 온 옛 응답 버리기(seq),
// 언어 바꾸기·자주 쓰는 문장·최근 번역 고르기, 복사·사진/말하기 이동. 2026-12-25 오토파일럿(tests-screens-81)
import React from "react";
import { Clipboard } from "react-native";
import { render, act } from "@testing-library/react-native";
import TextTranslationContainer from "@/screens/home/translation/TextTranslationScreen.container";
import { PHRASES, PHRASE_GROUPS } from "@/constants/phrases";

jest.mock("@/config/env", () => ({ ENV: { API_BASE_URL: "https://api.test", TRANSLATION_SERVER_URL: "https://tr.test" } }));

const mockNav = { navigate: jest.fn() };
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useNavigation: () => mockNav,
}));

let mockToken: string | null = "tok";
jest.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ accessToken: mockToken }) }));

const mockAddRecent = jest.fn();
let mockRecent: any[] = [];
jest.mock("@/screens/home/translation/hooks/useRecentTranslations", () => ({
  useRecentTranslations: () => ({ recent: mockRecent, add: mockAddRecent }),
}));

let props: any;
jest.mock("@/screens/home/translation/TextTranslationScreen.view", () => ({
  __esModule: true,
  default: (p: any) => {
    props = p;
    return null;
  },
}));

type Res = { ok: boolean; status: number; json: () => Promise<any> };
const res = (status: number, body: any): Res => ({ ok: status >= 200 && status < 300, status, json: () => Promise.resolve(body) });
const fetchMock = jest.fn();

beforeEach(() => {
  props = undefined;
  mockToken = "tok";
  mockRecent = [];
  mockAddRecent.mockClear();
  mockNav.navigate.mockClear();
  fetchMock.mockReset();
  (global as any).fetch = fetchMock;
});

async function typeAndTranslate(text: string) {
  act(() => props.onChangeText(text));
  await act(async () => {
    await props.onTranslate();
  });
}

describe("처음 상태", () => {
  test("기본 방향은 한국어 → 일본어, 결과·오류 비어 있고 로딩 아님", () => {
    render(<TextTranslationContainer />);
    expect(props.sourceLang).toBe("ko");
    expect(props.inputText).toBe("");
    expect(props.result).toBe("");
    expect(props.error).toBe("");
    expect(props.loading).toBe(false);
  });

  test("묶음은 첫 묶음, 문장은 그 묶음 것", () => {
    render(<TextTranslationContainer />);
    expect(props.groups).toEqual(PHRASE_GROUPS);
    expect(props.group).toBe(PHRASE_GROUPS[0]);
    expect(props.phrases).toBe(PHRASES[PHRASE_GROUPS[0]]);
  });

  test("최근 번역이 없으면 recent=null, 있으면 맨 앞 하나만", () => {
    const { rerender } = render(<TextTranslationContainer />);
    expect(props.recent).toBeNull();
    mockRecent = [
      { text: "a", result: "A", source: "ko", at: 2 },
      { text: "b", result: "B", source: "ko", at: 1 },
    ];
    rerender(<TextTranslationContainer />);
    expect(props.recent).toEqual(mockRecent[0]);
  });

  test("onGroup으로 묶음을 바꾸면 문장 목록도 바뀜", () => {
    render(<TextTranslationContainer />);
    act(() => props.onGroup(PHRASE_GROUPS[2]));
    expect(props.group).toBe(PHRASE_GROUPS[2]);
    expect(props.phrases).toBe(PHRASES[PHRASE_GROUPS[2]]);
  });
});

describe("번역 요청", () => {
  test("빈 글·공백뿐이면 요청하지 않음", async () => {
    render(<TextTranslationContainer />);
    await typeAndTranslate("");
    await typeAndTranslate("   \n ");
    expect(fetchMock).not.toHaveBeenCalled();
    expect(props.loading).toBe(false);
  });

  test("POST /translate에 text·source·target과 Bearer 토큰", async () => {
    fetchMock.mockResolvedValue(res(200, { translatedText: "こんにちは" }));
    render(<TextTranslationContainer />);
    await typeAndTranslate("안녕하세요");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://tr.test/translate");
    expect(init.method).toBe("POST");
    expect(init.headers).toEqual({ "Content-Type": "application/json", Authorization: "Bearer tok" });
    expect(JSON.parse(init.body)).toEqual({ text: "안녕하세요", source: "ko", target: "ja" });
  });

  test("비로그인이면 Authorization 머리글을 붙이지 않음", async () => {
    mockToken = null;
    fetchMock.mockResolvedValue(res(200, { translatedText: "x" }));
    render(<TextTranslationContainer />);
    await typeAndTranslate("안녕");
    expect(fetchMock.mock.calls[0][1].headers).toEqual({ "Content-Type": "application/json" });
  });

  test("성공이면 결과를 넣고 최근 번역에 저장, 로딩 끝", async () => {
    fetchMock.mockResolvedValue(res(200, { translatedText: "ありがとう" }));
    render(<TextTranslationContainer />);
    await typeAndTranslate("고마워요");
    expect(props.result).toBe("ありがとう");
    expect(props.error).toBe("");
    expect(props.loading).toBe(false);
    expect(mockAddRecent).toHaveBeenCalledWith({ text: "고마워요", result: "ありがとう", source: "ko" });
  });

  test("기다리는 동안 loading=true, 이전 결과는 비움", async () => {
    fetchMock.mockResolvedValueOnce(res(200, { translatedText: "첫" }));
    render(<TextTranslationContainer />);
    await typeAndTranslate("하나");
    expect(props.result).toBe("첫");
    let resolve!: (r: Res) => void;
    fetchMock.mockReturnValueOnce(new Promise<Res>((r) => (resolve = r)));
    act(() => props.onChangeText("둘"));
    let p!: Promise<void>;
    act(() => {
      p = props.onTranslate();
    });
    expect(props.loading).toBe(true);
    expect(props.result).toBe("");
    await act(async () => {
      resolve(res(200, { translatedText: "二" }));
      await p;
    });
    expect(props.loading).toBe(false);
    expect(props.result).toBe("二");
  });

  test("401이면 로그인이 풀렸다는 문구, 결과·최근 저장 없음", async () => {
    fetchMock.mockResolvedValue(res(401, { error: "unauthorized" }));
    render(<TextTranslationContainer />);
    await typeAndTranslate("안녕");
    expect(props.error).toContain("로그인이 풀렸어요");
    expect(props.result).toBe("");
    expect(mockAddRecent).not.toHaveBeenCalled();
    expect(props.loading).toBe(false);
  });

  test("429면 요청이 많았다는 문구", async () => {
    fetchMock.mockResolvedValue(res(429, {}));
    render(<TextTranslationContainer />);
    await typeAndTranslate("안녕");
    expect(props.error).toContain("요청이 많았어요");
  });

  test("500이면 번역하지 못했다는 문구 — 응답에 translatedText가 있어도 결과로 쓰지 않음", async () => {
    fetchMock.mockResolvedValue(res(500, { translatedText: "でたらめ" }));
    render(<TextTranslationContainer />);
    await typeAndTranslate("안녕");
    expect(props.error).toBe("⚠️ 번역하지 못했어요. 잠시 뒤 다시 해 주세요.");
    expect(props.result).toBe("");
  });

  test("200인데 응답 JSON이 깨지면 '결과가 없어요'", async () => {
    fetchMock.mockResolvedValue({ ok: true, status: 200, json: () => Promise.reject(new Error("bad json")) });
    render(<TextTranslationContainer />);
    await typeAndTranslate("안녕");
    expect(props.error).toBe("⚠️ 번역 결과가 없어요.");
    expect(mockAddRecent).not.toHaveBeenCalled();
  });

  test("200인데 translatedText가 빈 문자열이면 '결과가 없어요'", async () => {
    fetchMock.mockResolvedValue(res(200, { translatedText: "" }));
    render(<TextTranslationContainer />);
    await typeAndTranslate("안녕");
    expect(props.error).toBe("⚠️ 번역 결과가 없어요.");
    expect(props.result).toBe("");
  });

  test("연결 실패(throw)면 요청 오류 문구, 로딩 끝", async () => {
    fetchMock.mockRejectedValue(new Error("network"));
    render(<TextTranslationContainer />);
    await typeAndTranslate("안녕");
    expect(props.error).toBe("⚠️ 번역 요청 중 오류가 생겼어요.");
    expect(props.loading).toBe(false);
  });

  test("오류 뒤 다시 번역해 성공하면 오류 문구가 사라짐", async () => {
    fetchMock.mockResolvedValueOnce(res(500, {})).mockResolvedValueOnce(res(200, { translatedText: "OK" }));
    render(<TextTranslationContainer />);
    await typeAndTranslate("안녕");
    expect(props.error).not.toBe("");
    await act(async () => {
      await props.onTranslate();
    });
    expect(props.error).toBe("");
    expect(props.result).toBe("OK");
  });
});

describe("늦게 온 옛 응답", () => {
  test("번역 중에 언어를 바꾸면 늦게 온 응답은 버림(결과·최근 저장 없음)", async () => {
    let resolve!: (r: Res) => void;
    fetchMock.mockReturnValueOnce(new Promise<Res>((r) => (resolve = r)));
    render(<TextTranslationContainer />);
    act(() => props.onChangeText("안녕"));
    let p!: Promise<void>;
    act(() => {
      p = props.onTranslate();
    });
    act(() => props.onSwap());
    expect(props.loading).toBe(false);
    await act(async () => {
      resolve(res(200, { translatedText: "古い" }));
      await p;
    });
    expect(props.result).toBe("");
    expect(props.sourceLang).toBe("ja");
    expect(mockAddRecent).not.toHaveBeenCalled();
  });

  test("번역 중에 자주 쓰는 문장을 누르면 늦게 온 응답이 문장 결과를 덮지 않음", async () => {
    let resolve!: (r: Res) => void;
    fetchMock.mockReturnValueOnce(new Promise<Res>((r) => (resolve = r)));
    render(<TextTranslationContainer />);
    act(() => props.onChangeText("안녕"));
    let p!: Promise<void>;
    act(() => {
      p = props.onTranslate();
    });
    const phrase = { ko: "두 명이에요.", ja: "二人です。" };
    act(() => props.onPhrase(phrase));
    await act(async () => {
      resolve(res(200, { translatedText: "古い" }));
      await p;
    });
    expect(props.result).toBe("二人です。");
    expect(props.inputText).toBe("두 명이에요.");
  });

  test("번역 중 연결이 끊겨도, 그 사이 새 요청이 있었으면 오류를 띄우지 않음", async () => {
    let reject!: (e: Error) => void;
    fetchMock.mockReturnValueOnce(new Promise<Res>((_, r) => (reject = r)));
    render(<TextTranslationContainer />);
    act(() => props.onChangeText("안녕"));
    let p!: Promise<void>;
    act(() => {
      p = props.onTranslate();
    });
    act(() => props.onRecent({ text: "x", result: "X", source: "ko", at: 1 }));
    await act(async () => {
      reject(new Error("down"));
      await p;
    });
    expect(props.error).toBe("");
    expect(props.result).toBe("X");
  });

  test("두 번 연달아 번역하면 첫 응답이 늦게 와도 두 번째 결과가 남음", async () => {
    let r1!: (r: Res) => void;
    let r2!: (r: Res) => void;
    fetchMock.mockReturnValueOnce(new Promise<Res>((r) => (r1 = r))).mockReturnValueOnce(new Promise<Res>((r) => (r2 = r)));
    render(<TextTranslationContainer />);
    act(() => props.onChangeText("하나"));
    let p1!: Promise<void>;
    act(() => {
      p1 = props.onTranslate();
    });
    act(() => props.onChangeText("둘"));
    let p2!: Promise<void>;
    act(() => {
      p2 = props.onTranslate();
    });
    await act(async () => {
      r2(res(200, { translatedText: "二" }));
      await p2;
    });
    await act(async () => {
      r1(res(200, { translatedText: "一" }));
      await p1;
    });
    expect(props.result).toBe("二");
    expect(mockAddRecent).toHaveBeenCalledTimes(1);
    expect(mockAddRecent).toHaveBeenCalledWith({ text: "둘", result: "二", source: "ko" });
  });
});

describe("언어 바꾸기·문장·최근", () => {
  test("onSwap: ko→ja→ko, 입력·결과·오류를 비움", async () => {
    fetchMock.mockResolvedValue(res(500, {}));
    render(<TextTranslationContainer />);
    await typeAndTranslate("안녕");
    act(() => props.onSwap());
    expect(props.sourceLang).toBe("ja");
    expect(props.inputText).toBe("");
    expect(props.error).toBe("");
    act(() => props.onSwap());
    expect(props.sourceLang).toBe("ko");
  });

  test("일본어 → 한국어 방향이면 source=ja, target=ko로 보냄", async () => {
    fetchMock.mockResolvedValue(res(200, { translatedText: "안녕" }));
    render(<TextTranslationContainer />);
    act(() => props.onSwap());
    await typeAndTranslate("こんにちは");
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ text: "こんにちは", source: "ja", target: "ko" });
    expect(mockAddRecent).toHaveBeenCalledWith({ text: "こんにちは", result: "안녕", source: "ja" });
  });

  test("자주 쓰는 문장: 서버 없이 결과, 방향은 한국어로 되돌림, 최근에 저장", () => {
    render(<TextTranslationContainer />);
    act(() => props.onSwap());
    act(() => props.onPhrase({ ko: "화장실 어디예요?", ja: "トイレはどこですか？" }));
    expect(fetchMock).not.toHaveBeenCalled();
    expect(props.sourceLang).toBe("ko");
    expect(props.result).toBe("トイレはどこですか？");
    expect(mockAddRecent).toHaveBeenCalledWith({ text: "화장실 어디예요?", result: "トイレはどこですか？", source: "ko" });
  });

  test("최근 한 줄: 저장한 방향·입력·결과를 그대로, 서버·최근 저장 다시 안 부름", () => {
    render(<TextTranslationContainer />);
    act(() => props.onRecent({ text: "ありがとう", result: "고마워요", source: "ja", at: 5 }));
    expect(props.sourceLang).toBe("ja");
    expect(props.inputText).toBe("ありがとう");
    expect(props.result).toBe("고마워요");
    expect(fetchMock).not.toHaveBeenCalled();
    expect(mockAddRecent).not.toHaveBeenCalled();
  });
});

describe("복사·이동", () => {
  test("결과가 있으면 복사, 없으면 아무것도 안 함", async () => {
    const spy = jest.spyOn(Clipboard, "setString").mockImplementation(() => {});
    render(<TextTranslationContainer />);
    act(() => props.onCopy());
    expect(spy).not.toHaveBeenCalled();
    act(() => props.onPhrase({ ko: "네", ja: "はい" }));
    act(() => props.onCopy());
    expect(spy).toHaveBeenCalledWith("はい");
    spy.mockRestore();
  });

  test("오류만 있을 때 복사하면 오류 문구를 복사하지 않음", async () => {
    const spy = jest.spyOn(Clipboard, "setString").mockImplementation(() => {});
    fetchMock.mockResolvedValue(res(500, {}));
    render(<TextTranslationContainer />);
    await typeAndTranslate("안녕");
    act(() => props.onCopy());
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });

  test("사진·말하기 버튼은 각 번역 화면으로", () => {
    render(<TextTranslationContainer />);
    props.onPhoto();
    props.onVoice();
    expect(mockNav.navigate.mock.calls).toEqual([["ImageTranslation"], ["VoiceTranslation"]]);
  });
});
