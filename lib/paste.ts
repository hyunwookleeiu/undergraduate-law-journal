import TurndownService from "turndown";

const clean = (html: string) => new DOMParser().parseFromString(html, "text/html");

/**
 * Turns text pasted from Word or Google Docs into Markdown, keeping bold,
 * italics, links, lists, headings and Word footnotes.
 */
export function htmlToMarkdown(html: string): string {
  const doc = clean(html);
  doc.querySelectorAll("style, script, meta, link, title").forEach((el) => el.remove());

  // Google Docs wraps everything in a <b> that isn't actually bold.
  doc.querySelectorAll('b[id^="docs-internal-guid"]').forEach((el) => el.replaceWith(...el.childNodes));

  // Both editors express bold and italics as styles rather than tags.
  doc.querySelectorAll<HTMLElement>("span[style]").forEach((el) => {
    const inHeading = el.closest("h1, h2, h3, h4, h5, h6");
    const bold = !inHeading && (Number(el.style.fontWeight) >= 600 || el.style.fontWeight === "bold");
    const italic = el.style.fontStyle === "italic";
    if (!el.textContent?.trim()) return;
    for (const [on, tag] of [[bold, "strong"], [italic, "em"]] as const) {
      if (!on || el.closest(tag)) continue;
      const wrap = doc.createElement(tag);
      wrap.append(...el.childNodes);
      el.append(wrap);
    }
  });

  // Word footnotes: a link to #_ftn1 in the text, and one back to #_ftnref1 in the note.
  const notes: string[] = [];
  const service = new TurndownService({ headingStyle: "atx", bulletListMarker: "-", emDelimiter: "*" });
  service.addRule("footnote", {
    filter: (node) => node.nodeName === "A" && /#_(ftn|edn)\d+$/.test(node.getAttribute("href") ?? ""),
    replacement: (_, node) => `[^${(node as HTMLElement).getAttribute("href")!.match(/\d+$/)![0]}]`,
  });
  doc.querySelectorAll('a[href*="#_ftnref"], a[href*="#_ednref"]').forEach((back) => {
    const number = back.getAttribute("href")!.match(/\d+$/)![0];
    const holder = back.closest('div[id^="ftn"], div[id^="edn"]') ?? back.closest("p");
    back.remove();
    if (!holder) return;
    notes.push(`[^${number}]: ${service.turndown(holder.innerHTML).trim().replace(/\n+/g, " ")}`);
    holder.remove();
  });
  if (notes.length) doc.querySelectorAll("hr").forEach((el) => el.remove());

  const body = service.turndown(doc.body.innerHTML).replace(/\u00a0/g, " ").trim();
  return notes.length ? `${body}\n\n${notes.join("\n\n")}` : body;
}
