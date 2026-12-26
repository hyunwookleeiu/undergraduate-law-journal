"use client";

import { useState } from "react";
import { deleteArticle, saveArticle } from "@/app/admin/actions";
import { PDF_BUCKET } from "@/lib/env";
import { issueName } from "@/lib/format";
import { browserClient } from "@/lib/supabase/browser";
import type { Article, Issue } from "@/lib/types";
import { Field, Form, PublishButtons, Text } from "./Form";

const MAX_MB = 20;

function PdfField({ initial }: { initial: string | null }) {
  const [path, setPath] = useState(initial ?? "");
  const [status, setStatus] = useState(initial ? "A PDF is attached. Choose another file to replace it." : "");
  const [error, setError] = useState("");

  async function upload(file: File | undefined) {
    if (!file) return;
    setError("");
    if (file.type !== "application/pdf") return setError("Choose a PDF file.");
    if (file.size > MAX_MB * 1024 * 1024) return setError(`That file is over ${MAX_MB} MB. Export a smaller PDF.`);
    setStatus(`Uploading ${file.name}…`);
    const name = `${crypto.randomUUID()}.pdf`;
    const { error: failed } = await browserClient().storage.from(PDF_BUCKET)
      .upload(name, file, { contentType: "application/pdf" });
    if (failed) {
      setStatus("");
      return setError("The upload didn’t finish. Try again.");
    }
    setPath(name);
    setStatus(`${file.name} uploaded. Save the article to keep it.`);
  }

  return (
    <Field label="PDF" hint={`Up to ${MAX_MB} MB. Readers can’t open the article until a PDF is attached.`}>
      <input type="file" accept="application/pdf" onChange={(e) => upload(e.target.files?.[0])} />
      <input type="hidden" name="pdf_path" value={path} />
      {status && <span className="small">{status}</span>}
      {error && <span className="form-error" role="alert">{error}</span>}
    </Field>
  );
}

export default function ArticleForm({ article: a, issues }: { article?: Article; issues: Issue[] }) {
  return (
    <>
      <Form action={saveArticle} className="editor-form" guard>
        <input type="hidden" name="id" value={a?.id ?? ""} />
        <Field label="Title"><textarea name="title" rows={2} defaultValue={a?.title} required /></Field>
        <Text label="Authors" name="authors" defaultValue={a?.authors.join(", ")} hint="Separate names with commas." required />
        <div className="field-row">
          <Field label="Issue">
            <select name="issue_id" defaultValue={a?.issue_id ?? issues[0]?.id}>
              {issues.map((i) => <option key={i.id} value={i.id}>{issueName(i)}{i.published ? "" : " (not published)"}</option>)}
            </select>
          </Field>
          <Field label="Type">
            <select name="kind" defaultValue={a?.kind ?? "Article"}>
              {["Article", "Note", "Comment", "Essay"].map((k) => <option key={k}>{k}</option>)}
            </select>
          </Field>
        </div>
        <PdfField initial={a?.pdf_path ?? null} />
        <Field label="Abstract" hint="Leave a blank line between paragraphs.">
          <textarea name="abstract" rows={8} defaultValue={a?.abstract} />
        </Field>
        <Text label="Topics" name="topics" defaultValue={a?.topics.join(", ")} hint="Separate with commas. Readers can filter by these." />
        <div className="field-row">
          <Text label="First page" name="first_page" type="number" min={1} defaultValue={a?.first_page ?? ""} />
          <Text label="Last page" name="last_page" type="number" min={1} defaultValue={a?.last_page ?? ""} />
          <Text label="Order in issue" name="sort" type="number" min={0} defaultValue={a?.sort ?? ""} />
        </div>
        <PublishButtons published={a?.published ?? false} />
      </Form>
      {a && (
        <Form action={deleteArticle} className="danger" confirm="Delete this article and its PDF? This can’t be undone.">
          <input type="hidden" name="id" value={a.id} />
          <button className="link-button">Delete article</button>
        </Form>
      )}
    </>
  );
}
