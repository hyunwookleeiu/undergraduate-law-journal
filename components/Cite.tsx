"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { Citation } from "@/lib/format";

const escape = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export default function Cite({ citation }: { citation: Citation }) {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");
  const root = useRef<HTMLDivElement>(null);
  const panel = useId();

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  async function copy() {
    const { before, title, after } = citation;
    const plain = before + title + after;
    const html = `${escape(before)}<i>${escape(title)}</i>${escape(after)}`;
    try {
      // Copying as rich text keeps the italics when pasted into Word or Google Docs.
      if (typeof ClipboardItem !== "undefined" && navigator.clipboard.write) {
        await navigator.clipboard.write([
          new ClipboardItem({
            "text/plain": new Blob([plain], { type: "text/plain" }),
            "text/html": new Blob([html], { type: "text/html" }),
          }),
        ]);
      } else {
        await navigator.clipboard.writeText(plain);
      }
      setStatus("copied");
    } catch {
      setStatus("failed");
    }
  }

  return (
    <div className="cite" ref={root}>
      <button
        type="button" className="button button-quiet" aria-expanded={open} aria-controls={panel}
        onClick={() => { setOpen(!open); setStatus("idle"); }}
      >
        Cite
      </button>
      {open && (
        <div className="cite-panel" id={panel}>
          <p className="cite-text">
            {citation.before}<i>{citation.title}</i>{citation.after}
          </p>
          <button type="button" className="button" onClick={copy}>
            {status === "copied" ? "Copied" : "Copy citation"}
          </button>
          {status === "failed" && (
            <p className="small">Your browser blocked copying. Select the text above instead.</p>
          )}
        </div>
      )}
    </div>
  );
}
