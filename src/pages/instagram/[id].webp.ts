import type { APIRoute, GetStaticPaths } from "astro";
import { download, instagramPosts } from "../../instagram-feed";

export const getStaticPaths: GetStaticPaths = async () =>
  (await instagramPosts()).map((post) => ({ params: { id: String(post.id) }, props: { image: post.image } }));

export const GET: APIRoute = async ({ props }) => {
  const response = await download(props.image as string, {});
  if (!response.ok) throw new Error(`An Instagram image answered ${response.status}`);
  return new Response(await response.arrayBuffer(), { headers: { "Content-Type": "image/webp" } });
};
