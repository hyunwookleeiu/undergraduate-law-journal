"use server";

import { cents, done, explain, fail, text, type Result } from "@/lib/action";
import { requireAdmin } from "@/lib/admin";
import { METHODS } from "@/lib/money";

function termFields(form: FormData) {
  const dues = cents(text(form, "dues"));
  const rawBudget = text(form, "budget");
  const budget = rawBudget ? cents(rawBudget) : null;
  if (!text(form, "name")) return "Name the term.";
  if (dues === null) return "Enter dues as an amount, such as 10.";
  if (rawBudget && budget === null) return "Enter the budget as an amount, such as 500.";
  return { name: text(form, "name"), dues_cents: dues, budget_cents: budget };
}

export async function saveTerm(form: FormData): Promise<Result> {
  const { db } = await requireAdmin();
  const id = text(form, "id");
  const row = termFields(form);
  if (typeof row === "string") return fail(row);
  const { data, error } = id
    ? await db.from("finance_terms").update(row).eq("id", id).select("id")
    : await db.from("finance_terms").insert(row).select("id");
  if (error || !data?.length) return explain(error, "A term with that name already exists.");
  return done(id ? "Term saved" : "Term added", id ? undefined : `/admin/finances?term=${data[0].id}`);
}

export async function deleteTerm(form: FormData): Promise<Result> {
  const { db } = await requireAdmin();
  const { data, error } = await db.from("finance_terms").delete().eq("id", text(form, "id")).select("id");
  if (error?.code === "23503") return fail("This term has dues or entries, so it can’t be deleted.");
  if (error || !data?.length) return explain(error);
  return done("Term deleted", "/admin/finances");
}

/** Adds names to a term's checklist, skipping anyone already on it. */
export async function addPeople(form: FormData): Promise<Result> {
  const { db } = await requireAdmin();
  const term = text(form, "term_id");
  const source = text(form, "source");
  let names: string[];
  if (source === "masthead") {
    const [{ data: sections }, { data: members }] = await Promise.all([
      db.from("masthead_sections").select("id, title"), db.from("masthead_members").select("name, section_id"),
    ]);
    // The faculty advisor and past presidents don't pay dues.
    const skip = new Set((sections ?? []).filter((s) => /faculty|advis|past|former/i.test(s.title)).map((s) => s.id));
    names = (members ?? []).filter((m) => !skip.has(m.section_id)).map((m) => m.name);
  } else if (source) {
    const { data } = await db.from("dues").select("name").eq("term_id", source);
    names = (data ?? []).map((d) => d.name);
  } else {
    names = text(form, "names").split(/\r?\n/);
  }
  const { data: chosen } = await db.from("finance_terms").select("dues_cents").eq("id", term).maybeSingle();
  const { data: current } = await db.from("dues").select("name").eq("term_id", term);
  if (!chosen || !current) return fail("That term couldn’t be found. Reload the page.");

  const seen = new Set(current.map((d) => d.name.toLowerCase()));
  const rows = [];
  for (const raw of names) {
    const name = raw.trim().replace(/\s+/g, " ").slice(0, 120);
    if (!name || seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase());
    rows.push({ term_id: term, name, amount_cents: chosen.dues_cents });
  }
  if (!rows.length) return fail("There was nobody new to add.");
  const { error } = await db.from("dues").insert(rows);
  if (error) return explain(error);
  return done(`Added ${rows.length} ${rows.length === 1 ? "person" : "people"}`);
}

export async function markDues(id: string, paid: boolean, method: string): Promise<Result> {
  const { db } = await requireAdmin();
  const how = METHODS.find((m) => m === method) ?? "";
  const { data, error } = await db.from("dues").update({ paid, method: paid ? how : "" }).eq("id", id).select("id");
  if (error || !data?.length) return explain(error);
  return done(paid ? "Marked as paid" : "Marked as unpaid");
}

export async function removePerson(id: string): Promise<Result> {
  const { db } = await requireAdmin();
  const { data, error } = await db.from("dues").delete().eq("id", id).select("id");
  if (error || !data?.length) return explain(error);
  return done("Removed");
}

export async function addEntry(form: FormData): Promise<Result> {
  const { db } = await requireAdmin();
  const amount = cents(text(form, "amount"));
  const row = {
    term_id: text(form, "term_id"),
    kind: text(form, "kind") === "in" ? "in" : "out",
    happened_on: text(form, "happened_on"),
    description: text(form, "description"),
    category: text(form, "category"),
    amount_cents: amount,
  };
  if (!amount) return fail("Enter an amount above zero, such as 42.50.");
  if (!row.description) return fail("Say what this was for.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(row.happened_on)) return fail("Choose a date.");
  const { data, error } = await db.from("ledger").insert(row).select("id");
  if (error || !data?.length) return explain(error);
  return done(row.kind === "in" ? "Income added" : "Expense added");
}

export async function removeEntry(form: FormData): Promise<Result> {
  const { db } = await requireAdmin();
  const { data, error } = await db.from("ledger").update({ removed: true }).eq("id", text(form, "id")).select("id");
  if (error || !data?.length) return explain(error);
  return done("Entry removed");
}
