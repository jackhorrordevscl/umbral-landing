import { describe, expect, it, vi } from "vitest";
import { loadPosts } from "../src/instagram-feed";

const env = { CORE_FEED_URL: "https://core.example/api/feed/1", CORE_FEED_TOKEN: "secret" };

const post = (id: number, webp: string | null = `https://files.example/${id}.webp`) => ({
  id,
  media_type: "IMAGE",
  caption: `caption ${id}`,
  permalink: `https://www.instagram.com/p/${id}/`,
  posted_at: "2026-12-02T15:00:00Z",
  images: [{ position: 0, width: 1080, height: 1350, webp, avif: null }],
});

const answer = (body: unknown, status = 200) => vi.fn(async () => new Response(JSON.stringify(body), { status }));

describe("instagram feed", () => {
  it("shows nothing and calls nothing when the feed is not configured", async () => {
    const fetcher = answer({});
    expect(await loadPosts({}, fetcher)).toEqual([]);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("refuses a half configured feed", async () => {
    await expect(loadPosts({ CORE_FEED_URL: env.CORE_FEED_URL }, answer({}))).rejects.toThrow(/CORE_FEED_TOKEN/);
  });

  it("sends the token as a header and keeps the six newest posts that have an image", async () => {
    const posts = [post(9, null), ...[8, 7, 6, 5, 4, 3, 2].map((id) => post(id))];
    const fetcher = answer({ version: 1, posts });
    const loaded = await loadPosts(env, fetcher);
    expect(loaded.map((p) => p.id)).toEqual([8, 7, 6, 5, 4, 3]);
    expect(loaded[0]).toMatchObject({ image: "https://files.example/8.webp", width: 1080, height: 1350 });
    expect(fetcher).toHaveBeenCalledWith(
      env.CORE_FEED_URL,
      expect.objectContaining({ headers: { Authorization: "Bearer secret" } }),
    );
  });

  it("resolves an image address relative to the feed", async () => {
    const fetcher = answer({ version: 1, posts: [post(1, "/files/1.webp")] });
    expect((await loadPosts(env, fetcher))[0].image).toBe("https://core.example/files/1.webp");
  });

  it("drops a post whose link does not lead to Instagram", async () => {
    const fetcher = answer({ version: 1, posts: [{ ...post(1), permalink: "javascript:alert(1)" }] });
    expect(await loadPosts(env, fetcher)).toEqual([]);
  });

  // a failed build leaves the published site as it was
  it("fails on a refused request or an unknown version instead of publishing without posts", async () => {
    await expect(loadPosts(env, answer({}, 401))).rejects.toThrow(/401/);
    await expect(loadPosts(env, answer({ version: 2, posts: [] }))).rejects.toThrow(/version/);
  });

  it("tries again when the answer is cut while it is read", async () => {
    const cut = new ReadableStream({ start: (stream) => stream.error(new Error("reset")) });
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response(cut))
      .mockResolvedValueOnce(new Response(JSON.stringify({ version: 1, posts: [post(1)] })));
    expect(await loadPosts(env, fetcher, 0)).toHaveLength(1);
  });

  it("says which posts it leaves out", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const posts = [post(1, null), { ...post(2), id: "../2" }];
    expect(await loadPosts(env, answer({ version: 1, posts }))).toEqual([]);
    expect(warn).toHaveBeenCalledTimes(2);
    warn.mockRestore();
  });

  it("tries again while Core wakes up", async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockRejectedValueOnce(new Error("timeout"))
      .mockResolvedValueOnce(new Response("", { status: 503 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ version: 1, posts: [post(1)] })));
    expect(await loadPosts(env, fetcher, 0)).toHaveLength(1);
    expect(fetcher).toHaveBeenCalledTimes(3);
  });
});
