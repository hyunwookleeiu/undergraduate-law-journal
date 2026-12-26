import type { Metadata } from "next";
import Link from "next/link";
import CycleFields from "@/components/admin/CycleFields";
import { Field, Form } from "@/components/admin/Form";
import { requireAdmin } from "@/lib/admin";
import { STAGE_NAMES, stageOf, type AdminCycle } from "@/lib/cycles";
import { longTime } from "@/lib/time";
import { createCycle } from "./actions";

export const metadata: Metadata = { title: "Applications" };

export default async function Applications() {
  const { db } = await requireAdmin();
  const { data } = await db.from("application_cycles").select("*").order("opens_at", { ascending: false }).returns<AdminCycle[]>();
  return (
    <>
      <h1>Applications</h1>
      <p className="lead">Each cycle has its own questions, dates and reviews. Times are Bloomington time.</p>
      {Boolean(data?.length) && (
        <ul className="admin-list">
          {data?.map((c) => (
            <li key={c.id}>
              <Link href={`/admin/applications/${c.id}`}>{c.title}</Link>
              <span className="small">Closes {longTime(c.closes_at)}</span>
              <span className="state">{STAGE_NAMES[stageOf(c)]}</span>
            </li>
          ))}
        </ul>
      )}
      <section className="admin-group">
        <h2>Add a cycle</h2>
        <Form action={createCycle} className="medium">
          <CycleFields />
          <Field label="Start from" hint="You can change every question afterward. Nothing is public until you publish the form.">
            <select name="copy_from" defaultValue={data?.[0]?.id ?? ""}>
              {data?.map((c) => <option key={c.id} value={c.id}>{c.title} questions</option>)}
              <option value="">Fall 2026 Google Form questions</option>
            </select>
          </Field>
          <button className="button">Add cycle</button>
        </Form>
      </section>
    </>
  );
}
