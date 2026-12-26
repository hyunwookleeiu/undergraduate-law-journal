import type { Metadata } from "next";
import Link from "next/link";
import DuesList from "@/components/admin/DuesList";
import FinanceNav from "@/components/admin/FinanceNav";
import { Field, Form } from "@/components/admin/Form";
import { loadFinances } from "@/lib/finances";
import { dollars } from "@/lib/money";
import { addPeople } from "../actions";

export const metadata: Metadata = { title: "Dues" };

export default async function Dues({ searchParams }: { searchParams: Promise<{ term?: string }> }) {
  const { terms, term, termDues } = await loadFinances((await searchParams).term);
  if (!term) return <><h1>Dues</h1><p className="lead">Dues belong to a term. <Link href="/admin/finances">Add a term first</Link>.</p></>;
  const sources = [["masthead", "Add everyone on the masthead"], ...terms.filter((t) => t.id !== term.id).slice(0, 2).map((t) => [t.id, `Add the ${t.name} list`])];
  return (
    <>
      <h1>Dues</h1>
      <FinanceNav here="dues" terms={terms} term={term} />
      <DuesList key={term.id} people={termDues} term={term.name} />
      <section className="admin-group">
        <h2>Add people to {term.name}</h2>
        <Form action={addPeople} reset>
          <input type="hidden" name="term_id" value={term.id} />
          <Field label="Names" hint={`One per line. Each owes ${dollars(term.dues_cents)}.`}><textarea name="names" rows={5} cols={40} required /></Field>
          <button className="button">Add names</button>
        </Form>
        <div className="save-row">
          {sources.map(([id, label]) => (
            <Form key={id} action={addPeople}>
              <input type="hidden" name="term_id" value={term.id} />
              <button className="button button-quiet" name="source" value={id}>{label}</button>
            </Form>
          ))}
        </div>
      </section>
    </>
  );
}
