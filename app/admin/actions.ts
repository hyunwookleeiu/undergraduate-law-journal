"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/admin";
import { PDF_BUCKET } from "@/lib/env";
import { slugify, splitList } from "@/lib/format";
import { serverClient } from "@/lib/supabase/server";
import type { Step, Term } from "@/lib/types";

export type Result = {
  ok: boolean;
  message: string;
  goTo?: string;
  /** A new account's login, shown once. */
  credentials?: { email: string; password: string };
};

const done = (message: string, goTo?: string): Result => {
  revalidatePath("/", "layout"); // refresh every public page
  return { ok: true, message, goTo };
};
const fail = (message: string): Result => ({ ok: false, message });

type DbError = { code?: string; message: string } | null;
function explain(error: DbError, duplicate = "That already exists."): Result {
  if (error?.code === "23505") return fail(duplicate);
  if (error?.code === "23503") return fail("Something else still uses this, so it can’t be deleted.");
  if (error?.code === "P0001") return fail(error.message);
  if (error) console.error(error);
  return fail("That didn’t save. Check the fields and try again.");
}

const text = (f: FormData, name: string) => String(f.get(name) ?? "").trim();
const whole = (f: FormData, name: string) => {
  const raw = text(f, name);
  return raw === "" ? null : Number(raw);
};

type Db = Awaited<ReturnType<typeof requireAdmin>>["db"];
async function freeSlug(db: Db, table: "articles" | "posts", title: string) {
  const base = slugify(title);
  const { data } = await db.from(table).select("slug").like("slug", `${base}%`);
  const taken = new Set((data ?? []).map((r) => r.slug));
  if (!taken.has(base)) return base;
  let n = 2;
  while (taken.has(`${base}-${n}`)) n++;
  return `${base}-${n}`;
}

export async function signOut() {
  const db = await serverClient();
  await db.auth.signOut();
  redirect("/login");
}

/* Issues */

export async function saveIssue(form: FormData): Promise<Result> {
  const { db } = await requireAdmin();
  const id = text(form, "id");
  const row = {
    volume: whole(form, "volume"),
    number: whole(form, "number"),
    term: text(form, "term"),
    year: whole(form, "year"),
    published: form.get("published") === "on",
  };
  if (!row.volume || !row.number || !row.year || !row.term) return fail("Fill in volume, issue number, term and year.");
  const { data, error } = id
    ? await db.from("issues").update(row).eq("id", id).select("id")
    : await db.from("issues").insert(row).select("id");
  if (error || !data?.length) return explain(error, "That volume and issue number already exist.");
  return done(id ? "Issue saved" : "Issue added");
}

export async function deleteIssue(form: FormData): Promise<Result> {
  const { db } = await requireAdmin();
  const { data, error } = await db.from("issues").delete().eq("id", text(form, "id")).select("id");
  if (error?.code === "23503") return fail("Move or delete this issue’s articles first.");
  if (error || !data?.length) return explain(error);
  return done("Issue deleted");
}

/* Articles */

export async function saveArticle(form: FormData): Promise<Result> {
  const { db } = await requireAdmin();
  const id = text(form, "id");
  const intent = text(form, "intent");
  const pdf = text(form, "pdf_path") || null;
  const row: Record<string, unknown> = {
    issue_id: text(form, "issue_id"),
    kind: text(form, "kind"),
    title: text(form, "title"),
    authors: splitList(text(form, "authors")),
    abstract: text(form, "abstract").replace(/\r\n/g, "\n"),
    topics: splitList(text(form, "topics")),
    first_page: whole(form, "first_page"),
    last_page: whole(form, "last_page"),
    sort: whole(form, "sort") ?? 0,
    pdf_path: pdf,
  };
  if (!row.issue_id) return fail("Choose an issue.");
  if (!row.title) return fail("Add a title.");
  if (!(row.authors as string[]).length) return fail("Add at least one author.");
  if (row.first_page && row.last_page && Number(row.last_page) < Number(row.first_page)) {
    return fail("The last page comes before the first page.");
  }
  if (pdf && !/^[0-9a-f-]{36}\.pdf$/.test(pdf)) return fail("Upload the PDF again.");
  if (intent === "publish") row.published = true;
  if (intent === "unpublish") row.published = false;

  if (!id) {
    row.slug = await freeSlug(db, "articles", String(row.title));
    const { data, error } = await db.from("articles").insert(row).select("id");
    if (error || !data?.length) return explain(error);
    return done(row.published ? "Article published" : "Draft saved", `/admin/articles/${data[0].id}`);
  }

  const { data: old } = await db.from("articles").select("pdf_path").eq("id", id).maybeSingle();
  const { data, error } = await db.from("articles").update(row).eq("id", id).select("id");
  if (error || !data?.length) return explain(error);
  if (old?.pdf_path && old.pdf_path !== pdf) await db.storage.from(PDF_BUCKET).remove([old.pdf_path]);
  return done(intent === "publish" ? "Article published" : intent === "unpublish" ? "Article unpublished" : "Article saved");
}

export async function deleteArticle(form: FormData): Promise<Result> {
  const { db } = await requireAdmin();
  const { data, error } = await db.from("articles").delete().eq("id", text(form, "id")).select("pdf_path");
  if (error || !data?.length) return explain(error);
  if (data[0].pdf_path) await db.storage.from(PDF_BUCKET).remove([data[0].pdf_path]);
  return done("Article deleted", "/admin");
}

/* Posts */

export async function savePost(form: FormData): Promise<Result> {
  const { db } = await requireAdmin();
  const id = text(form, "id");
  const intent = text(form, "intent");
  const row: Record<string, unknown> = {
    title: text(form, "title"),
    authors: splitList(text(form, "authors")),
    editor: text(form, "editor"),
    summary: text(form, "summary"),
    topics: splitList(text(form, "topics")),
    body: String(form.get("body") ?? "").replace(/\r\n/g, "\n"),
    published_on: text(form, "published_on") || null,
  };
  if (!row.title) return fail("Add a title.");
  if (!(row.authors as string[]).length) return fail("Add at least one author.");
  if (intent === "publish") {
    if (!String(row.body).trim()) return fail("Write the post before publishing it.");
    row.published = true;
    row.published_on ??= new Date().toLocaleDateString("en-CA", { timeZone: "America/Indiana/Indianapolis" });
  }
  if (intent === "unpublish") row.published = false;

  if (!id) {
    row.slug = await freeSlug(db, "posts", String(row.title));
    const { data, error } = await db.from("posts").insert(row).select("id");
    if (error || !data?.length) return explain(error);
    return done(row.published ? "Post published" : "Draft saved", `/admin/docket/${data[0].id}`);
  }
  const { data, error } = await db.from("posts").update(row).eq("id", id).select("id");
  if (error || !data?.length) return explain(error);
  return done(intent === "publish" ? "Post published" : intent === "unpublish" ? "Post unpublished" : "Post saved");
}

export async function deletePost(form: FormData): Promise<Result> {
  const { db } = await requireAdmin();
  const { data, error } = await db.from("posts").delete().eq("id", text(form, "id")).select("id");
  if (error || !data?.length) return explain(error);
  return done("Post deleted", "/admin/docket");
}

/* Masthead */

async function nextSort(db: Db, table: "masthead_sections" | "masthead_members", section?: string) {
  let query = db.from(table).select("sort").order("sort", { ascending: false }).limit(1);
  if (section) query = query.eq("section_id", section);
  const { data } = await query;
  return (data?.[0]?.sort ?? 0) + 1;
}

export async function saveSection(form: FormData): Promise<Result> {
  const { db } = await requireAdmin();
  const id = text(form, "id");
  const row = { title: text(form, "title"), empty_note: text(form, "empty_note") };
  if (!row.title) return fail("Name the section.");
  const { data, error } = id
    ? await db.from("masthead_sections").update(row).eq("id", id).select("id")
    : await db.from("masthead_sections").insert({ ...row, sort: await nextSort(db, "masthead_sections") }).select("id");
  if (error || !data?.length) return explain(error);
  return done(id ? "Section saved" : "Section added");
}

export async function deleteSection(form: FormData): Promise<Result> {
  const { db } = await requireAdmin();
  const { data, error } = await db.from("masthead_sections").delete().eq("id", text(form, "id")).select("id");
  if (error || !data?.length) return explain(error);
  return done("Section deleted");
}

export async function saveMember(form: FormData): Promise<Result> {
  const { db } = await requireAdmin();
  const id = text(form, "id");
  const section = text(form, "section_id");
  const row = { name: text(form, "name"), role: text(form, "role"), note: text(form, "note") };
  if (!row.name) return fail("Add a name.");
  const { data, error } = id
    ? await db.from("masthead_members").update(row).eq("id", id).select("id")
    : await db.from("masthead_members")
        .insert({ ...row, section_id: section, sort: await nextSort(db, "masthead_members", section) }).select("id");
  if (error || !data?.length) return explain(error);
  return done(id ? "Saved" : "Added");
}

export async function deleteMember(form: FormData): Promise<Result> {
  const { db } = await requireAdmin();
  const { data, error } = await db.from("masthead_members").delete().eq("id", text(form, "id")).select("id");
  if (error || !data?.length) return explain(error);
  return done("Removed");
}

export async function moveMember(form: FormData): Promise<Result> {
  const { db } = await requireAdmin();
  const { data } = await db.from("masthead_members").select("id, sort")
    .eq("section_id", text(form, "section_id")).order("sort", { ascending: true });
  const list = data ?? [];
  const from = list.findIndex((m) => m.id === text(form, "id"));
  const to = from + (text(form, "direction") === "up" ? -1 : 1);
  if (from < 0 || to < 0 || to >= list.length) return fail("Can’t move that further.");
  [list[from], list[to]] = [list[to], list[from]];
  const results = await Promise.all(
    list.map((m, i) => db.from("masthead_members").update({ sort: i + 1 }).eq("id", m.id).select("id")),
  );
  const bad = results.find((r) => r.error || !r.data?.length);
  return bad ? explain(bad.error) : done("Moved");
}

/* Recruitment and site details */

function pairs<T>(raw: string, keys: (keyof T & string)[]): T[] {
  const list: unknown = JSON.parse(raw || "[]");
  if (!Array.isArray(list)) return [];
  return list
    .map((x) => Object.fromEntries(keys.map((k) => [k, String(x?.[k] ?? "").trim()])))
    .filter((x) => x[keys[0]]) as T[];
}

export async function saveSettings(form: FormData): Promise<Result> {
  const { db } = await requireAdmin();
  const url = text(form, "application_url");
  if (url && !/^https:\/\/\S+$/.test(url)) return fail("The application link has to start with https://");
  const { data, error } = await db.from("site_settings").update({
    recruitment_open: form.get("recruitment_open") === "on",
    recruitment_term: text(form, "recruitment_term"),
    application_url: url,
    recruitment_steps: pairs<Step>(text(form, "recruitment_steps"), ["title", "when", "detail"]),
    member_terms: pairs<Term>(text(form, "member_terms"), ["label", "value"]),
    masthead_volume: text(form, "masthead_volume"),
    citation_name: text(form, "citation_name"),
  }).eq("id", true).select("id");
  if (error || !data?.length) return explain(error);
  return done("Saved");
}

/* Admins. Accounts are managed by supabase/functions/admins, which holds the secret key. */

type AccountReply = { ok: boolean; message?: string; email?: string; password?: string };

async function manageAccount(body: Record<string, string>): Promise<AccountReply> {
  const { db } = await requireAdmin();
  const { data, error } = await db.functions.invoke<AccountReply>("admins", { body });
  if (error || !data) {
    console.error(error);
    return { ok: false, message: "Accounts can’t be changed right now. Try again in a few minutes." };
  }
  return data;
}

function withLogin(reply: AccountReply, message: string): Result {
  if (!reply.ok || !reply.email || !reply.password) return fail(reply.message ?? "That didn’t work. Try again.");
  return { ok: true, message, credentials: { email: reply.email, password: reply.password } };
}

export async function addAdmin(form: FormData): Promise<Result> {
  return withLogin(
    await manageAccount({ action: "create", email: text(form, "email"), name: text(form, "name") }),
    "Account created",
  );
}

export async function resetAdmin(form: FormData): Promise<Result> {
  return withLogin(await manageAccount({ action: "reset", user_id: text(form, "user_id") }), "Password reset");
}

export async function removeAdmin(form: FormData): Promise<Result> {
  const reply = await manageAccount({ action: "remove", user_id: text(form, "user_id") });
  return reply.ok ? { ok: true, message: "Admin removed" } : fail(reply.message ?? "That didn’t work. Try again.");
}
