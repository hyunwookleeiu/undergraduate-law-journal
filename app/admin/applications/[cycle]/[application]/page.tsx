import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Form } from "@/components/admin/Form";
import ReviewForm from "@/components/admin/ReviewForm";
import { loadCycle } from "@/lib/applications";
import { deletesAt, outcomeFor, stageOf } from "@/lib/cycles";
import { dayOnly, longTime } from "@/lib/time";
import { countWords, modeFor, type Question, type StoredFile } from "@/supabase/functions/applications/rules";
import { deleteApplication } from "../../actions";

export const metadata: Metadata = { title: "Review application" };

function Shown({ q, value }: { q: Question; value: unknown }) {
  if (value === undefined || value === null) return <p className="small">No answer</p>;
  if (q.kind === "file") {
    const file = value as StoredFile;
    return <p><a href={`/admin/applications/file/${file.path}`} target="_blank" rel="noreferrer">Open PDF</a> <span className="small">{file.name}</span></p>;
  }
  if (q.kind === "ranked") return <p className="as-typed">{(value as string[]).map((v, i) => `${i ? "Second" : "First"}: ${v}`).join("\n")}</p>;
  if (Array.isArray(value)) return <p>{value.join(", ")}</p>;
  if (value === true) return <p>Agreed</p>;
  return (
    <>
      <p className="as-typed">{String(value)}</p>
      {q.kind === "long" && <p className="small">{countWords(String(value))} words</p>}
    </>
  );
}

export default async function ReviewPage({ params }: { params: Promise<{ cycle: string; application: string }> }) {
  const { cycle: cycleId, application: id } = await params;
  const { id: me, cycle, questions, criteria, applications, reviewers, marks, reviews } = await loadCycle(cycleId);
  const at = applications.findIndex((a) => a.id === id);
  const a = applications[at];
  if (!a || cycle.purged_at) notFound();

  const stage = stageOf(cycle);
  const reviewing = reviewers.some((r) => r.user_id === me && !r.dropped);
  const mine = new Set(marks.filter((m) => m.reviewer_id === me).map((m) => m.application_id));
  const order = [...applications.slice(at + 1), ...applications.slice(0, at)];
  const next = order.find((x) => !mine.has(x.id));
  const repeats = applications.filter((x) => x.id !== id && x.email === a.email);
  const outcome = stage === "results" ? outcomeFor(id, reviews, reviewers, criteria) : null;
  const nameOf = (user: string) => reviewers.find((r) => r.user_id === user);

  return (
    <>
      <div className="admin-head crumb">
        <p><Link href={`/admin/applications/${cycleId}`}>{cycle.title} applications</Link></p>
        <p className="small">{at + 1} of {applications.length}</p>
      </div>
      <h1>{a.name}</h1>
      <p className="byline-more">
        <span>{a.email}</span><span>Received {longTime(a.submitted_at)}</span>
        {a.is_returning && <span>Says they’re a returning member</span>}
      </p>
      {repeats.length > 0 && (
        <p className="form-error">
          The same email was used on {repeats.map((r, i) => <span key={r.id}>{i > 0 && ", "}<Link href={`/admin/applications/${cycleId}/${r.id}`}>another application ({r.name}, {longTime(r.submitted_at)})</Link></span>)}.
          If it’s the same person, delete the one that shouldn’t count.
        </p>
      )}

      <div className="review">
        <div className="answers">
          {questions.filter((q) => modeFor(q, a.is_returning) !== "hidden").map((q) => (
            <section key={q.id}><h2>{q.label}</h2><Shown q={q} value={a.answers[q.id]} /></section>
          ))}
          <p className="small">This application is deleted on {dayOnly(deletesAt(cycle))}.</p>
        </div>
        <aside>
          {outcome ? (
            <>
              <h2>{outcome.total === null ? "No scores" : `${outcome.total.toFixed(1)} of ${criteria.length * 5}`}</h2>
              <ul className="given">
                {reviews.filter((r) => r.application_id === id).map((r) => {
                  const who = nameOf(r.reviewer_id);
                  return (
                    <li key={r.reviewer_id}>
                      <strong>{who?.name ?? "Former admin"}</strong>{who?.dropped && <span className="small"> (dropped, not counted)</span>}
                      <p className="small">{r.sitting_out ? "Sat out: knows the applicant" : criteria.map((c) => `${c.name} ${r.scores[c.id]}`).join(", ")}</p>
                      {r.comment && <p className="as-typed">{r.comment}</p>}
                    </li>
                  );
                })}
              </ul>
            </>
          ) : reviewing ? (
            <ReviewForm key={id} cycleId={cycleId} applicationId={id} criteria={criteria} next={next?.id}
              mine={reviews.find((r) => r.application_id === id && r.reviewer_id === me)} />
          ) : <p>You aren’t a reviewer for this cycle.</p>}
        </aside>
      </div>
      <Form action={deleteApplication} className="danger" confirm={`Delete ${a.name}’s application, files and reviews? This can’t be undone.`}>
        <input type="hidden" name="id" value={id} /><button className="link-button">Delete application</button>
      </Form>
    </>
  );
}
