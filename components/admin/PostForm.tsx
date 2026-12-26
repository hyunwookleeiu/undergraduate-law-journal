"use client";

import { useDeferredValue, useRef, useState, type ClipboardEvent } from "react";
import { deletePost, savePost } from "@/app/admin/actions";
import Prose from "@/components/Prose";
import { htmlToMarkdown } from "@/lib/paste";
import type { Post } from "@/lib/types";
import { Field, Form, PublishButtons, Text } from "./Form";

const TOOLS = ["Bold", "Italic", "Heading", "Quote", "List", "Link", "Footnote"] as const;
type Tool = (typeof TOOLS)[number];

export default function PostForm({ post: p }: { post?: Post }) {
  const [body, setBody] = useState(p?.body ?? "");
  const [title, setTitle] = useState(p?.title ?? "");
  const preview = useDeferredValue(body);
  const area = useRef<HTMLTextAreaElement>(null);

  /** Inserts through the browser so Undo keeps working. */
  function insert(text: string, selectFrom?: number, selectTo?: number) {
    const el = area.current!;
    el.focus();
    const at = el.selectionStart;
    if (!document.execCommand("insertText", false, text)) {
      el.setRangeText(text, el.selectionStart, el.selectionEnd, "end");
      setBody(el.value);
    }
    if (selectFrom !== undefined) el.setSelectionRange(at + selectFrom, at + (selectTo ?? selectFrom));
  }

  function wrap(mark: string, sample: string) {
    const el = area.current!;
    const chosen = el.value.slice(el.selectionStart, el.selectionEnd) || sample;
    insert(mark + chosen + mark, mark.length, mark.length + chosen.length);
  }

  function prefix(mark: string) {
    const el = area.current!;
    const start = el.value.lastIndexOf("\n", el.selectionStart - 1) + 1;
    el.setSelectionRange(start, el.selectionEnd);
    const lines = el.value.slice(start, el.selectionEnd).split("\n");
    insert(lines.map((l) => mark + l).join("\n"));
  }

  function link() {
    const el = area.current!;
    const chosen = el.value.slice(el.selectionStart, el.selectionEnd) || "link text";
    insert(`[${chosen}](https://)`, chosen.length + 3, chosen.length + 11);
  }

  function footnote() {
    const el = area.current!;
    const used = [...el.value.matchAll(/\[\^(\d+)\]/g)].map((m) => Number(m[1]));
    const n = Math.max(0, ...used) + 1;
    el.setSelectionRange(el.selectionEnd, el.selectionEnd);
    insert(`[^${n}]`);
    el.setSelectionRange(el.value.length, el.value.length);
    const sample = "Note text";
    const lead = `${el.value.endsWith("\n") ? "\n" : "\n\n"}[^${n}]: `;
    insert(lead + sample, lead.length, lead.length + sample.length);
  }

  function paste(e: ClipboardEvent<HTMLTextAreaElement>) {
    const html = e.clipboardData.getData("text/html");
    if (!html) return;
    e.preventDefault();
    insert(htmlToMarkdown(html));
  }

  function format(kind: Tool) {
    if (kind === "Bold") wrap("**", "bold text");
    else if (kind === "Italic") wrap("*", "italic text");
    else if (kind === "Heading") prefix("## ");
    else if (kind === "Quote") prefix("> ");
    else if (kind === "List") prefix("- ");
    else if (kind === "Link") link();
    else footnote();
  }

  return (
    <>
      <Form action={savePost} className="editor-form wide" guard>
        <input type="hidden" name="id" value={p?.id ?? ""} />
        <div className="editor-meta">
          <Text label="Title" name="title" value={title} onChange={(e) => setTitle(e.target.value)} required />
          <div className="field-row">
            <Text label="Authors" name="authors" defaultValue={p?.authors.join(", ")} hint="Separate names with commas." required />
            <Text label="Edited by" name="editor" defaultValue={p?.editor} />
          </div>
          <div className="field-row">
            <Text label="Topics" name="topics" defaultValue={p?.topics.join(", ")} hint="Separate with commas." />
            <Text label="Date" name="published_on" type="date" defaultValue={p?.published_on ?? ""} hint="Leave empty to use the day you publish." />
          </div>
          <Field label="Summary" hint="One or two sentences, shown in lists and search results.">
            <textarea name="summary" rows={2} defaultValue={p?.summary} />
          </Field>
        </div>
        <div className="editor-panes">
          <div>
            <div className="toolbar" role="toolbar" aria-label="Formatting">
              {TOOLS.map((label) => (
                <button key={label} type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => format(label)}>{label}</button>
              ))}
            </div>
            <textarea
              ref={area} name="body" className="editor-area" aria-label="Post text" value={body}
              onChange={(e) => setBody(e.target.value)} onPaste={paste}
              placeholder="Write here, or paste from Word or Google Docs."
            />
          </div>
          <div className="preview" aria-label="Preview" role="region" tabIndex={0}>
            <h1 className="title">{title || "Title"}</h1>
            <Prose text={preview} />
          </div>
        </div>
        <PublishButtons published={p?.published ?? false} />
      </Form>
      {p && (
        <Form action={deletePost} className="danger" confirm="Delete this post? This can’t be undone.">
          <input type="hidden" name="id" value={p.id} />
          <button className="link-button">Delete post</button>
        </Form>
      )}
    </>
  );
}
