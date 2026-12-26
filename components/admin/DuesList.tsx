"use client";

import { useRouter } from "next/navigation";
import { useOptimistic, useState, useTransition } from "react";
import { markDues, removePerson } from "@/app/admin/finances/actions";
import type { Result } from "@/lib/action";
import { METHODS, dollars, type Due } from "@/lib/money";
import { dayOnly } from "@/lib/time";
import CopyButton from "./CopyButton";

export default function DuesList({ people: saved, term }: { people: Due[]; term: string }) {
  const [method, setMethod] = useState<string>("Venmo");
  const [unpaidOnly, setUnpaidOnly] = useState(false);
  const [query, setQuery] = useState("");
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [, start] = useTransition();
  const router = useRouter();
  // Ticks show at once and go back if the save fails.
  const [people, tick] = useOptimistic(saved, (list, change: Partial<Due> & { id: string }) =>
    list.map((p) => (p.id === change.id ? { ...p, ...change } : p)));

  const run = (id: string, work: () => Promise<Result>, change?: Partial<Due>) => {
    setBusyId(id);
    setError("");
    start(async () => {
      if (change) tick({ id, ...change });
      try {
        const result = await work();
        if (!result.ok) setError(result.message);
        router.refresh();
      } catch {
        setError("That didn’t save. Check your connection and try again.");
      } finally {
        setBusyId("");
      }
    });
  };

  const paid = people.filter((p) => p.paid);
  const unpaid = people.filter((p) => !p.paid);
  const shown = people.filter((p) => (!unpaidOnly || !p.paid) && p.name.toLowerCase().includes(query.trim().toLowerCase()));
  const sum = (list: Due[]) => list.reduce((s, p) => s + p.amount_cents, 0);

  if (!people.length) return <p className="empty">Nobody is on the {term} list yet.</p>;
  return (
    <section aria-label={`${term} dues`}>
      <p className="lead">{paid.length} of {people.length} paid. {dollars(sum(paid))} collected, {dollars(sum(unpaid))} to go.</p>
      <div className="dues-tools">
        <label className="field"><span className="field-label">Find</span><input type="text" value={query} onChange={(e) => setQuery(e.target.value)} /></label>
        <label className="field"><span className="field-label">Tick off as</span>
          <select value={method} onChange={(e) => setMethod(e.target.value)}>{METHODS.map((m) => <option key={m}>{m}</option>)}</select>
        </label>
        <label className="check"><input type="checkbox" checked={unpaidOnly} onChange={(e) => setUnpaidOnly(e.target.checked)} /> Unpaid only</label>
        {unpaid.length > 0 && <CopyButton text={unpaid.map((p) => p.name).join("\n")} label="Copy unpaid names" />}
      </div>
      <p className="form-error" role="alert">{error}</p>
      <ul className="dues">
        {shown.map((p) => (
          <li key={p.id}>
            <label className="check">
              <input type="checkbox" checked={p.paid} disabled={busyId === p.id} onChange={(e) => {
                if (!e.target.checked && !window.confirm(`Mark ${p.name} as unpaid?`)) return;
                const next = e.target.checked;
                run(p.id, () => markDues(p.id, next, method), { paid: next, method: next ? method : "" });
              }} />
              <span>{p.name}</span>
            </label>
            <span className="small">
              {busyId === p.id ? "Saving…" : p.paid
                ? `${dollars(p.amount_cents)}${p.method ? ` by ${p.method}` : ""}, ${p.marked_at ? dayOnly(p.marked_at) : ""}. Ticked by ${p.marked_by || "an admin"}.`
                : `Owes ${dollars(p.amount_cents)}`}
            </span>
            {!p.paid && (
              <button type="button" className="link-button" aria-label={`Remove ${p.name}`} onClick={() => {
                if (window.confirm(`Remove ${p.name} from the ${term} list?`)) run(p.id, () => removePerson(p.id));
              }}>Remove</button>
            )}
          </li>
        ))}
      </ul>
      {!shown.length && <p className="empty">Nobody matches.</p>}
    </section>
  );
}
