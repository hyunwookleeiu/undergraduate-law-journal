import type { Metadata } from "next";
import Link from "next/link";
import ArticleForm from "@/components/admin/ArticleForm";
import { requireAdmin } from "@/lib/admin";
import type { Issue } from "@/lib/types";

export const metadata: Metadata = { title: "New article" };

export default async function NewArticle() {
  const { db } = await requireAdmin();
  const { data } = await db.from("issues").select("*")
    .order("volume", { ascending: false }).order("number", { ascending: false }).returns<Issue[]>();
  return (
    <>
      <h1>New article</h1>
      {data?.length ? <ArticleForm issues={data} /> : <p>Articles belong to an issue. <Link href="/admin/issues">Add an issue first</Link>.</p>}
    </>
  );
}
