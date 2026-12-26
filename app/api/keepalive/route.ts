import { SUPABASE_KEY, SUPABASE_URL } from "@/lib/env";
import { publicClient } from "@/lib/supabase/public";

export const dynamic = "force-dynamic";

/**
 * Runs daily (see vercel.json). It keeps the free Supabase project active, since quiet
 * ones are paused after a week, and deletes old applications.
 */
export async function GET() {
  const db = publicClient();
  const tables = ["issues", "articles", "posts", "masthead_members", "site_settings"];
  const results = await Promise.all(tables.map((t) => db.from(t).select("id").limit(1)));
  // Deletes applications that are past their date. It does nothing if none are.
  const cleanup = await fetch(`${SUPABASE_URL}/functions/v1/applications`, { method: "POST", headers: { apikey: SUPABASE_KEY } })
    .then((r) => r.ok, () => false);
  const ok = cleanup && results.every((r) => !r.error);
  return Response.json({ ok }, { status: ok ? 200 : 503 });
}
