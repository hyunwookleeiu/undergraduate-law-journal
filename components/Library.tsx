"use client";

import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";

export type Entry = {
  id: string;
  title: string;
  /** Null when the full text isn't online yet. */
  href: string | null;
  authors: string[];
  topics: string[];
  detail: string;
  summary: string;
  group?: string;
};

type Props = {
  entries: Entry[];
  noun: [one: string, many: string];
  groupLabel?: string;
  /** Shown when nothing is being filtered. */
  children?: ReactNode;
};

const unique = (list: string[]) => [...new Set(list)].sort((a, b) => a.localeCompare(b));
const plain = (s: string) => s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[’‘]/g, "'").toLowerCase();

function Choice(props: { label: string; all: string; value: string; options: string[]; onChange: (v: string) => void }) {
  if (props.options.length < 2) return null;
  return (
    <label className="choice">
      <span className="visually-hidden">{props.label}</span>
      <select value={props.value} onChange={(e) => props.onChange(e.target.value)}>
        <option value="">{props.all}</option>
        {props.options.map((o) => <option key={o}>{o}</option>)}
      </select>
    </label>
  );
}

export function EntryRow({ entry, showGroup }: { entry: Entry; showGroup?: boolean }) {
  return (
    <li className="entry">
      <h3>{entry.href ? <Link href={entry.href}>{entry.title}</Link> : entry.title}</h3>
      <p className="entry-by">{entry.detail}</p>
      {entry.summary && <p className="entry-summary">{entry.summary}</p>}
      {showGroup && entry.group && <p className="small">{entry.group}</p>}
      {!entry.href && <p className="small">Full text coming soon</p>}
    </li>
  );
}

export default function Library({ entries, noun, groupLabel, children }: Props) {
  const [query, setQuery] = useState("");
  const [author, setAuthor] = useState("");
  const [topic, setTopic] = useState("");
  const [group, setGroup] = useState("");

  const found = useMemo(() => {
    const words = plain(query).split(/\s+/).filter(Boolean);
    return entries.filter((e) => {
      const text = plain([e.title, e.detail, e.summary, ...e.authors, ...e.topics].join(" "));
      return words.every((w) => text.includes(w))
        && (!author || e.authors.includes(author))
        && (!topic || e.topics.includes(topic))
        && (!group || e.group === group);
    });
  }, [entries, query, author, topic, group]);

  const filtering = Boolean(query.trim() || author || topic || group);

  return (
    <>
      <div className="filters" role="search">
        <label className="search">
          <span className="visually-hidden">Search {noun[1]}</span>
          <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.5" cy="8.5" r="5.75" /><path d="m13 13 4.5 4.5" /></svg>
          <input
            type="search" placeholder={`Search ${noun[1]}`} value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <Choice label="Topic" all="All topics" value={topic} onChange={setTopic} options={unique(entries.flatMap((e) => e.topics))} />
        <Choice label="Author" all="All authors" value={author} onChange={setAuthor} options={unique(entries.flatMap((e) => e.authors))} />
        {groupLabel && (
          <Choice
            label={groupLabel} all={`All ${groupLabel}s`} value={group} onChange={setGroup}
            options={[...new Set(entries.map((e) => e.group ?? ""))].filter(Boolean)}
          />
        )}
      </div>
      <p className={filtering ? "found" : "visually-hidden"} role="status">
        {filtering && `${found.length} ${found.length === 1 ? noun[0] : noun[1]}`}
        {filtering && (
          <button
            type="button" className="link-button"
            onClick={() => { setQuery(""); setAuthor(""); setTopic(""); setGroup(""); }}
          >
            Clear
          </button>
        )}
      </p>
      {filtering || !children ? (
        found.length ? (
          <ul className="entries">{found.map((e) => <EntryRow key={e.id} entry={e} showGroup />)}</ul>
        ) : (
          <p className="empty">{filtering ? "Nothing matches. Try fewer words or clear the filters." : "Nothing published yet."}</p>
        )
      ) : children}
    </>
  );
}
