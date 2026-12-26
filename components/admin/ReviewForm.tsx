"use client";

import { useState } from "react";
import { saveReview } from "@/app/admin/applications/actions";
import type { Criterion, Review } from "@/lib/cycles";
import { Field, Form } from "./Form";

export default function ReviewForm({ cycleId, applicationId, criteria, mine, next }: {
  cycleId: string; applicationId: string; criteria: Criterion[]; mine?: Review; next?: string;
}) {
  const [out, setOut] = useState(mine?.sitting_out ?? false);
  return (
    <Form action={saveReview} className="review-form" guard>
      <input type="hidden" name="cycle_id" value={cycleId} />
      <input type="hidden" name="application_id" value={applicationId} />
      <input type="hidden" name="next" value={next ?? ""} />
      <h2>Your review</h2>
      <p className="small">Only you can see this until every review is in.</p>
      <label className="check"><input type="checkbox" name="sitting_out" checked={out} onChange={(e) => setOut(e.target.checked)} /> I know this applicant, so I’ll sit this one out</label>
      {!out && criteria.map((c) => (
        <fieldset key={c.id} className="score">
          <legend>{c.name}</legend>
          {[5, 4, 3, 2, 1].map((n) => (
            <label key={n}>
              <input type="radio" name={`score:${c.id}`} value={n} defaultChecked={mine?.scores[c.id] === n} required />
              <strong>{n}</strong><span>{c.levels[n - 1]}</span>
            </label>
          ))}
        </fieldset>
      ))}
      <Field label="Comment (optional)"><textarea name="comment" rows={4} maxLength={5000} defaultValue={mine?.comment} /></Field>
      <button className="button">{next ? "Save and go to next" : "Save review"}</button>
    </Form>
  );
}
