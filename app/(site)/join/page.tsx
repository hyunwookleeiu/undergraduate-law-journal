import type { Metadata } from "next";
import Link from "next/link";
import { getCurrentCycle, getSettings } from "@/lib/data";
import { EMAIL } from "@/lib/contact";
import { longTime } from "@/lib/time";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Join",
  description: "How to join the Undergraduate Law Journal at Indiana University as a writer or editor.",
};

const FAQ = [
  ["I’m a first-year and not pre-law. Should I apply?",
    "Yes. Many of our most active members joined as first-years with little or no legal background. Joining early also gives you more time to take on leadership roles and to practice legal writing before law school applications."],
  ["Is there a GPA requirement?", "Only good academic standing with the university. We don’t set a separate cutoff."],
  ["What if I miss the recruitment window?", "Email us and we’ll add you to the interest list. We sometimes take new members mid-cycle when a team needs help."],
  ["Can students from other universities submit?", "Yes. Our issues regularly include authors from other universities. Staff positions are limited to IU Bloomington students."],
];

export default async function Join() {
  const [s, current] = await Promise.all([getSettings(), getCurrentCycle()]);
  return (
    <div className="wrap page">
      <h1>Join the journal</h1>
      <p className="lead">You don’t need to be pre-law or have experience. You need to care about careful writing.</p>

      <div className="notice">
        {current?.open ? (
          <>
            <p>Applications for {current.cycle.title} are open until {longTime(current.cycle.closes_at)}.</p>
            <Link className="button" href="/apply">Apply</Link>
          </>
        ) : (
          <>
            <p>
              {current
                ? `Applications for ${current.cycle.title} open ${longTime(current.cycle.opens_at)}.`
                : "Applications are closed right now. Email us to join the interest list for the next cycle."}
            </p>
            <a className="button" href={`mailto:${EMAIL}`}>Email us</a>
          </>
        )}
      </div>

      <section className="split">
        <h2>Ways to take part</h2>
        <dl className="facts">
          <div><dt>Staff writer</dt><dd>Research and write articles on legal topics, recent cases and policy issues.</dd></div>
          <div><dt>Staff editor</dt><dd>Supervise and mentor writers from first draft to publication. This is a smaller, selective group.</dd></div>
          <div><dt>Partner or sponsor</dt><dd>Law firms, student organizations and academic departments can co-host our symposium or support printing costs.</dd></div>
        </dl>
      </section>

      {s.member_terms.length > 0 && (
        <section className="split">
          <h2>What we ask of members</h2>
          <dl className="facts">{s.member_terms.map((t) => <div key={t.label}><dt>{t.label}</dt><dd>{t.value}</dd></div>)}</dl>
        </section>
      )}

      {s.recruitment_steps.length > 0 && (
        <section className="split">
          <h2>{s.recruitment_term} dates</h2>
          <dl className="facts">
            {s.recruitment_steps.map((x, i) => (
              <div key={i}><dt>{x.title}</dt><dd>{x.when}{x.detail && <span className="small block">{x.detail}</span>}</dd></div>
            ))}
          </dl>
        </section>
      )}

      <section className="split">
        <h2>Questions</h2>
        <div className="faq">
          {FAQ.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}
        </div>
      </section>
    </div>
  );
}
