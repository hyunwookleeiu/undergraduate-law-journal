import type { Metadata } from "next";
import Link from "next/link";
import { EMAIL, INSTAGRAM } from "@/lib/contact";

export const metadata: Metadata = {
  title: "Contact",
  description: "How to reach the Undergraduate Law Journal at Indiana University.",
};

export default function Contact() {
  return (
    <div className="wrap page">
      <h1>Contact</h1>
      <p className="contact-email"><a href={`mailto:${EMAIL}`}>{EMAIL}</a></p>
      <p className="lead">The board reads email daily during the semester and less often over breaks.</p>
      <dl className="facts facts-top">
        <div><dt>Applications</dt><dd>Start with the <Link href="/join">Join page</Link>.</dd></div>
        <div><dt>Office hours</dt><dd>By appointment. Email us to arrange a time.</dd></div>
        <div><dt>Instagram</dt><dd><a href={`https://www.instagram.com/${INSTAGRAM}/`}>@{INSTAGRAM}</a></dd></div>
      </dl>
    </div>
  );
}
