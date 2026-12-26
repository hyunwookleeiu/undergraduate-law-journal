import type { Metadata } from "next";
import Link from "next/link";
import { Form, Text } from "@/components/admin/Form";
import { requireAdmin } from "@/lib/admin";
import type { Admin } from "@/lib/types";
import { addAdmin, removeAdmin, resetAdmin } from "../actions";

export const metadata: Metadata = { title: "Admins" };

export default async function People() {
  const { db, id: me } = await requireAdmin();
  const { data } = await db.from("admins").select("*").order("added_at", { ascending: true }).returns<Admin[]>();
  return (
    <>
      <h1>Admins</h1>
      <p className="lead">Everyone here can publish, edit and delete anything, and add other admins. Give each person their own account, and remove it when they leave the board.</p>
      <section className="admin-group">
        <h2>Add an admin</h2>
        <Form action={addAdmin} reset busyText="Creating the account…">
          <div className="field-row">
            <Text label="Name" name="name" required />
            <Text label="Email" name="email" type="email" required />
          </div>
          <button className="button">Create account</button>
        </Form>
      </section>
      <ul className="admin-list people-list">
        {data?.map((a) => (
          <li key={a.user_id}>
            <span>{a.name || a.email}{a.must_change_password && <span className="small block">Hasn’t signed in yet</span>}</span>
            <span className="small">{a.name && a.email}</span>
            {a.user_id === me ? <span className="state">You. <Link href="/password">Change password</Link></span> : (
              <div className="person-actions">
                <Form action={resetAdmin} confirm={`Give ${a.name || a.email} a new temporary password? Their current one stops working.`}>
                  <input type="hidden" name="user_id" value={a.user_id} />
                  <button className="link-button" aria-label={`Reset password for ${a.name || a.email}`}>Reset password</button>
                </Form>
                <Form action={removeAdmin} confirm={`Remove ${a.name || a.email}? They lose access right away.`}>
                  <input type="hidden" name="user_id" value={a.user_id} />
                  <button className="link-button" aria-label={`Remove ${a.name || a.email}`}>Remove</button>
                </Form>
              </div>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
