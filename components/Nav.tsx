"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

const LINKS = [
  ["/issues", "Issues"],
  ["/docket", "The Docket"],
  ["/masthead", "Masthead"],
  ["/join", "Join"],
  ["/contact", "Contact"],
] as const;

export default function Nav() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const isHere = (href: string) =>
    path.startsWith(href) || (href === "/issues" && path.startsWith("/articles")) || (href === "/join" && path.startsWith("/apply"));

  return (
    <header className="nav">
      <div className="wrap nav-row">
        <Link className="nav-name" href="/" onClick={() => setOpen(false)}>Undergraduate Law Journal</Link>
        <button
          type="button" className="nav-toggle" aria-expanded={open} aria-controls="nav-links"
          onClick={() => setOpen(!open)}
        >
          {open ? "Close" : "Menu"}
        </button>
        <nav id="nav-links" className={open ? "nav-links is-open" : "nav-links"} aria-label="Main">
          {LINKS.map(([href, label]) => (
            <Link key={href} href={href} aria-current={isHere(href) ? "page" : undefined} onClick={() => setOpen(false)}>
              {label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
