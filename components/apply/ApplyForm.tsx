"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import type { Cycle } from "@/lib/cycles";
import { SUPABASE_KEY, SUPABASE_URL } from "@/lib/env";
import { longTime } from "@/lib/time";
import {
  MAX_FILE_MB, countWords, emailProblem, modeFor, nameProblem, problemWith, type Question,
} from "@/supabase/functions/applications/rules";

type Values = Record<string, unknown>;
type Receipt = { reference: string; submittedAt: string; lines: [label: string, answer: string][] };
type Props = { cycle: Cycle; questions: Question[]; closes: string; deleted: string; preview?: boolean };

function describe(q: Question, value: unknown): string {
  if (value instanceof File) return value.name;
  if (Array.isArray(value)) {
    const list = value.filter(Boolean);
    return q.kind === "ranked" ? list.map((v, i) => `${i ? "Second" : "First"} choice: ${v}`).join("\n") : list.join(", ");
  }
  if (value === true) return "Agreed";
  return typeof value === "string" ? value.trim() : "";
}

function Control({ q, id, value, error, required, onChange }: {
  q: Question; id: string; value: unknown; error?: string; required: boolean; onChange: (v: unknown) => void;
}) {
  const help = [q.help && `${id}-help`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;
  const common = { id, "aria-describedby": help, "aria-invalid": Boolean(error), "aria-required": required };
  const list = Array.isArray(value) ? (value as string[]) : [];

  switch (q.kind) {
    case "short":
      return <input type="text" {...common} value={(value as string) ?? ""} onChange={(e) => onChange(e.target.value)} />;
    case "long": {
      const text = (value as string) ?? "";
      const words = countWords(text);
      return (
        <>
          <textarea rows={8} {...common} value={text} onChange={(e) => onChange(e.target.value)} />
          {q.word_limit && (
            <p className={words > q.word_limit ? "count is-over" : "count"}>{words} of {q.word_limit} words</p>
          )}
        </>
      );
    }
    case "single":
    case "multiple": {
      const type = q.kind === "single" ? "radio" : "checkbox";
      return (
        <div className="options" id={id} tabIndex={-1}>
          {q.options.map((o) => (
            <label key={o} className="option">
              <input
                type={type} name={id} checked={q.kind === "single" ? value === o : list.includes(o)}
                onChange={(e) => onChange(q.kind === "single" ? o : e.target.checked ? [...list, o] : list.filter((x) => x !== o))}
              />
              {o}
            </label>
          ))}
        </div>
      );
    }
    case "ranked":
      return (
        <div className="ranked">
          {["First choice", "Second choice (optional)"].map((label, i) => (
            <label key={label}>
              <span>{label}</span>
              <select
                {...(i === 0 ? common : {})} value={list[i] ?? ""}
                onChange={(e) => onChange(i === 0 ? [e.target.value, list[1] ?? ""] : [list[0] ?? "", e.target.value])}
              >
                <option value="">Choose</option>
                {q.options.map((o) => <option key={o}>{o}</option>)}
              </select>
            </label>
          ))}
        </div>
      );
    case "file":
      return (
        <>
          <input type="file" accept="application/pdf" {...common} onChange={(e) => onChange(e.target.files?.[0])} />
          <p className="small">PDF, up to {MAX_FILE_MB} MB.</p>
        </>
      );
    case "agree":
      return (
        <label className="option">
          <input type="checkbox" {...common} checked={value === true} onChange={(e) => onChange(e.target.checked)} />
          I agree
        </label>
      );
  }
}

export default function ApplyForm({ cycle, questions, closes, deleted, preview }: Props) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [isReturning, setReturning] = useState(false);
  const [values, setValues] = useState<Values>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failure, setFailure] = useState("");
  const [sending, setSending] = useState(false);
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [website, setWebsite] = useState("");
  const loaded = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const store = `application-${cycle.id}`;
  const returning = cycle.returning_enabled && isReturning;
  const shown = questions.filter((q) => modeFor(q, returning) !== "hidden");

  // Survives a reload, but not closing the tab, in case this is a shared computer.
  useEffect(() => {
    if (preview) return;
    try {
      const saved = JSON.parse(sessionStorage.getItem(store) ?? "null");
      if (saved) {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- storage only exists in the browser
        setName(saved.name); setEmail(saved.email); setReturning(saved.isReturning); setValues(saved.values);
      }
    } catch { /* Storage can be turned off. The form still works. */ }
    loaded.current = true;
  }, [store, preview]);
  useEffect(() => {
    if (!loaded.current || receipt) return;
    try {
      const text = Object.fromEntries(Object.entries(values).filter(([, v]) => !(v instanceof File)));
      sessionStorage.setItem(store, JSON.stringify({ name, email, isReturning, values: text }));
    } catch { /* As above. */ }
  }, [store, name, email, isReturning, values, receipt]);
  useEffect(() => { if (receipt) heading.current?.focus(); }, [receipt]);

  const clear = (id: string) => setErrors((e) => Object.fromEntries(Object.entries(e).filter(([k]) => k !== id)));
  const change = (id: string, value: unknown) => {
    setValues((v) => ({ ...v, [id]: value }));
    clear(id);
  };

  async function submit(e: FormEvent) {
    e.preventDefault();
    setFailure("");
    const found: Record<string, string> = {};
    const add = (key: string, problem: string | null) => { if (problem) found[key] = problem; };
    add("name", nameProblem(name));
    add("email", emailProblem(email));
    for (const q of shown) add(q.id, problemWith(q, values[q.id], returning));
    setErrors(found);
    const first = Object.keys(found)[0];
    if (first) return document.getElementById(`f-${first}`)?.focus();
    if (preview) return setFailure("This is a preview, so nothing was sent.");

    const body = new FormData();
    const answers: Values = {};
    for (const q of shown) {
      const value = values[q.id];
      if (value instanceof File) body.set(`file:${q.id}`, value);
      else if (value !== undefined) answers[q.id] = value;
    }
    body.set("application", JSON.stringify({ cycle_id: cycle.id, name, email, is_returning: returning, answers, website }));

    setSending(true);
    try {
      const response = await fetch(`${SUPABASE_URL}/functions/v1/applications`, {
        method: "POST", headers: { apikey: SUPABASE_KEY }, body,
      });
      const result = await response.json();
      if (!result.ok) {
        if (result.question) {
          setErrors({ [result.question]: result.message });
          document.getElementById(`f-${result.question}`)?.focus();
        } else setFailure(result.message);
        return;
      }
      try { sessionStorage.removeItem(store); } catch { /* As above. */ }
      setReceipt({
        reference: result.reference,
        submittedAt: longTime(result.submitted_at),
        lines: [
          ["Name", name.trim()], ["IU email", email.trim().toLowerCase()],
          ...(returning ? [["Returning member", "Yes"] as [string, string]] : []),
          ...shown.map((q): [string, string] => [q.label, describe(q, values[q.id]) || "No answer"]),
        ],
      });
      window.scrollTo(0, 0);
    } catch {
      setFailure("The application didn’t go through. Check your connection and try again. Your answers are still here.");
    } finally {
      setSending(false);
    }
  }

  if (receipt) {
    const save = () => {
      const text = [
        `${cycle.title} application, Undergraduate Law Journal at Indiana University`,
        `Received ${receipt.submittedAt}`, `Reference ${receipt.reference}`, "",
        ...receipt.lines.flatMap(([label, answer]) => [label, answer, ""]),
      ].join("\r\n");
      const link = document.createElement("a");
      link.href = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
      link.download = `ULJ application ${receipt.reference}.txt`;
      document.body.append(link);
      link.click();
      link.remove();
      // Some browsers cancel the download if its address disappears straight away.
      setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
    };
    return (
      <div className="receipt">
        <h1 ref={heading} tabIndex={-1}>We have your application</h1>
        <p className="lead">Received {receipt.submittedAt}. We won’t send an email, so save a copy now.</p>
        <p className="actions"><button type="button" className="button" onClick={save}>Save a copy</button></p>
        <dl className="facts facts-top">
          <div><dt>Reference</dt><dd>{receipt.reference}</dd></div>
          {receipt.lines.map(([label, answer], i) => <div key={i}><dt>{label}</dt><dd className="as-typed">{answer}</dd></div>)}
        </dl>
      </div>
    );
  }

  const problems = Object.keys(errors).length;
  const field = (key: string, label: string, control: React.ReactNode, more: { help?: string; optional?: boolean; group?: boolean } = {}) => {
    const Label = more.group ? "p" : "label";
    return (
      <div className="question" key={key} {...(more.group ? { role: "group", "aria-labelledby": `l-${key}` } : {})}>
        <Label className="question-label" id={`l-${key}`} {...(more.group ? {} : { htmlFor: `f-${key}` })}>
          {label}{more.optional && <span> (optional)</span>}
        </Label>
        {more.help && <p className="small" id={`f-${key}-help`}>{more.help}</p>}
        {control}
        {errors[key] && <p className="form-error" id={`f-${key}-error`}>{errors[key]}</p>}
      </div>
    );
  };
  const basic = (key: string) => ({ id: `f-${key}`, "aria-invalid": Boolean(errors[key]), "aria-describedby": errors[key] ? `f-${key}-error` : undefined });

  return (
    <form onSubmit={submit} noValidate>
      <h1>{cycle.title} application</h1>
      <p className="lead">Closes {closes}, Bloomington time.</p>
      {cycle.intro && <div className="intro">{cycle.intro.split(/\n{2,}/).map((p, i) => <p key={i}>{p}</p>)}</div>}

      <fieldset disabled={sending}>
        {field("name", "Full name", <input type="text" autoComplete="name" {...basic("name")} value={name} onChange={(e) => { setName(e.target.value); clear("name"); }} />)}
        {field("email", "IU email", <input type="email" autoComplete="email" {...basic("email")} value={email} onChange={(e) => { setEmail(e.target.value); clear("email"); }} />)}
        {cycle.returning_enabled && (
          <label className="option returning">
            <input type="checkbox" checked={isReturning} onChange={(e) => { setReturning(e.target.checked); setErrors({}); }} />
            I’m a returning member of the journal
          </label>
        )}
        {shown.map((q) => {
          const required = modeFor(q, returning) === "required";
          return field(q.id, q.label,
            <Control q={q} id={`f-${q.id}`} value={values[q.id]} error={errors[q.id]} required={required} onChange={(v) => change(q.id, v)} />,
            { help: q.help, optional: !required, group: ["single", "multiple", "ranked", "agree"].includes(q.kind) });
        })}
        <div className="visually-hidden" aria-hidden="true">
          <label>Leave this empty<input type="text" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} /></label>
        </div>
      </fieldset>

      <p className="privacy">
        The journal’s executive board reads applications. We delete your files, answers and email address 90 days after our review deadline, which is currently {deleted}. We keep your name and our decision.
      </p>
      <button className="button" disabled={sending}>{sending ? "Sending…" : "Submit application"}</button>
      <p className="form-error" role="alert">
        {failure || (problems > 0 && `${problems === 1 ? "One answer needs" : `${problems} answers need`} fixing before you submit.`)}
      </p>
    </form>
  );
}
