import type { Metadata } from "next";
import Link from "next/link";
import GoogleButton from "@/components/admin/GoogleButton";
import "../admin/admin.css";

export const metadata: Metadata = { title: "Staff login", robots: { index: false } };

const ERRORS: Record<string, string> = {
  "not-admin": "That Google account isn’t on the admin list. Use a different account, or ask a current admin to add you.",
  failed: "Google sign-in didn’t finish. Try again.",
};

export default async function Login({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <main className="login">
      <p><Link href="/">Undergraduate Law Journal</Link></p>
      <h1>Staff login</h1>
      <p>For journal admins. Sign in with the Google account the board has on file.</p>
      {error && <p className="form-error" role="alert">{ERRORS[error] ?? ERRORS.failed}</p>}
      <GoogleButton />
    </main>
  );
}
