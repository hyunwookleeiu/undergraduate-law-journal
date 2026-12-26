import type { Metadata } from "next";
import { Field, Form, Text } from "@/components/admin/Form";
import { requireAdmin } from "@/lib/admin";
import { issueName } from "@/lib/format";
import type { Issue } from "@/lib/types";
import { deleteIssue, saveIssue } from "../actions";

export const metadata: Metadata = { title: "Issues" };

function IssueFields({ issue: i }: { issue?: Issue }) {
  return (
    <>
      <input type="hidden" name="id" value={i?.id ?? ""} />
      <div className="field-row">
        <Text label="Volume" name="volume" type="number" min={1} defaultValue={i?.volume} required />
        <Text label="Issue" name="number" type="number" min={1} defaultValue={i?.number} required />
        <Field label="Term">
          <select name="term" defaultValue={i?.term ?? "Spring"}><option>Spring</option><option>Summer</option><option>Fall</option><option>Winter</option></select>
        </Field>
        <Text label="Year" name="year" type="number" min={2000} max={2200} defaultValue={i?.year} required />
      </div>
      <label className="check"><input type="checkbox" name="published" defaultChecked={i?.published} /> Published on the site</label>
    </>
  );
}

export default async function Issues() {
  const { db } = await requireAdmin();
  const { data } = await db.from("issues").select("*")
    .order("volume", { ascending: false }).order("number", { ascending: false }).returns<Issue[]>();
  return (
    <>
      <h1>Issues</h1>
      <p className="lead">The newest published issue appears on the home page.</p>
      <section className="admin-group">
        <h2>Add an issue</h2>
        <Form action={saveIssue} reset><IssueFields /><button className="button">Add issue</button></Form>
      </section>
      {data?.map((i) => (
        <section className="admin-group" key={i.id}>
          <h2>{issueName(i)}</h2>
          <Form action={saveIssue}><IssueFields issue={i} /><button className="button button-quiet">Save changes</button></Form>
          <Form action={deleteIssue} confirm={`Delete ${issueName(i)}?`}>
            <input type="hidden" name="id" value={i.id} /><button className="link-button">Delete issue</button>
          </Form>
        </section>
      ))}
    </>
  );
}
