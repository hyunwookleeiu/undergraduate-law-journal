import Link from "next/link";
import type { CSSProperties } from "react";
import { names, roman } from "@/lib/format";
import type { Article, Issue } from "@/lib/types";

export function Numeral({ volume, className }: { volume: number; className: string }) {
  const text = roman(volume);
  return <span className={className} style={{ "--chars": text.length } as CSSProperties} aria-hidden="true">{text}</span>;
}

/** The latest issue as a journal cover, with its contents printed on the front. */
export default function Cover({ issue, articles }: { issue: Issue; articles: Article[] }) {
  return (
    <section className="cover" aria-labelledby="cover-title">
      <div className="cover-plate">
        <Numeral className="cover-numeral" volume={issue.volume} />
        <h2 id="cover-title">
          Volume {roman(issue.volume)}, Issue {issue.number}
          <span>{issue.term} {issue.year}</span>
        </h2>
      </div>
      <ol className="cover-contents">
        {articles.map((a) => (
          <li key={a.id}>
            {a.pdf_path ? <Link href={`/articles/${a.slug}`}>{a.title}</Link> : <span className="cover-item">{a.title}</span>}
            <span className="cover-author">{names(a.authors)}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
