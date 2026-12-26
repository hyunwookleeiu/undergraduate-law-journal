import type { MetadataRoute } from "next";
import { getArticles, getPosts } from "@/lib/data";
import { SITE_URL } from "@/lib/env";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [articles, posts] = await Promise.all([getArticles(), getPosts()]);
  return [
    ...["", "/issues", "/docket", "/masthead", "/join", "/contact"],
    ...articles.filter((a) => a.pdf_path).map((a) => `/articles/${a.slug}`),
    ...posts.filter((p) => p.body.trim()).map((p) => `/docket/${p.slug}`),
  ].map((path) => ({ url: SITE_URL + path }));
}
