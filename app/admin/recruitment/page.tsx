import type { Metadata } from "next";
import SettingsForm from "@/components/admin/SettingsForm";
import { requireAdmin } from "@/lib/admin";
import type { Settings } from "@/lib/types";

export const metadata: Metadata = { title: "Join page" };

export default async function Recruitment() {
  const { db } = await requireAdmin();
  const { data } = await db.from("site_settings").select("*").single<Settings>();
  return <><h1>Join page and details</h1>{data ? <SettingsForm settings={data} /> : <p>These settings couldn’t be loaded. Reload the page.</p>}</>;
}
