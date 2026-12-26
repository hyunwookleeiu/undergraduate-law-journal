import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import AdminNav from "@/components/admin/AdminNav";
import { requireAdmin } from "@/lib/admin";
import { deletesAt, type AdminCycle } from "@/lib/cycles";
import { dayOnly } from "@/lib/time";
import { signOut } from "./actions";
import "./admin.css";

export const metadata: Metadata = { title: { default: "Admin", template: "%s | Admin" }, robots: { index: false } };

const WARN_DAYS = 14;

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const { db, email } = await requireAdmin();
  const { data: cycles } = await db.from("application_cycles").select("*").order("review_due_at", { ascending: true }).returns<AdminCycle[]>();
  const soon = new Date().getTime() + WARN_DAYS * 86400_000;
  const ending = cycles?.filter((c) => !c.purged_at && Date.parse(deletesAt(c)) < soon) ?? [];
  return (
    <>
      <header className="admin-bar">
        <div className="wrap admin-top">
          <Link className="nav-name" href="/admin">Journal admin</Link>
          <div className="admin-me">
            <span className="small">{email}</span>
            <a href="/" target="_blank" rel="noreferrer">View site</a>
            <Link href="/password">Change password</Link>
            <form action={signOut}><button className="link-button">Sign out</button></form>
          </div>
        </div>
        <AdminNav />
      </header>
      {ending.map((c) => (
        <p className="warning" key={c.id} role="status">
          <span className="wrap">
            {c.title} applications are deleted on {dayOnly(deletesAt(c))}. <Link href={`/admin/applications/${c.id}`}>Save what you need</Link>
          </span>
        </p>
      ))}
      <main className="wrap admin">{children}</main>
    </>
  );
}
