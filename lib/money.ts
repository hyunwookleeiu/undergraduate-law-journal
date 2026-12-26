export type FinanceTerm = { id: string; name: string; dues_cents: number; budget_cents: number | null; created_at: string };
export type Due = {
  id: string;
  term_id: string;
  name: string;
  amount_cents: number;
  paid: boolean;
  method: string;
  marked_by: string;
  marked_at: string | null;
};
export type Entry = {
  id: string;
  term_id: string;
  kind: "in" | "out";
  happened_on: string;
  description: string;
  category: string;
  amount_cents: number;
  added_by: string;
  removed: boolean;
  removed_by: string;
};

export const METHODS = ["Venmo", "Zelle", "Cash", "Other"] as const;

export const dollars = (cents: number) =>
  (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });

const add = (list: { amount_cents: number }[]) => list.reduce((sum, x) => sum + x.amount_cents, 0);

export function totals(entries: Entry[], dues: Due[]) {
  const live = entries.filter((e) => !e.removed);
  const collected = add(dues.filter((d) => d.paid));
  const otherIncome = add(live.filter((e) => e.kind === "in"));
  const spent = add(live.filter((e) => e.kind === "out"));
  return { collected, otherIncome, spent, balance: collected + otherIncome - spent };
}
