import type { Metadata } from "next";
import Link from "next/link";
import { setPassword } from "@/app/login/actions";
import { Form, Text } from "@/components/admin/Form";
import { currentAdmin } from "@/lib/admin";
import "../admin/admin.css";

export const metadata: Metadata = { title: "Choose a password", robots: { index: false } };

export default async function Password() {
  const { email, mustChange } = await currentAdmin();
  return (
    <main className="login">
      <p><Link href={mustChange ? "/" : "/admin"}>{mustChange ? "Undergraduate Law Journal" : "Back to admin"}</Link></p>
      <h1>{mustChange ? "Choose your password" : "Change password"}</h1>
      <p>{mustChange ? "The one you were given is temporary. Pick one only you know." : `For ${email}.`}</p>
      <Form action={setPassword}>
        <input type="email" name="email" autoComplete="username" defaultValue={email} hidden readOnly />
        <Text label="New password" name="password" type="password" autoComplete="new-password" minLength={12} hint="At least 12 characters." required />
        <Text label="Repeat it" name="repeat" type="password" autoComplete="new-password" required />
        <button className="button">Save password</button>
      </Form>
    </main>
  );
}
