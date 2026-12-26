"use server";

import { done, explain, fail, text, type Result } from "@/lib/action";
import { requireAdmin } from "@/lib/admin";
import { fromInput } from "@/lib/time";

export async function saveAnnouncement(form: FormData): Promise<Result> {
  const { db } = await requireAdmin();
  const id = text(form, "id");
  const row = {
    message: text(form, "message"),
    link_label: text(form, "link_label"),
    link_url: text(form, "link_url"),
    starts_at: fromInput(text(form, "starts_at")) ?? new Date().toISOString(),
    ends_at: fromInput(text(form, "ends_at")),
  };
  if (!row.message) return fail("Write the announcement.");
  if (Boolean(row.link_label) !== Boolean(row.link_url)) return fail("A link needs both an address and text.");
  if (row.link_url && !/^(https:\/\/|\/(?!\/))\S*$/.test(row.link_url)) {
    return fail("Start the link with https://, or with / for a page on this site.");
  }
  if (row.ends_at && row.ends_at <= row.starts_at) return fail("The end has to be after the start.");
  const { data, error } = id
    ? await db.from("announcements").update(row).eq("id", id).select("id")
    : await db.from("announcements").insert(row).select("id");
  if (error || !data?.length) return explain(error);
  return done(id ? "Announcement saved" : "Announcement added");
}

export async function deleteAnnouncement(form: FormData): Promise<Result> {
  const { db } = await requireAdmin();
  const { data, error } = await db.from("announcements").delete().eq("id", text(form, "id")).select("id");
  if (error || !data?.length) return explain(error);
  return done("Announcement deleted");
}
