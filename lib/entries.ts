import type { Entry } from "@/components/Library";
import { issueName, longDate, names } from "./format";
import type { Article, Issue, Post } from "./types";

export const articleEntry = (a: Article, issue?: Issue): Entry => ({
  id: a.id,
  title: a.title,
  href: a.pdf_path ? `/articles/${a.slug}` : null,
  authors: a.authors,
  topics: a.topics,
  detail: names(a.authors),
  summary: a.abstract.length > 260 ? `${a.abstract.slice(0, 260).replace(/\s+\S*$/, "")}…` : a.abstract,
  group: issue && issueName(issue),
});

export const postEntry = (p: Post): Entry => ({
  id: p.id,
  title: p.title,
  href: p.body.trim() ? `/docket/${p.slug}` : null,
  authors: p.authors,
  topics: p.topics,
  detail: names(p.authors) + (p.published_on ? `, ${longDate(p.published_on)}` : ""),
  summary: p.summary,
});
