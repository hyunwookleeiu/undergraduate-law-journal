import "server-only";
import { requireAdmin } from "./admin";
import { fetchAll } from "./all";
import type { Due, Entry, FinanceTerm } from "./money";

/** Everything, because the balance covers all terms. Loads the chosen term, or the newest. */
export async function loadFinances(wanted?: string) {
  const { db } = await requireAdmin();
  const [terms, dues, entries] = await Promise.all([
    fetchAll<FinanceTerm>((a, b) => db.from("finance_terms").select("*").order("created_at", { ascending: false }).order("id").range(a, b)),
    fetchAll<Due>((a, b) => db.from("dues").select("*").order("name").order("id").range(a, b)),
    fetchAll<Entry>((a, b) => db.from("ledger").select("*")
      .order("happened_on", { ascending: false }).order("created_at", { ascending: false }).order("id").range(a, b)),
  ]);
  const term = terms.find((t) => t.id === wanted) ?? terms[0];
  return {
    db, terms, dues, entries, term,
    termDues: dues.filter((d) => d.term_id === term?.id),
    termEntries: entries.filter((e) => e.term_id === term?.id),
  };
}
