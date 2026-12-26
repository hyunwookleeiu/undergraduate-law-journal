import { NextResponse } from "next/server";
import { serverClient } from "@/lib/supabase/server";

/** Google sends people back here after they sign in. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const to = (path: string) => NextResponse.redirect(new URL(path, url.origin));
  if (!code) return to("/login?error=failed");

  const db = await serverClient();
  const { error } = await db.auth.exchangeCodeForSession(code);
  if (error) return to("/login?error=failed");

  const { data } = await db.from("admins").select("email").limit(1);
  if (!data?.length) {
    await db.auth.signOut();
    return to("/login?error=not-admin");
  }
  return to("/admin");
}
