"use client";

import { useState } from "react";
import { saveSettings } from "@/app/admin/actions";
import type { Settings } from "@/lib/types";
import { Form, Text } from "./Form";

type Row = Record<string, string>;

function Rows({ name, label, columns, initial }: {
  name: string; label: string; columns: [key: string, label: string][]; initial: Row[];
}) {
  const [rows, setRows] = useState(() => initial.map((value, key) => ({ key, value })));
  const [next, setNext] = useState(initial.length);
  const edit = (key: number, field: string, text: string) =>
    setRows(rows.map((r) => (r.key === key ? { key, value: { ...r.value, [field]: text } } : r)));

  return (
    <fieldset className="rows">
      <legend>{label}</legend>
      <input type="hidden" name={name} value={JSON.stringify(rows.map((r) => r.value))} />
      {rows.map((r) => (
        <div className="row" key={r.key}>
          {columns.map(([field, title]) => (
            <input
              key={field} type="text" aria-label={title} placeholder={title} value={r.value[field] ?? ""}
              onChange={(e) => edit(r.key, field, e.target.value)}
            />
          ))}
          <button type="button" className="link-button" onClick={() => setRows(rows.filter((x) => x.key !== r.key))}>Remove</button>
        </div>
      ))}
      <button
        type="button" className="link-button"
        onClick={() => { setRows([...rows, { key: next, value: {} }]); setNext(next + 1); }}
      >
        Add a row
      </button>
    </fieldset>
  );
}

export default function SettingsForm({ settings: s }: { settings: Settings }) {
  return (
    <Form action={saveSettings} className="editor-form medium" guard>
      <h2>Recruitment</h2>
      <label className="check"><input type="checkbox" name="recruitment_open" defaultChecked={s.recruitment_open} /> Applications are open</label>
      <div className="field-row">
        <Text label="Cycle" name="recruitment_term" defaultValue={s.recruitment_term} required placeholder="Spring 2027" />
        <Text label="Application link" name="application_url" type="url" defaultValue={s.application_url} placeholder="https://" hint="The Apply button appears when applications are open and this is filled in." />
      </div>
      <Rows name="recruitment_steps" label="Dates" columns={[["title", "What"], ["when", "When"], ["detail", "Where or details"]]} initial={s.recruitment_steps} />
      <Rows name="member_terms" label="What we ask of members" columns={[["label", "Label"], ["value", "Text"]]} initial={s.member_terms} />
      <h2>Journal details</h2>
      <div className="field-row">
        <Text label="Masthead volume" name="masthead_volume" defaultValue={s.masthead_volume} hint="Shown at the top of the masthead." />
        <Text label="Citation abbreviation" name="citation_name" defaultValue={s.citation_name} hint="How the journal’s name appears in copied citations." />
      </div>
      <div className="save-row"><button className="button">Save changes</button></div>
    </Form>
  );
}
