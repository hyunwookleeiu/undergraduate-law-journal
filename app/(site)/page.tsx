import Link from "next/link";
import Cover from "@/components/Cover";
import { EntryRow } from "@/components/Library";
import { getArticles, getIssues, getPosts, getSettings } from "@/lib/data";
import { postEntry } from "@/lib/entries";

export default async function Home() {
  const [issues, articles, posts, settings] = await Promise.all([
    getIssues(), getArticles(), getPosts(), getSettings(),
  ]);
  const latest = issues[0];

  return (
    <>
      <div className="wrap hero">
        <h1>Legal scholarship by undergraduates at Indiana University</h1>
        <p className="lead">
          We publish two issues a year and shorter commentary on The Docket. Students write and edit all of it.
        </p>
      </div>

      {latest && (
        <div className="wrap">
          <Cover issue={latest} articles={articles.filter((a) => a.issue_id === latest.id)} />
          <p className="after-cover"><Link href="/issues">See all issues</Link></p>
        </div>
      )}

      {posts.length > 0 && (
        <section className="wrap split">
          <div>
            <h2>The Docket</h2>
            <p className="aside">Commentary on new cases, statutes and rules, published between issues.</p>
            <p><Link href="/docket">All posts</Link></p>
          </div>
          <ul className="entries">{posts.slice(0, 4).map((p) => <EntryRow key={p.id} entry={postEntry(p)} />)}</ul>
        </section>
      )}

      <section className="band">
        <div className="wrap band-row">
          <div>
            <h2>Write or edit with us</h2>
            <p>
              {settings.recruitment_open
                ? `Applications for ${settings.recruitment_term} are open to every IU Bloomington undergraduate, in any major.`
                : "Every IU Bloomington undergraduate can apply, in any major. No legal background needed."}
            </p>
          </div>
          <Link className="button" href="/join">{settings.recruitment_open ? "Apply" : "How to join"}</Link>
        </div>
      </section>
    </>
  );
}
