import type { Metadata } from "next";
import { Form, Text } from "@/components/admin/Form";
import { requireAdmin } from "@/lib/admin";
import type { Admin } from "@/lib/types";
import { addAdmin, removeAdmin } from "../actions";

export const metadata: Metadata = { title: "Admins" };

export default async function People() {
  const { db, email: me } = await requireAdmin();
  const { data } = await db.from("admins").select("*").order("added_at", { ascending: true }).returns<Admin[]>();
  return (
    <>
      <h1>Admins</h1>
      <p className="lead">Everyone here can publish, edit and delete anything, and add other admins. Remove people when they leave the board.</p>
      <section className="admin-group">
        <h2>Add an admin</h2>
        <Form action={addAdmin} reset>
          <div className="field-row">
            <Text label="Name" name="name" />
            <Text label="Google account email" name="email" type="email" required />
          </div>
          <button className="button">Add admin</button>
        </Form>
      </section>
      <ul className="admin-list">
        {data?.map((a) => (
          <li key={a.email}>
            <span>{a.name || a.email}</span>
            <span className="small">{a.name && a.email}</span>
            {a.email === me ? <span className="state">You</span> : (
              <Form action={removeAdmin} confirm={`Remove ${a.name || a.email}? They lose access right away.`}>
                <input type="hidden" name="email" value={a.email} />
                <button className="link-button" aria-label={`Remove ${a.name || a.email}`}>Remove</button>
              </Form>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
