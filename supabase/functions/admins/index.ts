// Creates, resets and removes admin accounts. This is the only code that holds
// the project's secret key, and it acts only for someone who is already an admin.
import { createClient } from "npm:@supabase/supabase-js@2.121.0";

const url = Deno.env.get("SUPABASE_URL")!;
const keys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}");
const secret: string = keys.default ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

const reply = (status: number, body: Record<string, unknown>) => Response.json(body, { status });
const refuse = (message: string) => reply(200, { ok: false, message });

/** Four groups of four, without characters that are easy to misread. */
function temporaryPassword(): string {
  const letters = "abcdefghjkmnpqrstuvwxyz23456789";
  let out = "";
  while (out.replaceAll("-", "").length < 16) {
    const [byte] = crypto.getRandomValues(new Uint8Array(1));
    if (byte >= 248) continue; // keeps every character equally likely
    if (out.length % 5 === 4) out += "-";
    out += letters[byte % letters.length];
  }
  return out;
}

Deno.serve(async (request) => {
  if (request.method !== "POST") return reply(405, { ok: false, message: "Use POST." });

  const db = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
  const token = request.headers.get("Authorization")?.replace(/^Bearer /i, "") ?? "";
  const { data: caller } = await db.auth.getUser(token);
  if (!caller?.user) return reply(401, { ok: false, message: "Sign in first." });
  const { data: me } = await db.from("admins").select("user_id, must_change_password")
    .eq("user_id", caller.user.id).maybeSingle();
  if (!me || me.must_change_password) return reply(403, { ok: false, message: "Admins only." });

  const input = await request.json().catch(() => ({}));

  if (input.action === "create") {
    const email = String(input.email ?? "").trim().toLowerCase();
    const name = String(input.name ?? "").trim().slice(0, 120);
    if (!/^\S+@\S+\.\S+$/.test(email)) return refuse("Enter a full email address.");
    const password = temporaryPassword();
    const made = await db.auth.admin.createUser({ email, password, email_confirm: true });
    let id = made.data.user?.id;
    if (made.error?.code === "email_exists") {
      // Someone who used to be an admin. Bring their old account back with a new password.
      const { data: current } = await db.from("admins").select("user_id").eq("email", email).maybeSingle();
      if (current) return refuse("That person is already an admin.");
      const { data: list } = await db.auth.admin.listUsers({ perPage: 1000 });
      id = list.users.find((u) => u.email?.toLowerCase() === email)?.id;
      const { error } = id ? await db.auth.admin.updateUserById(id, { password, email_confirm: true }) : made;
      if (error) id = undefined;
    }
    const { error: failed } = id
      ? await db.from("admins").insert({ user_id: id, email, name })
      : { error: made.error };
    if (!id || failed) {
      console.error(failed);
      return refuse("The account couldn’t be created. Try again.");
    }
    return reply(200, { ok: true, email, password });
  }

  const id = String(input.user_id ?? "");
  if (id === me.user_id) return refuse("Ask another admin to do that for your own account.");
  const { data: target } = await db.from("admins").select("user_id, email").eq("user_id", id).maybeSingle();
  if (!target) return refuse("That person is no longer an admin.");

  if (input.action === "reset") {
    // Set the flag first, so a temporary password can never be left as a permanent one.
    const { error: flag } = await db.from("admins").update({ must_change_password: true }).eq("user_id", id);
    const password = temporaryPassword();
    const { error } = flag ? { error: flag } : await db.auth.admin.updateUserById(id, { password });
    if (error) {
      console.error(error);
      return refuse("The password couldn’t be reset. Try again.");
    }
    return reply(200, { ok: true, email: target.email, password });
  }

  if (input.action === "remove") {
    // This ends their access. Every database rule checks this table.
    const { error } = await db.from("admins").delete().eq("user_id", id);
    if (error) {
      console.error(error);
      return refuse("That account couldn’t be removed. Try again.");
    }
    // Supabase won't delete a login that has uploaded files. What's left can't do anything.
    const { error: kept } = await db.auth.admin.deleteUser(id);
    if (kept) console.warn(`Login kept for ${id}: ${kept.message}`);
    return reply(200, { ok: true });
  }

  return refuse("Unknown request.");
});
