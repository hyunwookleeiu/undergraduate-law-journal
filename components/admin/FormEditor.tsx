"use client";

import { useState } from "react";
import { saveForm } from "@/app/admin/applications/actions";
import { KIND_NAMES, type Criterion } from "@/lib/cycles";
import type { Kind, Question } from "@/supabase/functions/applications/rules";
import { Field, Form } from "./Form";

type Props = {
  cycleId: string; questions: Question[]; criteria: Criterion[];
  locked: boolean; rubricLocked: boolean; returning: boolean;
};

function move<T>(list: T[], from: number, by: number): T[] {
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(from + by, 0, item);
  return next;
}

export default function FormEditor({ cycleId, questions: q0, criteria: c0, locked, rubricLocked, returning }: Props) {
  const [questions, setQuestions] = useState(q0);
  const [criteria, setCriteria] = useState(c0);
  const edit = (id: string, change: Partial<Question>) => setQuestions(questions.map((q) => (q.id === id ? { ...q, ...change } : q)));
  const editCriterion = (id: string, change: Partial<Criterion>) => setCriteria(criteria.map((c) => (c.id === id ? { ...c, ...change } : c)));

  const row = (i: number, count: number, name: string, onMove: (by: number) => void, onRemove: () => void, fixed: boolean, still = false) => (
    <div className="editor-actions">
      <button type="button" className="link-button" disabled={i === 0 || still} onClick={() => onMove(-1)} aria-label={`Move ${name} up`}>Up</button>
      <button type="button" className="link-button" disabled={i === count - 1 || still} onClick={() => onMove(1)} aria-label={`Move ${name} down`}>Down</button>
      {!fixed && <button type="button" className="link-button" onClick={onRemove} aria-label={`Remove ${name}`}>Remove</button>}
    </div>
  );

  return (
    <Form action={saveForm} className="form-editor" guard>
      <input type="hidden" name="id" value={cycleId} />
      <input type="hidden" name="questions" value={JSON.stringify(questions)} />
      <input type="hidden" name="criteria" value={JSON.stringify(criteria)} />

      <section>
        <h2>Questions</h2>
        <p className="small">Full name and IU email are always asked first.</p>
        <ol className="editor-list">
          {questions.map((q, i) => {
            const name = `question ${i + 1}`;
            const choices = ["single", "multiple", "ranked"].includes(q.kind);
            return (
              <li key={q.id}>
                <div className="editor-top"><strong>Question {i + 1}</strong>
                  {row(i, questions.length, name, (by) => setQuestions(move(questions, i, by)), () => setQuestions(questions.filter((x) => x.id !== q.id)), locked)}
                </div>
                <Field label="Question"><textarea rows={2} maxLength={500} value={q.label} onChange={(e) => edit(q.id, { label: e.target.value })} /></Field>
                <Field label="Help text (optional)"><input type="text" value={q.help} onChange={(e) => edit(q.id, { help: e.target.value })} /></Field>
                <div className="field-row">
                  <Field label="Type">
                    <select value={q.kind} disabled={locked} onChange={(e) => edit(q.id, { kind: e.target.value as Kind })}>
                      {Object.entries(KIND_NAMES).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
                    </select>
                  </Field>
                  {q.kind === "long" && (
                    <Field label="Word limit">
                      <input type="number" min={1} max={5000} disabled={locked} value={q.word_limit ?? ""} placeholder="None"
                        onChange={(e) => edit(q.id, { word_limit: e.target.value ? Number(e.target.value) : null })} />
                    </Field>
                  )}
                  {returning && (
                    <Field label="Returning members">
                      <select value={q.returning_mode} disabled={locked} onChange={(e) => edit(q.id, { returning_mode: e.target.value as Question["returning_mode"] })}>
                        <option value="ask">Answer it too</option><option value="optional">Can skip it</option><option value="hide">Don’t see it</option>
                      </select>
                    </Field>
                  )}
                </div>
                {choices && (
                  <Field label="Options" hint="One per line.">
                    <textarea rows={Math.max(3, q.options.length)} disabled={locked} value={q.options.join("\n")} onChange={(e) => edit(q.id, { options: e.target.value.split("\n") })} />
                  </Field>
                )}
                <label className="check"><input type="checkbox" checked={q.required} disabled={locked} onChange={(e) => edit(q.id, { required: e.target.checked })} /> Required</label>
              </li>
            );
          })}
        </ol>
        {!locked && (
          <button type="button" className="button button-quiet" onClick={() => setQuestions([...questions, {
            id: crypto.randomUUID(), sort: questions.length, kind: "short", label: "", help: "", required: true,
            options: [], word_limit: null, returning_mode: "ask",
          }])}>Add question</button>
        )}
      </section>

      <section>
        <h2>Rubric</h2>
        <p className="small">{rubricLocked
          ? "Reviewing has started, so the rubric is locked."
          : `Reviewers score each criterion from 1 to 5, for a total out of ${criteria.length * 5}. Applicants never see this.`}</p>
        <ol className="editor-list">
          {criteria.map((c, i) => (
            <li key={c.id}>
              <div className="editor-top"><strong>Criterion {i + 1}</strong>
                {row(i, criteria.length, `criterion ${i + 1}`, (by) => setCriteria(move(criteria, i, by)), () => setCriteria(criteria.filter((x) => x.id !== c.id)), rubricLocked, rubricLocked)}
              </div>
              <Field label="Name"><input type="text" maxLength={200} disabled={rubricLocked} value={c.name} onChange={(e) => editCriterion(c.id, { name: e.target.value })} /></Field>
              <div className="levels">
                {[4, 3, 2, 1, 0].map((n) => (
                  <label key={n}><span>{n + 1}</span>
                    <input type="text" aria-label={`What a ${n + 1} means`} placeholder="What this score means (optional)" disabled={rubricLocked} value={c.levels[n]}
                      onChange={(e) => editCriterion(c.id, { levels: c.levels.map((l, x) => (x === n ? e.target.value : l)) })} />
                  </label>
                ))}
              </div>
            </li>
          ))}
        </ol>
        {!rubricLocked && (
          <button type="button" className="button button-quiet" onClick={() => setCriteria([...criteria, {
            id: crypto.randomUUID(), sort: criteria.length, name: "", levels: ["", "", "", "", ""],
          }])}>Add criterion</button>
        )}
      </section>
      <button className="button">Save questions and rubric</button>
    </Form>
  );
}
