import { requireAdmin } from "@/lib/admin";

/** Sends an admin to a private file through a link that works for one minute. */
export async function GET(_: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const { db } = await requireAdmin();
  const { data } = await db.storage.from("applications").createSignedUrl((await params).path.join("/"), 60);
  if (!data) return new Response("That file isn’t available. It may have been deleted.", { status: 404 });
  return new Response(null, { status: 302, headers: { Location: data.signedUrl, "Cache-Control": "private, no-store" } });
}
