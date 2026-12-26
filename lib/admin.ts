import "server-only";
import { redirect } from "next/navigation";
import { serverClient } from "./supabase/server";

/**
 * The database only shows the admins table to admins, so being able to read
 * it is the test. Row rules enforce the same thing on every write.
 */
export async function requireAdmin() {
  const db = await serverClient();
  const { data: auth } = await db.auth.getUser();
  if (!auth.user) redirect("/login");
  const { data } = await db.from("admins").select("email").limit(1);
  if (!data?.length) redirect("/login?error=not-admin");
  return { db, email: (auth.user.email ?? "").toLowerCase() };
}
