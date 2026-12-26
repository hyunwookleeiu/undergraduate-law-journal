import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Cite from "@/components/Cite";
import Prose from "@/components/Prose";
import { getPosts, getSettings } from "@/lib/data";
import { SITE_URL } from "@/lib/env";
import { citePost, longDate, names } from "@/lib/format";

type Props = { params: Promise<{ slug: string }> };

const find = async (slug: string) =>
  (await getPosts()).find((p) => p.slug === slug && p.body.trim());

export async function generateStaticParams() {
  return (await getPosts()).filter((p) => p.body.trim()).map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const post = await find((await params).slug);
  if (!post) return {};
  return {
    title: post.title,
    description: post.summary || undefined,
    authors: post.authors.map((name) => ({ name })),
    alternates: { canonical: `/docket/${post.slug}` },
    openGraph: { title: post.title, description: post.summary || undefined, type: "article" },
  };
}

export default async function PostPage({ params }: Props) {
  const post = await find((await params).slug);
  if (!post) notFound();
  const settings = await getSettings();

  return (
    <article className="wrap page reading">
      <header>
        <h1 className="title">{post.title}</h1>
        <p className="byline">{names(post.authors)}</p>
        <p className="byline-more">
          {post.published_on && <span>{longDate(post.published_on)}</span>}
          {post.editor && <span>Edited by {post.editor}</span>}
        </p>
        <div className="actions">
          <Cite citation={citePost(post, settings.citation_name, SITE_URL)} />
        </div>
      </header>
      <Prose text={post.body} />
    </article>
  );
}
