// Instagram posts approved in Ground Zero Core, read once at build time. Image addresses in the
// feed expire, so the build copies each image into the site (see pages/instagram/).

export interface Post {
  id: number;
  caption: string;
  permalink: string;
  image: string;
  width: number;
  height: number;
}

interface FeedPost {
  id: number;
  caption: string;
  permalink: string;
  images: { width: number; height: number; webp: string | null }[];
}

const FEED_VERSION = 1;
const MAX_POSTS = 6;
const ATTEMPTS = 3;
const TIMEOUT_MS = 60_000;

type Env = Record<string, string | undefined>;

// Retries network and server errors; any other answer is returned as it is.
export async function download(url: string, init: RequestInit, fetcher: typeof fetch = fetch, waitMs = 5000) {
  for (let attempt = 1; ; attempt++) {
    try {
      const answer = await fetcher(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });
      // read here, so that a body cut halfway is tried again too
      const response = new Response(await answer.arrayBuffer(), { status: answer.status });
      if (response.status < 500 || attempt === ATTEMPTS) return response;
    } catch (error) {
      if (attempt === ATTEMPTS) throw error;
    }
    await new Promise((done) => setTimeout(done, waitMs));
  }
}

// Without configuration the section is left out. A configured feed that cannot be read fails the
// build, so the published site keeps what it had.
export async function loadPosts(env: Env, fetcher: typeof fetch = fetch, waitMs?: number): Promise<Post[]> {
  const { CORE_FEED_URL: url, CORE_FEED_TOKEN: token } = env;
  if (!url && !token) return [];
  if (!url || !token) throw new Error("Set both CORE_FEED_URL and CORE_FEED_TOKEN, or neither");

  const response = await download(url, { headers: { Authorization: `Bearer ${token}` } }, fetcher, waitMs);
  if (!response.ok) throw new Error(`The Instagram feed answered ${response.status}`);
  const feed = (await response.json()) as { version: number; posts: FeedPost[] };
  if (feed.version !== FEED_VERSION) throw new Error(`Unknown Instagram feed version ${feed.version}`);

  return feed.posts
    .flatMap(({ id, caption, permalink, images }) => {
      const first = images[0];
      if (!Number.isInteger(id) || !first?.webp || !permalink.startsWith("https://www.instagram.com/")) {
        console.warn(`Instagram post ${id} is left out: it has no usable id, image or link`);
        return [];
      }
      // Core with local storage answers a path instead of a full address
      const image = new URL(first.webp, url).href;
      return [{ id, caption, permalink, image, width: first.width, height: first.height }];
    })
    .slice(0, MAX_POSTS);
}

let posts: Promise<Post[]> | undefined;

export const instagramPosts = () => (posts ??= loadPosts(process.env));
