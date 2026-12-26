import type { Metadata } from "next";
import { Numeral } from "@/components/Cover";
import Library, { EntryRow } from "@/components/Library";
import { getArticles, getIssues } from "@/lib/data";
import { articleEntry } from "@/lib/entries";
import { roman } from "@/lib/format";

export const metadata: Metadata = {
  title: "Issues",
  description: "Every issue of the Undergraduate Law Journal at Indiana University, searchable by topic and author.",
};

export default async function Issues() {
  const [issues, articles] = await Promise.all([getIssues(), getArticles()]);
  const inOrder = issues.flatMap((i) =>
    articles.filter((a) => a.issue_id === i.id).map((a) => ({ issue: i, entry: articleEntry(a, i) })),
  );

  return (
    <div className="wrap page">
      <h1>Issues</h1>
      <Library entries={inOrder.map((x) => x.entry)} noun={["article", "articles"]} groupLabel="issue">
        {issues.length === 0 && <p className="empty">No issues published yet.</p>}
        {issues.map((issue) => (
          <section className="volume" key={issue.id} aria-label={`Volume ${roman(issue.volume)}, Issue ${issue.number}`}>
            <div className="volume-plate">
              <Numeral className="volume-numeral" volume={issue.volume} />
              <h2>Volume {roman(issue.volume)}, Issue {issue.number}</h2>
              <p>{issue.term} {issue.year}</p>
            </div>
            <ul className="entries">
              {inOrder.filter((x) => x.issue.id === issue.id).map((x) => <EntryRow key={x.entry.id} entry={x.entry} />)}
            </ul>
          </section>
        ))}
      </Library>
    </div>
  );
}
