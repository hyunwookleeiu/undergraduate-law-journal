import type { Metadata } from "next";
import Link from "next/link";
import { Form, Text } from "@/components/admin/Form";
import { signIn } from "./actions";
import "../admin/admin.css";

export const metadata: Metadata = { title: "Staff login", robots: { index: false } };

export default async function Login({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <main className="login">
      <p><Link href="/">Undergraduate Law Journal</Link></p>
      <h1>Staff login</h1>
      {error === "not-admin" && <p className="form-error" role="alert">That account is no longer an admin.</p>}
      <Form action={signIn} busyText="Signing in…">
        <Text label="Email" name="email" type="email" autoComplete="username" required />
        <Text label="Password" name="password" type="password" autoComplete="current-password" required />
        <button className="button">Sign in</button>
      </Form>
      <p className="small">Forgot your password? Any other admin can give you a new one.</p>
    </main>
  );
}
