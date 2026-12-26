import { publicClient } from "@/lib/supabase/public";

export const dynamic = "force-dynamic";

/** Runs daily (see vercel.json). Free Supabase projects are paused after a quiet week. */
export async function GET() {
  const db = publicClient();
  const tables = ["issues", "articles", "posts", "masthead_members", "site_settings"];
  const results = await Promise.all(tables.map((t) => db.from(t).select("id").limit(1)));
  const ok = results.every((r) => !r.error);
  return Response.json({ ok }, { status: ok ? 200 : 503 });
}
