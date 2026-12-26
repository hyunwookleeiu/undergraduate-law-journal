import type { Metadata } from "next";
import { Field, Form, Text } from "@/components/admin/Form";
import { requireAdmin } from "@/lib/admin";
import { longTime, toInput } from "@/lib/time";
import type { Announcement } from "@/lib/types";
import { deleteAnnouncement, saveAnnouncement } from "./actions";

export const metadata: Metadata = { title: "Announcements" };

function Fields({ a }: { a?: Announcement }) {
  return (
    <>
      <input type="hidden" name="id" value={a?.id ?? ""} />
      <Field label="Announcement" hint="Up to 240 characters.">
        <textarea name="message" rows={2} maxLength={240} defaultValue={a?.message} required placeholder="Tonight’s meeting moved to Woodburn Hall 120." />
      </Field>
      <div className="field-row">
        <Text label="Link (optional)" name="link_url" defaultValue={a?.link_url} placeholder="/apply" hint="A page on this site, or an address starting with https://" />
        <Text label="Link text" name="link_label" maxLength={60} defaultValue={a?.link_label} placeholder="Apply now" />
      </div>
      <div className="field-row">
        <Text label="Show from" name="starts_at" type="datetime-local" defaultValue={toInput(a?.starts_at)} hint="Leave empty to show it now." />
        <Text label="Hide after" name="ends_at" type="datetime-local" defaultValue={toInput(a?.ends_at)} hint="Leave empty to keep it until you delete it." />
      </div>
    </>
  );
}

function stateOf(a: Announcement, now: number) {
  if (Date.parse(a.starts_at) > now) return `Starts ${longTime(a.starts_at)}`;
  if (a.ends_at && Date.parse(a.ends_at) <= now) return "Ended";
  return a.ends_at ? `Showing until ${longTime(a.ends_at)}` : "Showing";
}

export default async function Announcements() {
  const { db } = await requireAdmin();
  const { data } = await db.from("announcements").select("*").order("starts_at", { ascending: false }).returns<Announcement[]>();
  const now = new Date().getTime();
  return (
    <>
      <h1>Announcements</h1>
      <p className="lead">These appear above the headline on the home page. Times are Bloomington time, and scheduled ones can take up to five minutes to appear or disappear.</p>
      <section className="admin-group">
        <h2>Add an announcement</h2>
        <Form action={saveAnnouncement} className="medium" reset><Fields /><button className="button">Add announcement</button></Form>
      </section>
      {data?.map((a) => (
        <section className="admin-group" key={a.id}>
          <h2>{stateOf(a, now)}</h2>
          <Form action={saveAnnouncement} className="medium"><Fields a={a} /><button className="button button-quiet">Save changes</button></Form>
          <Form action={deleteAnnouncement} confirm="Delete this announcement?">
            <input type="hidden" name="id" value={a.id} /><button className="link-button">Delete announcement</button>
          </Form>
        </section>
      ))}
    </>
  );
}
