import type { Metadata } from "next";
import Link from "next/link";
import ApplyForm from "@/components/apply/ApplyForm";
import { deletesAt } from "@/lib/cycles";
import { getCurrentCycle, getQuestions } from "@/lib/data";
import { dayOnly, longTime } from "@/lib/time";

// Read fresh every time, so the form opens and closes to the minute.
export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Apply",
  description: "Apply to write or edit for the Undergraduate Law Journal at Indiana University.",
};

export default async function Apply() {
  const current = await getCurrentCycle();
  if (!current?.open) {
    return (
      <div className="wrap page">
        <h1>Applications are closed</h1>
        <p className="lead">
          {current ? `Applications for ${current.cycle.title} open ${longTime(current.cycle.opens_at)}.` : "The next cycle hasn’t been scheduled yet."}
        </p>
        <p><Link className="button" href="/join">How to join</Link></p>
      </div>
    );
  }
  const { cycle } = current;
  const questions = await getQuestions(cycle.id);
  return (
    <div className="wrap page apply">
      <ApplyForm cycle={cycle} questions={questions} closes={longTime(cycle.closes_at)} deleted={dayOnly(deletesAt(cycle))} />
    </div>
  );
}
