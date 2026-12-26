// 테스트 92차 의심점 고침 — 받는 중인 글자를 두 번째 호출도 기다림(같은 장소를 연달아 골라도 한국어 이름·주소)
type Mod = typeof import("@/utils/koreanize");

let fetchMock: jest.Mock;
let mod: Mod;
const realFetch = global.fetch;

beforeEach(() => {
  jest.resetModules();
  jest.useRealTimers();
  fetchMock = jest.fn();
  global.fetch = fetchMock as unknown as typeof fetch;
  mod = require("@/utils/koreanize");
});
afterAll(() => {
  global.fetch = realFetch;
});

const answer = (texts: string[], translations: string[]) =>
  ({ ok: true, status: 200, json: () => Promise.resolve({ texts, translations }) }) as Response;

test("같은 장소를 연달아 고르면 두 번째도 진행 중 번역을 기다려 한국어로 받음(요청은 한 번)", async () => {
  let resolve!: (v: Response) => void;
  fetchMock.mockReturnValueOnce(new Promise<Response>((r) => (resolve = r)));
  const place = { name: "秋葉原", address: "東京都千代田区" };
  const first = mod.koreanizePlaces([place]);
  await new Promise((r) => setTimeout(r, 0));
  const second = mod.koreanizePlaces([place]);
  await new Promise((r) => setTimeout(r, 0));
  resolve(answer(["秋葉原", "東京都千代田区"], ["아키하바라", "도쿄도 지요다구"]));
  const expected = [{ name: "아키하바라", address: "도쿄도 지요다구" }];
  await expect(second).resolves.toEqual(expected);
  await expect(first).resolves.toEqual(expected);
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

test("일부만 받는 중이면 나머지 글자만 새로 요청하고 둘 다 기다림", async () => {
  let resolve!: (v: Response) => void;
  fetchMock.mockReturnValueOnce(new Promise<Response>((r) => (resolve = r)));
  fetchMock.mockResolvedValueOnce(answer(["新宿"], ["신주쿠"]));
  const first = mod.translateJapanese(["秋葉原"]);
  await new Promise((r) => setTimeout(r, 0));
  const second = mod.translateJapanese(["秋葉原", "新宿"]);
  await new Promise((r) => setTimeout(r, 0));
  expect(fetchMock).toHaveBeenCalledTimes(2);
  expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ texts: ["新宿"] });
  resolve(answer(["秋葉原"], ["아키하바라"]));
  await second;
  await first;
  expect(mod.korean("秋葉原")).toBe("아키하바라");
  expect(mod.korean("新宿")).toBe("신주쿠");
});
