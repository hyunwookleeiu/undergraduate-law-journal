import { deleteTerm, saveTerm } from "@/app/admin/finances/actions";
import type { FinanceTerm } from "@/lib/money";
import { Form, Text } from "./Form";

const plain = (cents: number | null | undefined) => (cents === null || cents === undefined ? "" : (cents / 100).toFixed(cents % 100 ? 2 : 0));

export default function TermForm({ term: t }: { term?: FinanceTerm }) {
  return (
    <>
      <Form action={saveTerm} reset={!t}>
        <input type="hidden" name="id" value={t?.id ?? ""} />
        <div className="field-row">
          <Text label="Term" name="name" defaultValue={t?.name} placeholder="Spring 2027" required />
          <Text label="Dues per person ($)" name="dues" inputMode="decimal" defaultValue={plain(t?.dues_cents ?? 1000)} required hint={t ? "Applies to people you add from now on." : undefined} />
          <Text label="Spending budget ($)" name="budget" inputMode="decimal" defaultValue={plain(t?.budget_cents)} hint="Optional." />
        </div>
        <button className={t ? "button button-quiet" : "button"}>{t ? "Save term" : "Add term"}</button>
      </Form>
      {t && (
        <Form action={deleteTerm} confirm={`Delete ${t.name}?`}>
          <input type="hidden" name="id" value={t.id} /><button className="link-button">Delete term</button>
        </Form>
      )}
    </>
  );
}
