import "server-only";
import { redirect } from "next/navigation";
import { serverClient } from "./supabase/server";

/** The signed-in admin, or a redirect to the login page. Row rules enforce the same thing on every write. */
export async function currentAdmin() {
  const db = await serverClient();
  const { data: auth } = await db.auth.getUser();
  if (!auth.user) redirect("/login");
  const { data } = await db.from("admins").select("user_id, email, must_change_password")
    .eq("user_id", auth.user.id).maybeSingle<{ user_id: string; email: string; must_change_password: boolean }>();
  if (!data) redirect("/login?error=not-admin");
  return { db, id: data.user_id, email: data.email, mustChange: data.must_change_password };
}

/** Same, but people with a temporary password have to replace it first. */
export async function requireAdmin() {
  const admin = await currentAdmin();
  if (admin.mustChange) redirect("/password");
  return admin;
}
