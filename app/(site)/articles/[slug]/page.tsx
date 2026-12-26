import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Cite from "@/components/Cite";
import PdfReader from "@/components/PdfReader";
import { getArticles, getIssues, getSettings } from "@/lib/data";
import { SITE_URL } from "@/lib/env";
import { citeArticle, issueName, names } from "@/lib/format";

type Props = { params: Promise<{ slug: string }> };

async function find(slug: string) {
  const [articles, issues] = await Promise.all([getArticles(), getIssues()]);
  const article = articles.find((a) => a.slug === slug && a.pdf_path);
  const issue = issues.find((i) => i.id === article?.issue_id);
  return article && issue ? { article, issue } : null;
}

export async function generateStaticParams() {
  return (await getArticles()).filter((a) => a.pdf_path).map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const found = await find((await params).slug);
  if (!found) return {};
  const { article: a, issue } = found;
  // The citation_* tags are how Google Scholar recognises an article.
  const scholar: Record<string, string | string[]> = {
    citation_title: a.title,
    citation_author: a.authors,
    citation_publication_date: String(issue.year),
    citation_journal_title: "Undergraduate Law Journal at Indiana University",
    citation_volume: String(issue.volume),
    citation_issue: String(issue.number),
    citation_pdf_url: `${SITE_URL}/articles/${a.slug}/pdf`,
  };
  if (a.first_page) scholar.citation_firstpage = String(a.first_page);
  if (a.last_page) scholar.citation_lastpage = String(a.last_page);
  return {
    title: a.title,
    description: a.abstract.slice(0, 300) || undefined,
    authors: a.authors.map((name) => ({ name })),
    alternates: { canonical: `/articles/${a.slug}` },
    openGraph: { title: a.title, type: "article" },
    other: scholar,
  };
}

export default async function ArticlePage({ params }: Props) {
  const found = await find((await params).slug);
  if (!found) notFound();
  const { article: a, issue } = found;
  const settings = await getSettings();
  // The file name changes when a PDF is replaced, so readers never get an old copy.
  const pdf = `/articles/${a.slug}/pdf?v=${a.pdf_path!.slice(0, 8)}`;

  return (
    <article className="page">
      <div className="wrap reading">
        <h1 className="title">{a.title}</h1>
        <p className="byline">{names(a.authors)}</p>
        <p className="byline-more">
          <span><Link href="/issues">{issueName(issue)}</Link> ({issue.term} {issue.year})</span>
          {a.first_page && <span>{a.last_page ? `Pages ${a.first_page} to ${a.last_page}` : `Page ${a.first_page}`}</span>}
        </p>
        <div className="actions">
          <a className="button" href={`${pdf}&download=1`}>Download PDF</a>
          <Cite citation={citeArticle(a, issue, settings.citation_name, SITE_URL)} />
        </div>
        {a.abstract && (
          <section className="abstract">
            <h2>Abstract</h2>
            {a.abstract.split(/\n{2,}/).map((p, i) => <p key={i}>{p}</p>)}
          </section>
        )}
      </div>
      <PdfReader url={pdf} title={a.title} />
    </article>
  );
}
