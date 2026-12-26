import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/admin";
import { issueName, names } from "@/lib/format";
import type { Article, Issue } from "@/lib/types";

export const metadata: Metadata = { title: "Articles" };

export default async function Articles() {
  const { db } = await requireAdmin();
  const [{ data: issues }, { data: articles }] = await Promise.all([
    db.from("issues").select("*").order("volume", { ascending: false }).order("number", { ascending: false }).returns<Issue[]>(),
    db.from("articles").select("*").order("sort", { ascending: true }).order("title", { ascending: true }).returns<Article[]>(),
  ]);
  return (
    <>
      <div className="admin-head"><h1>Articles</h1><Link className="button" href="/admin/articles/new">New article</Link></div>
      {!issues?.length && <p className="empty">Add an issue first, then add its articles.</p>}
      {issues?.map((issue) => {
        const list = articles?.filter((a) => a.issue_id === issue.id) ?? [];
        return (
          <section className="admin-group" key={issue.id}>
            <h2>{issueName(issue)} <span>{issue.term} {issue.year}{issue.published ? "" : ", not published"}</span></h2>
            {list.length === 0 && <p className="small">No articles yet.</p>}
            <ul className="admin-list">
              {list.map((a) => (
                <li key={a.id}>
                  <Link href={`/admin/articles/${a.id}`}>{a.title}</Link>
                  <span className="small">{names(a.authors)}</span>
                  <span className={a.published && a.pdf_path ? "state" : "state state-off"}>
                    {!a.published ? "Draft" : a.pdf_path ? "Published" : "Published, needs PDF"}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </>
  );
}
