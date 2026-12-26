import type { Metadata } from "next";
import FinanceNav from "@/components/admin/FinanceNav";
import { Field, Form, Text } from "@/components/admin/Form";
import TermForm from "@/components/admin/TermForm";
import { loadFinances } from "@/lib/finances";
import { longDate } from "@/lib/format";
import { dollars, totals } from "@/lib/money";
import { ZONE } from "@/lib/time";
import { addEntry, removeEntry } from "./actions";

export const metadata: Metadata = { title: "Finances" };

export default async function Finances({ searchParams }: { searchParams: Promise<{ term?: string }> }) {
  const { terms, term, dues, entries, termDues, termEntries } = await loadFinances((await searchParams).term);
  if (!term) {
    return (
      <>
        <h1>Finances</h1>
        <p className="lead">Track dues, income and spending by term. Only admins can see this.</p>
        <section className="admin-group"><h2>Add your first term</h2><TermForm /></section>
      </>
    );
  }

  const all = totals(entries, dues);
  const now = totals(termEntries, termDues);
  const left = term.budget_cents === null ? null : term.budget_cents - now.spent;
  const spending = termEntries.filter((e) => e.kind === "out" && !e.removed);
  const categories = [...new Set(entries.map((e) => e.category).filter(Boolean))].sort();
  const byCategory = [...new Set(spending.map((e) => e.category))]
    .map((name) => ({ name: name || "No category", cents: spending.filter((e) => e.category === name).reduce((s, e) => s + e.amount_cents, 0) }))
    .sort((a, b) => b.cents - a.cents);
  const today = new Date().toLocaleDateString("en-CA", { timeZone: ZONE });

  return (
    <>
      <div className="admin-head">
        <h1>Finances</h1>
        <a href={`/admin/finances/export?term=${term.id}`}>Download {term.name} (CSV)</a>
      </div>
      <FinanceNav here="money" terms={terms} term={term} />

      <dl className="facts money">
        <div><dt>Balance now</dt><dd><strong>{dollars(all.balance)}</strong><span className="small block">All terms: money in, minus money spent</span></dd></div>
        <div><dt>Budget left, {term.name}</dt><dd>{left === null ? "No budget set" : <><strong className={left < 0 ? "is-over" : undefined}>{left < 0 ? `${dollars(-left)} over` : dollars(left)}</strong> of {dollars(term.budget_cents!)}</>}</dd></div>
        <div><dt>Spent, {term.name}</dt><dd>{dollars(now.spent)}</dd></div>
        <div><dt>Dues collected, {term.name}</dt><dd>{dollars(now.collected)}<span className="small block">{termDues.filter((d) => d.paid).length} of {termDues.length} people paid</span></dd></div>
        <div><dt>Other income, {term.name}</dt><dd>{dollars(now.otherIncome)}</dd></div>
      </dl>

      <section className="admin-group">
        <h2>Add income or spending</h2>
        <Form action={addEntry} reset>
          <input type="hidden" name="term_id" value={term.id} />
          <div className="field-row">
            <Field label="Type"><select name="kind" defaultValue="out"><option value="out">Money spent</option><option value="in">Money in</option></select></Field>
            <Text label="Amount ($)" name="amount" inputMode="decimal" required />
            <Text label="Date" name="happened_on" type="date" defaultValue={today} required />
          </div>
          <div className="field-row">
            <Text label="What for" name="description" maxLength={300} placeholder="Pizza for the call-out meeting" required />
            <Text label="Category" name="category" list="categories" maxLength={60} placeholder="Food, printing, events" />
          </div>
          <datalist id="categories">{categories.map((c) => <option key={c} value={c} />)}</datalist>
          <button className="button">Add entry</button>
        </Form>
        <p className="small note">Don’t add dues here. Ticking someone off the dues list counts it. To enter the money you already have, add it once as money in, called “Starting balance”.</p>
      </section>

      {byCategory.length > 0 && (
        <section className="admin-group">
          <h2>Spending by category</h2>
          <dl className="facts">{byCategory.map((c) => <div key={c.name}><dt>{c.name}</dt><dd>{dollars(c.cents)}</dd></div>)}</dl>
        </section>
      )}

      <section className="admin-group">
        <h2>{term.name} entries</h2>
        {termEntries.length === 0 ? <p className="small">Nothing yet.</p> : (
          <div className="scroll">
            <table>
              <thead><tr><th>Date</th><th>What for</th><th>Category</th><th className="num">Amount</th><th>Added by</th><th><span className="visually-hidden">Actions</span></th></tr></thead>
              <tbody>
                {termEntries.map((e) => (
                  <tr key={e.id} className={e.removed ? "is-removed" : undefined}>
                    <td>{longDate(e.happened_on)}</td>
                    <td>{e.description}</td>
                    <td>{e.category}</td>
                    <td className="num">{e.kind === "in" ? "+" : "−"}{dollars(e.amount_cents)}</td>
                    <td>{e.added_by}</td>
                    <td>
                      {e.removed ? <span className="small">Removed by {e.removed_by}</span> : (
                        <Form action={removeEntry} confirm={`Remove “${e.description}”? It stays on the record, crossed out.`}>
                          <input type="hidden" name="id" value={e.id} />
                          <button className="link-button" aria-label={`Remove ${e.description}`}>Remove</button>
                        </Form>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="admin-group"><h2>{term.name} settings</h2><TermForm key={term.id} term={term} /></section>
      <section className="admin-group"><h2>Add a term</h2><TermForm /></section>
    </>
  );
}
