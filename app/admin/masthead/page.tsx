import type { Metadata } from "next";
import { Form, Text } from "@/components/admin/Form";
import { requireAdmin } from "@/lib/admin";
import type { Member, Section } from "@/lib/types";
import { deleteMember, deleteSection, moveMember, saveMember, saveSection } from "../actions";

export const metadata: Metadata = { title: "Masthead" };

export default async function MastheadAdmin() {
  const { db } = await requireAdmin();
  const [{ data: sections }, { data: members }] = await Promise.all([
    db.from("masthead_sections").select("*").order("sort", { ascending: true }).returns<Section[]>(),
    db.from("masthead_members").select("*").order("sort", { ascending: true }).returns<Member[]>(),
  ]);
  return (
    <>
      <h1>Masthead</h1>
      <p className="lead">Changes appear on the site as soon as you save.</p>
      {sections?.map((s) => {
        const list = members?.filter((m) => m.section_id === s.id) ?? [];
        return (
          <section className="admin-group" key={s.id}>
            <h2>{s.title}</h2>
            {list.map((m, i) => (
              <div className="member" key={m.id}>
                <Form action={saveMember} className="member-form">
                  <input type="hidden" name="id" value={m.id} />
                  <input type="text" name="name" aria-label="Name" defaultValue={m.name} required />
                  <input type="text" name="role" aria-label={`Role for ${m.name}`} placeholder="Role" defaultValue={m.role} />
                  <input type="text" name="note" aria-label={`Major and year for ${m.name}`} placeholder="Major and year" defaultValue={m.note} />
                  <button className="button button-quiet">Save</button>
                </Form>
                <Form action={moveMember} className="member-move">
                  <input type="hidden" name="id" value={m.id} />
                  <input type="hidden" name="section_id" value={s.id} />
                  <button className="link-button" name="direction" value="up" disabled={i === 0} aria-label={`Move ${m.name} up`}>Up</button>
                  <button className="link-button" name="direction" value="down" disabled={i === list.length - 1} aria-label={`Move ${m.name} down`}>Down</button>
                </Form>
                <Form action={deleteMember} className="member-move" confirm={`Remove ${m.name} from the masthead?`}>
                  <input type="hidden" name="id" value={m.id} />
                  <button className="link-button" aria-label={`Remove ${m.name}`}>Remove</button>
                </Form>
              </div>
            ))}
            <Form action={saveMember} className="member-form member-new" reset>
              <input type="hidden" name="section_id" value={s.id} />
              <input type="text" name="name" aria-label={`New name in ${s.title}`} placeholder="Name" required />
              <input type="text" name="role" aria-label="Role" placeholder="Role" />
              <input type="text" name="note" aria-label="Major and year" placeholder="Major and year" />
              <button className="button">Add</button>
            </Form>
            <details className="more">
              <summary>Section settings</summary>
              <Form action={saveSection}>
                <input type="hidden" name="id" value={s.id} />
                <div className="field-row">
                  <Text label="Section name" name="title" defaultValue={s.title} required />
                  <Text label="Text when empty" name="empty_note" defaultValue={s.empty_note} hint="Leave blank to hide the section until it has people." />
                </div>
                <button className="button button-quiet">Save section</button>
              </Form>
              <Form action={deleteSection} confirm={`Delete the ${s.title} section and everyone in it?`}>
                <input type="hidden" name="id" value={s.id} /><button className="link-button">Delete section</button>
              </Form>
            </details>
          </section>
        );
      })}
      <section className="admin-group">
        <h2>Add a section</h2>
        <Form action={saveSection} reset><Text label="Section name" name="title" required /><button className="button">Add section</button></Form>
      </section>
    </>
  );
}
