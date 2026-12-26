"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  ["/admin", "Articles"],
  ["/admin/docket", "The Docket"],
  ["/admin/issues", "Issues"],
  ["/admin/masthead", "Masthead"],
  ["/admin/announcements", "Announcements"],
  ["/admin/applications", "Applications"],
  ["/admin/finances", "Finances"],
  ["/admin/recruitment", "Join page"],
  ["/admin/people", "Admins"],
] as const;

export default function AdminNav() {
  const path = usePathname();
  const here = (href: string) =>
    href === "/admin" ? path === href || path.startsWith("/admin/articles") : path.startsWith(href);
  return (
    <nav className="wrap admin-tabs" aria-label="Admin">
      {TABS.map(([href, label]) => (
        <Link key={href} href={href} aria-current={here(href) ? "page" : undefined}>{label}</Link>
      ))}
    </nav>
  );
}
