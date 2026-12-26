import type { Metadata } from "next";
import Link from "next/link";
import ApplyForm from "@/components/apply/ApplyForm";
import { loadCycle } from "@/lib/applications";
import { deletesAt } from "@/lib/cycles";
import { dayOnly, longTime } from "@/lib/time";

export const metadata: Metadata = { title: "Preview application" };

export default async function Preview({ params }: { params: Promise<{ cycle: string }> }) {
  const { cycle: id } = await params;
  const { cycle, questions } = await loadCycle(id);
  return (
    <>
      <p className="preview-note">This is a preview of the saved form. Nothing you enter is sent. <Link href={`/admin/applications/${id}/edit`}>Edit the form</Link></p>
      <div className="apply"><ApplyForm preview cycle={cycle} questions={questions} closes={longTime(cycle.closes_at)} deleted={dayOnly(deletesAt(cycle))} /></div>
    </>
  );
}
