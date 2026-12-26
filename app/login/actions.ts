"use server";

import type { Result } from "@/app/admin/actions";
import { currentAdmin } from "@/lib/admin";
import { serverClient } from "@/lib/supabase/server";

const fail = (message: string): Result => ({ ok: false, message });

export async function signIn(form: FormData): Promise<Result> {
  const db = await serverClient();
  const { data, error } = await db.auth.signInWithPassword({
    email: String(form.get("email") ?? "").trim().toLowerCase(),
    password: String(form.get("password") ?? ""),
  });
  if (error?.code === "invalid_credentials") return fail("That email and password don’t match.");
  if (error?.status === 429) return fail("Too many tries. Wait a few minutes, then try again.");
  if (error) {
    console.error(error);
    return fail("Sign-in isn’t working right now. Try again in a few minutes.");
  }

  const { data: me } = await db.from("admins").select("must_change_password").eq("user_id", data.user.id).maybeSingle();
  if (!me) {
    await db.auth.signOut();
    return fail("That account isn’t an admin.");
  }
  return { ok: true, message: "Signed in", goTo: me.must_change_password ? "/password" : "/admin" };
}

export async function setPassword(form: FormData): Promise<Result> {
  const { db, id } = await currentAdmin();
  const password = String(form.get("password") ?? "");
  if (password.length < 12) return fail("Use at least 12 characters.");
  if (password !== form.get("repeat")) return fail("The two passwords don’t match.");
  const { error } = await db.auth.updateUser({ password });
  if (error?.code === "same_password") return fail("Choose a password you aren’t already using.");
  if (error?.code === "weak_password") return fail("That password is too easy to guess. Try a longer one.");
  if (error) {
    console.error(error);
    return fail("The password didn’t save. Sign out, sign in again and retry.");
  }
  const { error: flag } = await db.from("admins").update({ must_change_password: false }).eq("user_id", id);
  if (flag) {
    console.error(flag);
    return fail("The password saved, but something else went wrong. Sign in again.");
  }
  return { ok: true, message: "Password saved", goTo: "/admin" };
}
