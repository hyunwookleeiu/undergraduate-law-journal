import type { Metadata } from "next";
import Link from "next/link";
import CycleFields from "@/components/admin/CycleFields";
import { Field, Form } from "@/components/admin/Form";
import FormEditor from "@/components/admin/FormEditor";
import { loadCycle } from "@/lib/applications";
import { saveCycle } from "../../actions";

export const metadata: Metadata = { title: "Edit application form" };

export default async function EditCycle({ params }: { params: Promise<{ cycle: string }> }) {
  const { cycle: id } = await params;
  const { cycle, questions, criteria, applications, marks } = await loadCycle(id);
  const locked = applications.length > 0;
  return (
    <>
      <div className="admin-head">
        <h1>Edit {cycle.title} form</h1>
        <span className="save-row"><Link href={`/admin/applications/${id}/preview`}>Preview</Link><Link href={`/admin/applications/${id}`}>Back to cycle</Link></span>
      </div>
      {locked && <p className="lead">People have applied, so you can still fix wording, reorder questions and move the closing time or review deadline later. Everything else is locked, so everyone answers the same form.</p>}
      <section className="admin-group">
        <h2>Dates and details</h2>
        <Form action={saveCycle} className="medium" guard>
          <input type="hidden" name="id" value={id} />
          <CycleFields cycle={cycle} />
          <Field label="Introduction" hint="Shown above the questions. Leave a blank line between paragraphs."><textarea name="intro" rows={4} defaultValue={cycle.intro} /></Field>
          <label className="check"><input type="checkbox" name="returning_enabled" defaultChecked={cycle.returning_enabled} disabled={locked} /> Let applicants say they’re returning members</label>
          {locked && cycle.returning_enabled && <input type="hidden" name="returning_enabled" value="on" />}
          <button className="button">Save dates and details</button>
        </Form>
      </section>
      <FormEditor cycleId={id} questions={questions} criteria={criteria} locked={locked} rubricLocked={marks.length > 0} returning={cycle.returning_enabled} />
    </>
  );
}
