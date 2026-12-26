import type { Metadata } from "next";
import PostForm from "@/components/admin/PostForm";

export const metadata: Metadata = { title: "New post" };

export default function NewPost() {
  return <><h1>New post</h1><PostForm /></>;
}
