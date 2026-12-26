"use client";

import { useRouter } from "next/navigation";
import {
  useEffect, useRef, useState, useTransition,
  type ComponentProps, type FormEvent, type ReactNode,
} from "react";
import type { Result } from "@/app/admin/actions";
import Credentials from "./Credentials";

type Action = (form: FormData) => Promise<Result>;

/** Warns before leaving a form with unsaved changes, and reports how each save went. */
export function Form({ action, children, className, reset, guard, busyText = "Saving…", confirm: question }: {
  action: Action;
  children: ReactNode;
  className?: string;
  /** Empty the form after a successful save (for "add" forms). */
  reset?: boolean;
  guard?: boolean;
  busyText?: string;
  confirm?: string;
}) {
  const [result, setResult] = useState<Result | null>(null);
  const [busy, start] = useTransition();
  const dirty = useRef(false);
  const router = useRouter();

  useEffect(() => {
    if (!guard) return;
    const warn = (e: BeforeUnloadEvent) => { if (dirty.current) e.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [guard]);

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (question && !window.confirm(question)) return;
    const form = e.currentTarget;
    const data = new FormData(form, (e.nativeEvent as SubmitEvent).submitter);
    start(async () => {
      let outcome: Result;
      try {
        outcome = await action(data);
      } catch {
        outcome = { ok: false, message: "Couldn’t reach the site. Check your connection and try again." };
      }
      if (!outcome) return; // the action sent us to another page
      setResult(outcome);
      if (outcome.ok) {
        dirty.current = false;
        if (reset) form.reset();
        if (outcome.goTo) router.push(outcome.goTo);
        else router.refresh();
      }
    });
  }

  return (
    <form className={className} onSubmit={submit} onChange={() => { dirty.current = true; setResult(null); }}>
      <fieldset disabled={busy}>{children}</fieldset>
      <p className={result && !result.ok ? "form-error" : "form-ok"} role="status">
        {busy ? busyText : result?.message}
      </p>
      {!busy && result?.credentials && <Credentials {...result.credentials} />}
    </form>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      {children}
      {hint && <span className="small">{hint}</span>}
    </label>
  );
}

export function Text({ label, hint, ...props }: { label: string; hint?: string } & ComponentProps<"input">) {
  return <Field label={label} hint={hint}><input type="text" {...props} /></Field>;
}

export function PublishButtons({ published }: { published: boolean }) {
  return (
    <div className="save-row">
      {published ? (
        <>
          <button className="button" name="intent" value="save">Save changes</button>
          <button className="button button-quiet" name="intent" value="unpublish">Unpublish</button>
        </>
      ) : (
        <>
          <button className="button button-quiet" name="intent" value="save">Save draft</button>
          <button className="button" name="intent" value="publish">Publish</button>
        </>
      )}
    </div>
  );
}
