import Link from "next/link";
import type { ReactNode } from "react";
import Nav from "@/components/Nav";

// Pages are kept as ready-made copies and refreshed hourly. Publishing from
// the admin area refreshes them straight away.
export const revalidate = 3600;

export default function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <Nav />
      <main id="main">{children}</main>
      <footer className="footer">
        <div className="wrap footer-row">
          <div className="footer-about">
            <p className="footer-name">Undergraduate Law Journal at Indiana University</p>
            <p>An independent student organization at Indiana University Bloomington. Not an official publication of Indiana University.</p>
          </div>
          <nav className="footer-links" aria-label="Footer">
            <Link href="/issues">Issues</Link>
            <Link href="/docket">The Docket</Link>
            <Link href="/masthead">Masthead</Link>
            <Link href="/join">Join</Link>
            <Link href="/contact">Contact</Link>
            <Link href="/login" prefetch={false}>Staff login</Link>
          </nav>
        </div>
      </footer>
    </>
  );
}
