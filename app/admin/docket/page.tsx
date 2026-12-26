import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/admin";
import { longDate, names } from "@/lib/format";
import type { Post } from "@/lib/types";

export const metadata: Metadata = { title: "The Docket" };

export default async function Posts() {
  const { db } = await requireAdmin();
  const { data } = await db.from("posts").select("*")
    .order("published_on", { ascending: false, nullsFirst: true }).order("title", { ascending: true }).returns<Post[]>();
  return (
    <>
      <div className="admin-head"><h1>The Docket</h1><Link className="button" href="/admin/docket/new">New post</Link></div>
      {!data?.length && <p className="empty">No posts yet.</p>}
      <ul className="admin-list">
        {data?.map((p) => (
          <li key={p.id}>
            <Link href={`/admin/docket/${p.id}`}>{p.title}</Link>
            <span className="small">{names(p.authors)}{p.published_on && `, ${longDate(p.published_on)}`}</span>
            <span className={p.published && p.body.trim() ? "state" : "state state-off"}>
              {!p.published ? "Draft" : p.body.trim() ? "Published" : "Published, needs text"}
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}
