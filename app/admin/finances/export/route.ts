import { csvFile } from "@/lib/action";
import { loadFinances } from "@/lib/finances";

const amount = (cents: number) => (cents / 100).toFixed(2);

export async function GET(request: Request) {
  const { term, termDues, termEntries } = await loadFinances(new URL(request.url).searchParams.get("term") ?? undefined);
  if (!term) return new Response("Not found", { status: 404 });
  return csvFile([
    ["Date", "Type", "Description", "Category", "Amount", "Recorded by", "Status"],
    ...termEntries.map((e) => [
      e.happened_on, e.kind === "in" ? "Money in" : "Money spent", e.description, e.category,
      amount(e.kind === "in" ? e.amount_cents : -e.amount_cents), e.added_by, e.removed ? `Removed by ${e.removed_by}` : "",
    ]),
    ...termDues.map((d) => [
      d.marked_at && d.paid ? d.marked_at.slice(0, 10) : "", "Dues", d.name, d.method, amount(d.amount_cents),
      d.paid ? d.marked_by : "", d.paid ? "Paid" : "Unpaid",
    ]),
  ], `ULJ finances ${term.name}`);
}
