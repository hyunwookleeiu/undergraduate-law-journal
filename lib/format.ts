import type { Article, Issue, Post } from "./types";

export function roman(n: number): string {
  const table: [number, string][] = [
    [100, "C"], [90, "XC"], [50, "L"], [40, "XL"],
    [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"],
  ];
  let out = "";
  for (const [value, mark] of table) {
    while (n >= value) {
      out += mark;
      n -= value;
    }
  }
  return out;
}

export const issueName = (i: Pick<Issue, "volume" | "number">) =>
  `Volume ${roman(i.volume)}, Issue ${i.number}`;

export function names(list: string[]): string {
  if (list.length < 3) return list.join(" & ");
  return `${list.slice(0, -1).join(", ")} & ${list[list.length - 1]}`;
}

/** Dates are stored as plain days, so format them in UTC to avoid shifting by one. */
export function longDate(day: string): string {
  return new Date(`${day}T00:00:00Z`).toLocaleDateString("en-US", {
    year: "numeric", month: "long", day: "numeric", timeZone: "UTC",
  });
}

const BLUEBOOK_MONTHS = [
  "Jan.", "Feb.", "Mar.", "Apr.", "May", "June",
  "July", "Aug.", "Sept.", "Oct.", "Nov.", "Dec.",
];

/** A citation in three parts, so the title can be set in italics. */
export type Citation = { before: string; title: string; after: string };

export function citeArticle(a: Article, issue: Issue, journal: string, siteUrl: string): Citation {
  const place = `${issue.volume} ${journal}`;
  return {
    before: `${names(a.authors)}, `,
    title: a.title,
    after: a.first_page
      ? `, ${place} ${a.first_page} (${issue.year}).`
      : `, ${place} (${issue.year}), ${siteUrl}/articles/${a.slug}.`,
  };
}

export function citePost(p: Post, journal: string, siteUrl: string): Citation {
  let date = "";
  if (p.published_on) {
    const [y, m, d] = p.published_on.split("-").map(Number);
    date = ` (${BLUEBOOK_MONTHS[m - 1]} ${d}, ${y})`;
  }
  return {
    before: `${names(p.authors)}, `,
    title: p.title,
    after: `, ${journal}: The Docket${date}, ${siteUrl}/docket/${p.slug}.`,
  };
}

export function slugify(text: string): string {
  const slug = text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f'’‘]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (slug.length <= 80) return slug || "untitled";
  return slug.slice(0, 80).replace(/-[^-]*$/, "");
}

export const splitList = (text: string) =>
  text.split(",").map((s) => s.trim()).filter(Boolean);
