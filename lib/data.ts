import "server-only";
import { cache } from "react";
import { publicClient } from "./supabase/public";
import type { Article, Issue, Member, Post, Section, Settings } from "./types";

type Result = PromiseLike<{ data: unknown; error: { message: string } | null }>;

/**
 * Throwing matters here: when a page is being refreshed and the database can't
 * be reached, Next.js keeps serving the last good copy instead of an empty page.
 */
async function read<T>(query: Result): Promise<T> {
  const { data, error } = await query;
  if (error) throw new Error(`Database read failed: ${error.message}`);
  return data as T;
}

export const getIssues = cache(() =>
  read<Issue[]>(
    publicClient().from("issues").select("*")
      .order("volume", { ascending: false }).order("number", { ascending: false }),
  ),
);

export const getArticles = cache(() =>
  read<Article[]>(
    publicClient().from("articles").select("*")
      .order("sort", { ascending: true }).order("title", { ascending: true }),
  ),
);

export const getPosts = cache(() =>
  read<Post[]>(
    publicClient().from("posts").select("*")
      .order("published_on", { ascending: false, nullsFirst: false }).order("title", { ascending: true }),
  ),
);

export const getSettings = cache(() =>
  read<Settings>(publicClient().from("site_settings").select("*").single()),
);

export const getMasthead = cache(async () => {
  const db = publicClient();
  const [sections, members] = await Promise.all([
    read<Section[]>(db.from("masthead_sections").select("*").order("sort", { ascending: true })),
    read<Member[]>(db.from("masthead_members").select("*").order("sort", { ascending: true })),
  ]);
  return sections.map((s) => ({ ...s, members: members.filter((m) => m.section_id === s.id) }));
});
