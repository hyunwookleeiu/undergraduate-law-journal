import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ArticleForm from "@/components/admin/ArticleForm";
import { requireAdmin } from "@/lib/admin";
import type { Article, Issue } from "@/lib/types";

export const metadata: Metadata = { title: "Edit article" };

export default async function EditArticle({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { db } = await requireAdmin();
  const [{ data: article }, { data: issues }] = await Promise.all([
    db.from("articles").select("*").eq("id", id).maybeSingle<Article>(),
    db.from("issues").select("*").order("volume", { ascending: false }).order("number", { ascending: false }).returns<Issue[]>(),
  ]);
  if (!article) notFound();
  const live = article.published && article.pdf_path && issues?.find((i) => i.id === article.issue_id)?.published;
  return (
    <>
      <div className="admin-head">
        <h1>Edit article</h1>
        {live && <a href={`/articles/${article.slug}`} target="_blank" rel="noreferrer">View on site</a>}
      </div>
      <ArticleForm key={article.id} article={article} issues={issues ?? []} />
    </>
  );
}
