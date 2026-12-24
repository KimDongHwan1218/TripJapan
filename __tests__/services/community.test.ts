// services/community — 니루톡 글 목록 주소 만들기·Post 변환이 예전에 곳마다 만들던 주소와 똑같은지
import AsyncStorage from "@react-native-async-storage/async-storage";
import { hotPosts, hotPostsUrl, listPosts, listPostsUrl, toPost } from "@/services/community";
import { ENV } from "@/config/env";

const B = ENV.API_BASE_URL;

describe("listPostsUrl", () => {
  it("전체 게시판(CommunityContext)", () => {
    expect(listPostsUrl({ limit: 20, offset: 40 })).toBe(`${B}/community/posts?limit=20&offset=40`);
  });
  it("게시판별은 이름을 인코딩하지 않음(예전 주소 그대로)", () => {
    expect(listPostsUrl({ category: "후기", limit: 20, offset: 0 })).toBe(`${B}/community/category/후기?limit=20&offset=0`);
  });
  it("검색은 q 인코딩, offset 없음", () => {
    expect(listPostsUrl({ q: "라멘", limit: 30 })).toBe(`${B}/community/posts?q=%EB%9D%BC%EB%A9%98&limit=30`);
  });
  it("내가 쓴 글·프로필", () => {
    expect(listPostsUrl({ userId: "7", limit: 100, offset: 200 })).toBe(`${B}/community/posts?user_id=7&limit=100&offset=200`);
    expect(listPostsUrl({ userId: 7, limit: 60, offset: 0 })).toBe(`${B}/community/posts?user_id=7&limit=60&offset=0`);
  });
  it("인기글", () => {
    expect(hotPostsUrl()).toBe(`${B}/community/posts/hot?days=7&limit=30`);
  });
});

describe("toPost", () => {
  it("likes_count/comments_count를 likesCount/commentsCount로, 없으면 0, 나머지 칸은 그대로", () => {
    const p = toPost({ id: 1, title: "t", likes_count: 3, comments_count: 2, image_urls: ["a"] });
    expect(p).toEqual({ id: 1, title: "t", likes_count: 3, comments_count: 2, image_urls: ["a"], likesCount: 3, commentsCount: 2 });
    expect(toPost({ id: 2 })).toMatchObject({ likesCount: 0, commentsCount: 0 });
  });
});

describe("listPosts / hotPosts (fetch 목)", () => {
  let fetchMock: jest.Mock;
  const reply = (status: number, body: unknown) =>
    Promise.resolve({ ok: status >= 200 && status < 300, status, json: () => Promise.resolve(body) });

  beforeEach(async () => {
    fetchMock = jest.fn();
    global.fetch = fetchMock as unknown as typeof fetch;
    await AsyncStorage.clear();
  });

  it("로그인했으면 Bearer 토큰을 붙이고 Post로 바꿔 돌려줌", async () => {
    await AsyncStorage.setItem("accessToken", "tok");
    fetchMock.mockImplementation(() => reply(200, [{ id: 1, likes_count: 5 }]));
    const posts = await listPosts({ limit: 20, offset: 0 });
    expect(fetchMock).toHaveBeenCalledWith(`${B}/community/posts?limit=20&offset=0`, { headers: { Authorization: "Bearer tok" } });
    expect(posts).toEqual([{ id: 1, likes_count: 5, likesCount: 5, commentsCount: 0 }]);
  });

  it("토큰이 없으면 Authorization 없이", async () => {
    fetchMock.mockImplementation(() => reply(200, []));
    await listPosts({ q: "a", limit: 30 });
    expect(fetchMock).toHaveBeenCalledWith(`${B}/community/posts?q=a&limit=30`, { headers: {} });
  });

  it("!ok면 던지고, 배열이 아니면 null", async () => {
    fetchMock.mockImplementation(() => reply(500, null));
    await expect(listPosts({ limit: 20 })).rejects.toThrow("HTTP 500");
    fetchMock.mockImplementation(() => reply(200, { error: "x" }));
    await expect(listPosts({ limit: 20 })).resolves.toBeNull();
  });

  it("인기글은 배열이 아니면 던짐", async () => {
    fetchMock.mockImplementation(() => reply(200, [{ id: 9, comments_count: 1 }]));
    await expect(hotPosts()).resolves.toEqual([{ id: 9, comments_count: 1, likesCount: 0, commentsCount: 1 }]);
    fetchMock.mockImplementation(() => reply(200, {}));
    await expect(hotPosts()).rejects.toThrow();
  });
});
