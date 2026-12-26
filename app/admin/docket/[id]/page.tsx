import type { Metadata } from "next";
import { notFound } from "next/navigation";
import PostForm from "@/components/admin/PostForm";
import { requireAdmin } from "@/lib/admin";
import type { Post } from "@/lib/types";

export const metadata: Metadata = { title: "Edit post" };

export default async function EditPost({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { db } = await requireAdmin();
  const { data: post } = await db.from("posts").select("*").eq("id", id).maybeSingle<Post>();
  if (!post) notFound();
  return (
    <>
      <div className="admin-head">
        <h1>Edit post</h1>
        {post.published && post.body.trim() && <a href={`/docket/${post.slug}`} target="_blank" rel="noreferrer">View on site</a>}
      </div>
      <PostForm key={post.id} post={post} />
    </>
  );
}
