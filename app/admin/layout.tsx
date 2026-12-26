import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import AdminNav from "@/components/admin/AdminNav";
import { requireAdmin } from "@/lib/admin";
import { signOut } from "./actions";
import "./admin.css";

export const metadata: Metadata = { title: { default: "Admin", template: "%s | Admin" }, robots: { index: false } };

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const { email } = await requireAdmin();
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
      <main className="wrap admin">{children}</main>
    </>
  );
}
