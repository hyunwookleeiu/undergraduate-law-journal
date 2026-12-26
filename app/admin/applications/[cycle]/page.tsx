import type { Metadata } from "next";
import Link from "next/link";
import CopyButton from "@/components/admin/CopyButton";
import DecisionSelect from "@/components/admin/DecisionSelect";
import { Field, Form } from "@/components/admin/Form";
import { loadCycle } from "@/lib/applications";
import { STAGE_NAMES, deletesAt, outcomeFor, stageOf } from "@/lib/cycles";
import { dayOnly, longTime } from "@/lib/time";
import type { Section } from "@/lib/types";
import { addToMasthead, deleteCycle, dropReviewer, setReady } from "../actions";

export const metadata: Metadata = { title: "Applications" };

export default async function CyclePage({ params }: { params: Promise<{ cycle: string }> }) {
  const { cycle: id } = await params;
  const { db, id: me, cycle, criteria, applications, reviewers, marks, reviews } = await loadCycle(id);
  const stage = stageOf(cycle);
  const now = new Date().getTime();
  const total = applications.length;

  const mine = new Set(marks.filter((m) => m.reviewer_id === me).map((m) => m.application_id));
  const reviewing = reviewers.some((r) => r.user_id === me && !r.dropped);
  const nextUp = applications.find((a) => !mine.has(a.id));
  const emails = applications.map((a) => a.email).filter(Boolean);
  const isRepeat = (email: string) => emails.filter((e) => e === email).length > 1;

  const results = stage === "results"
    ? applications.map((a) => ({ a, outcome: outcomeFor(a.id, reviews, reviewers, criteria) }))
        .sort((x, y) => (y.outcome.total ?? -1) - (x.outcome.total ?? -1))
    : [];
  const emailsFor = (d: string) => applications.filter((a) => a.decision === d && a.email).map((a) => a.email).join(", ");
  const accepted = applications.filter((a) => a.decision === "accepted");
  const { data: sections } = accepted.length
    ? await db.from("masthead_sections").select("*").order("sort", { ascending: true }).returns<Section[]>() : { data: null };

  return (
    <>
      <div className="admin-head">
        <h1>{cycle.title} applications</h1>
        {stage !== "deleted" && <Link href={`/admin/applications/${id}/edit`}>Edit form and dates</Link>}
      </div>
      <dl className="facts facts-top">
        <div><dt>Status</dt><dd>{STAGE_NAMES[stage]}</dd></div>
        <div><dt>Applications</dt><dd>{longTime(cycle.opens_at)} to {longTime(cycle.closes_at)}</dd></div>
        <div><dt>Reviews due</dt><dd>{longTime(cycle.review_due_at)}</dd></div>
        <div>
          <dt>{cycle.purged_at ? "Deleted" : "Deletes on"}</dt>
          <dd>{dayOnly(cycle.purged_at ?? deletesAt(cycle))}<span className="small block">Files, answers, emails and scores are deleted. Names and decisions stay.</span></dd>
        </div>
      </dl>

      {(stage === "draft" || stage === "scheduled" || stage === "open") && (
        <section className="admin-group">
          <h2>Form</h2>
          <div className="save-row">
            <Link className="button button-quiet" href={`/admin/applications/${id}/preview`}>Preview</Link>
            {(!cycle.ready || !total) && (
              <Form action={setReady}>
                <input type="hidden" name="id" value={id} />
                <button className={cycle.ready ? "button button-quiet" : "button"} name="ready" value={cycle.ready ? "no" : "yes"}>
                  {cycle.ready ? "Back to draft" : "Publish form"}
                </button>
              </Form>
            )}
          </div>
          <p className="small note">
            {cycle.ready ? "The form opens and closes by itself on the dates above." : "Only admins can see this cycle until you publish it."}
          </p>
        </section>
      )}

      {total > 0 && (stage === "open" || stage === "review") && (
        <section className="admin-group">
          <h2>Reviews</h2>
          <p>
            {reviewing ? `You’ve reviewed ${mine.size} of ${total}.` : "You aren’t a reviewer for this cycle."}{" "}
            Nobody can see scores until applications close and every review is in.
          </p>
          {reviewing && nextUp && <p className="save-row"><Link className="button" href={`/admin/applications/${id}/${nextUp.id}`}>{mine.size ? "Continue reviewing" : "Start reviewing"}</Link></p>}
          <ul className="progress">
            {reviewers.map((r) => {
              const count = marks.filter((m) => m.reviewer_id === r.user_id).length;
              return (
                <li key={r.user_id}>
                  <span>{r.name}{r.user_id === me && " (you)"}</span>
                  <progress max={total} value={count} aria-label={`${r.name}, ${count} of ${total} reviewed`} />
                  <span className="small">{count} of {total}</span>
                  {r.dropped
                    ? <span className="small">Dropped by {r.dropped_by} on {dayOnly(r.dropped_at!)}</span>
                    : stage === "review" && count < total && now > Date.parse(cycle.review_due_at) && (
                      <Form action={dropReviewer} confirm={`Drop ${r.name}? None of their scores will count, everyone will see that you did this, and it can’t be undone.`}>
                        <input type="hidden" name="cycle_id" value={id} /><input type="hidden" name="user_id" value={r.user_id} />
                        <button className="link-button" aria-label={`Drop ${r.name}`}>Drop</button>
                      </Form>
                    )}
                </li>
              );
            })}
          </ul>
          <p className="small note">
            After the review deadline, any admin can drop someone who hasn’t finished, so one person can’t hold up the results.
          </p>
        </section>
      )}

      {stage === "results" ? (
        <>
          <section className="admin-group">
            <div className="admin-head"><h2>Results</h2><a href={`/admin/applications/${id}/export`}>Download results (CSV)</a></div>
            <p className="small">Average total out of {criteria.length * 5}. People who sat out or were dropped aren’t counted.</p>
            {reviewers.some((r) => r.dropped) && (
              <p className="small">{reviewers.filter((r) => r.dropped).map((r) => `${r.name} was dropped by ${r.dropped_by} on ${dayOnly(r.dropped_at!)}.`).join(" ")}</p>
            )}
            <div className="scroll">
              <table>
                <thead>
                  <tr><th>Applicant</th><th className="num">Total</th>{criteria.map((c) => <th className="num" key={c.id}>{c.name}</th>)}<th className="num">Reviews</th><th>Decision</th></tr>
                </thead>
                <tbody>
                  {results.map(({ a, outcome }) => (
                    <tr key={a.id}>
                      <td><Link href={`/admin/applications/${id}/${a.id}`}>{a.name}</Link>{a.is_returning && <span className="small block">Returning</span>}</td>
                      <td className="num"><strong>{outcome.total?.toFixed(1) ?? "None"}</strong></td>
                      {criteria.map((c) => <td className="num" key={c.id}>{outcome.byCriterion[c.id]?.toFixed(1) ?? ""}</td>)}
                      <td className="num">{outcome.counted}</td>
                      <td><DecisionSelect application={a.id} name={a.name} decision={a.decision} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          <section className="admin-group">
            <h2>Emails to copy</h2>
            <div className="save-row">
              {[["accepted", "Accepted"], ["waitlisted", "Waitlisted"], ["declined", "Declined"]].map(([key, label]) =>
                emailsFor(key) && <CopyButton key={key} text={emailsFor(key)} label={`${label} (${applications.filter((a) => a.decision === key).length})`} />)}
              {!applications.some((a) => a.decision) && <p className="small">These appear once you’ve made decisions.</p>}
            </div>
            <p className="small note">Paste them in the BCC field so applicants can’t see each other.</p>
          </section>
          {accepted.length > 0 && Boolean(sections?.length) && (
            <section className="admin-group">
              <h2>Add accepted applicants to the masthead</h2>
              <Form action={addToMasthead}>
                <input type="hidden" name="cycle_id" value={id} />
                <Field label="Section"><select name="section_id">{sections?.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}</select></Field>
                <div className="options">{accepted.map((a) => <label className="check" key={a.id}><input type="checkbox" name="person" value={a.id} /> {a.name}</label>)}</div>
                <button className="button">Add to masthead</button>
              </Form>
            </section>
          )}
        </>
      ) : total > 0 && (
        <section className="admin-group">
          <h2>{total} {total === 1 ? "applicant" : "applicants"}</h2>
          <ul className="admin-list">
            {applications.map((a) => (
              <li key={a.id}>
                {stage === "deleted" ? <span>{a.name}</span> : <Link href={`/admin/applications/${id}/${a.id}`}>{a.name}</Link>}
                <span className="small">
                  {a.email}
                  {isRepeat(a.email) && <span className="block state-off">Same email as another application</span>}
                  {a.is_returning && <span className="block">Says they’re a returning member</span>}
                </span>
                <span className="state">{stage === "deleted" ? a.decision ?? "No decision" : reviewing ? (mine.has(a.id) ? "Reviewed" : "To review") : ""}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {total === 0 && (
        <Form action={deleteCycle} className="danger" confirm={`Delete the ${cycle.title} cycle and its questions?`}>
          <input type="hidden" name="id" value={id} /><button className="link-button">Delete cycle</button>
        </Form>
      )}
    </>
  );
}
