import Link from "next/link";
import type { Announcement } from "@/lib/types";

export default function Announcements({ list }: { list: Announcement[] }) {
  if (!list.length) return null;
  return (
    <section className="announcements" aria-label="Announcements">
      <ul>
        {list.map((a) => (
          <li key={a.id}>
            <p>{a.message}</p>
            {a.link_url && (a.link_url.startsWith("/")
              ? <Link href={a.link_url}>{a.link_label}</Link>
              : <a href={a.link_url}>{a.link_label}</a>)}
          </li>
        ))}
      </ul>
    </section>
  );
}
