"use server";

import { done, explain, fail, text, type Result } from "@/lib/action";
import { requireAdmin } from "@/lib/admin";
import { STARTER, type Criterion } from "@/lib/cycles";
import { splitList } from "@/lib/format";
import { fromInput } from "@/lib/time";
import type { Question } from "@/supabase/functions/applications/rules";

function cycleFields(form: FormData) {
  const opens = fromInput(text(form, "opens_at"));
  const closes = fromInput(text(form, "closes_at"));
  const due = fromInput(text(form, "review_due_at"));
  if (!text(form, "title")) return "Name the cycle.";
  if (!opens || !closes || !due) return "Set all three dates.";
  if (closes <= opens) return "The closing time has to be after the opening time.";
  if (due <= closes) return "The review deadline has to be after applications close.";
  return { title: text(form, "title"), opens_at: opens, closes_at: closes, review_due_at: due };
}

export async function createCycle(form: FormData): Promise<Result> {
  const { db } = await requireAdmin();
  const row = cycleFields(form);
  if (typeof row === "string") return fail(row);

  const from = text(form, "copy_from");
  let { questions, criteria }: { questions: Omit<Question, "id" | "sort">[]; criteria: Omit<Criterion, "id" | "sort">[] } = STARTER;
  let extra = {};
  if (from) {
    const [cycle, q, c] = await Promise.all([
      db.from("application_cycles").select("intro, returning_enabled").eq("id", from).maybeSingle(),
      db.from("cycle_questions").select("*").eq("cycle_id", from).order("sort", { ascending: true }).returns<Question[]>(),
      db.from("cycle_criteria").select("*").eq("cycle_id", from).order("sort", { ascending: true }).returns<Criterion[]>(),
    ]);
    if (!cycle.data || !q.data || !c.data) return fail("That cycle couldn’t be copied. Try again.");
    questions = q.data;
    criteria = c.data;
    extra = { intro: cycle.data.intro, returning_enabled: cycle.data.returning_enabled };
  }

  const id = crypto.randomUUID();
  const { error } = await db.from("application_cycles").insert({ id, ...row, ...extra });
  if (error) return explain(error);
  const { error: failed } = await db.rpc("save_cycle_form", {
    target: id,
    questions: questions.map((q, sort) => ({
      id: crypto.randomUUID(), sort, kind: q.kind, label: q.label, help: q.help, required: q.required,
      options: q.options, word_limit: q.word_limit, returning_mode: q.returning_mode,
    })),
    criteria: criteria.map((c, sort) => ({ id: crypto.randomUUID(), sort, name: c.name, levels: c.levels })),
  });
  if (failed) {
    await db.from("application_cycles").delete().eq("id", id);
    return explain(failed);
  }
  return done("Cycle added", `/admin/applications/${id}/edit`);
}

export async function saveCycle(form: FormData): Promise<Result> {
  const { db } = await requireAdmin();
  const row = cycleFields(form);
  if (typeof row === "string") return fail(row);
  const { data, error } = await db.from("application_cycles").update({
    ...row,
    intro: text(form, "intro").replace(/\r\n/g, "\n"),
    returning_enabled: form.get("returning_enabled") === "on",
  }).eq("id", text(form, "id")).select("id");
  if (error || !data?.length) return explain(error);
  return done("Dates and details saved");
}

export async function setReady(form: FormData): Promise<Result> {
  const { db } = await requireAdmin();
  const ready = text(form, "ready") === "yes";
  const { data, error } = await db.from("application_cycles").update({ ready }).eq("id", text(form, "id")).select("id");
  if (error || !data?.length) return explain(error);
  return done(ready ? "Form published" : "Form is a draft again");
}

export async function deleteCycle(form: FormData): Promise<Result> {
  const { db } = await requireAdmin();
  const { data, error } = await db.from("application_cycles").delete().eq("id", text(form, "id")).select("id");
  if (error || !data?.length) return explain(error);
  return done("Cycle deleted", "/admin/applications");
}

const NEEDS_OPTIONS = ["single", "multiple", "ranked"];

export async function saveForm(form: FormData): Promise<Result> {
  const { db } = await requireAdmin();
  let questions: Question[];
  let criteria: Criterion[];
  try {
    questions = JSON.parse(text(form, "questions"));
    criteria = JSON.parse(text(form, "criteria"));
  } catch {
    return fail("The form couldn’t be read. Reload the page and try again.");
  }
  for (const [i, q] of questions.entries()) {
    const which = `Question ${i + 1}`;
    if (!q.label.trim()) return fail(`${which} has no wording.`);
    const options = q.options.map((o) => o.trim()).filter(Boolean);
    if (NEEDS_OPTIONS.includes(q.kind) && options.length < 2) return fail(`${which} needs at least two options.`);
    if (new Set(options).size !== options.length) return fail(`${which} lists the same option twice.`);
    if (q.word_limit !== null && !(q.word_limit >= 1 && q.word_limit <= 5000)) return fail(`${which} needs a word limit between 1 and 5,000, or none.`);
  }
  if (!criteria.length) return fail("Keep at least one rubric criterion.");
  if (criteria.some((c) => !c.name.trim())) return fail("Name every rubric criterion.");

  const { error } = await db.rpc("save_cycle_form", {
    target: text(form, "id"),
    questions: questions.map((q, sort) => ({
      id: q.id, sort, kind: q.kind, label: q.label.trim(), help: q.help.trim(), required: q.required,
      options: NEEDS_OPTIONS.includes(q.kind) ? q.options.map((o) => o.trim()).filter(Boolean) : [],
      word_limit: q.kind === "long" ? q.word_limit : null, returning_mode: q.returning_mode,
    })),
    criteria: criteria.map((c, sort) => ({ id: c.id, sort, name: c.name.trim(), levels: c.levels.map((l) => l.trim()) })),
  });
  if (error) return explain(error);
  return done("Form saved");
}

export async function saveReview(form: FormData): Promise<Result> {
  const { db, id: me } = await requireAdmin();
  const application = text(form, "application_id");
  const cycle = text(form, "cycle_id");
  const sittingOut = form.get("sitting_out") === "on";
  const scores: Record<string, number> = {};
  for (const [key, value] of form.entries()) {
    if (key.startsWith("score:")) scores[key.slice(6)] = Number(value);
  }
  const row = { sitting_out: sittingOut, scores: sittingOut ? {} : scores, comment: text(form, "comment").slice(0, 5000) };
  const { data: mine } = await db.from("reviews").select("application_id")
    .eq("application_id", application).eq("reviewer_id", me).limit(1);
  const { data, error } = mine?.length
    ? await db.from("reviews").update(row).eq("application_id", application).eq("reviewer_id", me).select("application_id")
    : await db.from("reviews").insert({ ...row, application_id: application, cycle_id: cycle, reviewer_id: me }).select("application_id");
  if (error || !data?.length) return explain(error);
  const next = text(form, "next");
  return done("Review saved", next ? `/admin/applications/${cycle}/${next}` : `/admin/applications/${cycle}`);
}

export async function dropReviewer(form: FormData): Promise<Result> {
  const { db } = await requireAdmin();
  const { data, error } = await db.from("cycle_reviewers").update({ dropped: true })
    .eq("cycle_id", text(form, "cycle_id")).eq("user_id", text(form, "user_id")).select("user_id");
  if (error || !data?.length) return explain(error);
  return done("Reviewer dropped");
}

export async function decide(application: string, decision: string): Promise<Result> {
  const { db } = await requireAdmin();
  const value = ["accepted", "waitlisted", "declined"].includes(decision) ? decision : null;
  const { data, error } = await db.from("applications").update({ decision: value }).eq("id", application).select("id");
  if (error || !data?.length) return explain(error);
  return done("Decision saved");
}

export async function deleteApplication(form: FormData): Promise<Result> {
  const { db } = await requireAdmin();
  const id = text(form, "id");
  const { data: old } = await db.from("applications").select("cycle_id, answers").eq("id", id).maybeSingle();
  const { data, error } = await db.from("applications").delete().eq("id", id).select("id");
  if (error || !data?.length || !old) return explain(error);
  const paths = Object.values(old.answers as Record<string, unknown>)
    .flatMap((a) => (typeof a === "object" && a !== null && "path" in a ? [String(a.path)] : []));
  if (paths.length) {
    const { error: kept } = await db.storage.from("applications").remove(paths);
    if (kept) return fail("The application is gone, but its files couldn’t be deleted. Remove them in Supabase under Storage.");
  }
  return done("Application deleted", `/admin/applications/${old.cycle_id}`);
}

/** Adds accepted applicants to a masthead section, skipping names already in it. */
export async function addToMasthead(form: FormData): Promise<Result> {
  const { db } = await requireAdmin();
  const section = text(form, "section_id");
  const chosen = new Set(splitList(form.getAll("person").join(",")));
  const { data: people } = await db.from("applications").select("id, name")
    .eq("cycle_id", text(form, "cycle_id")).eq("decision", "accepted").order("name", { ascending: true });
  const { data: there } = await db.from("masthead_members").select("name, sort").eq("section_id", section);
  if (!people || !there) return fail("The masthead couldn’t be loaded. Try again.");
  const taken = new Set(there.map((m) => m.name.toLowerCase()));
  let sort = Math.max(0, ...there.map((m) => m.sort));
  const rows = people.filter((p) => chosen.has(p.id) && !taken.has(p.name.toLowerCase()))
    .map((p) => ({ section_id: section, name: p.name.slice(0, 120), sort: ++sort }));
  if (!rows.length) return fail("Choose someone who isn’t in that section yet.");
  const { error } = await db.from("masthead_members").insert(rows);
  if (error) return explain(error);
  return done(`Added ${rows.length} to the masthead`);
}
