import type { Metadata } from "next";
import Library from "@/components/Library";
import { getPosts } from "@/lib/data";
import { postEntry } from "@/lib/entries";

export const metadata: Metadata = {
  title: "The Docket",
  description: "Commentary on new cases, statutes and rules by members of the Undergraduate Law Journal.",
};

export default async function Docket() {
  const posts = await getPosts();
  return (
    <div className="wrap page">
      <h1>The Docket</h1>
      <p className="lead">Commentary on new cases, statutes and rules, published between issues.</p>
      <Library entries={posts.map(postEntry)} noun={["post", "posts"]} />
    </div>
  );
}
