import "server-only";
import { notFound } from "next/navigation";
import type { Question } from "@/supabase/functions/applications/rules";
import { requireAdmin } from "./admin";
import { fetchAll } from "./all";
import type { AdminCycle, Application, Criterion, Mark, Review, Reviewer } from "./cycles";

/** A cycle with everything this admin is allowed to see. The database decides what that is. */
export async function loadCycle(id: string) {
  const admin = await requireAdmin();
  const { db } = admin;
  const { data: first } = await db.from("application_cycles").select("*").eq("id", id).maybeSingle<AdminCycle>();
  let cycle = first;
  if (!cycle) notFound();

  const [questions, criteria, applications, reviewers, marks] = await Promise.all([
    fetchAll<Question>((a, b) => db.from("cycle_questions").select("*").eq("cycle_id", id).order("sort").order("id").range(a, b)),
    fetchAll<Criterion>((a, b) => db.from("cycle_criteria").select("*").eq("cycle_id", id).order("sort").order("id").range(a, b)),
    fetchAll<Application>((a, b) => db.from("applications").select("*").eq("cycle_id", id).order("submitted_at").order("id").range(a, b)),
    fetchAll<Reviewer>((a, b) => db.from("cycle_reviewers").select("*").eq("cycle_id", id).order("name").order("user_id").range(a, b)),
    fetchAll<Mark>((a, b) => db.from("review_marks").select("application_id, reviewer_id").eq("cycle_id", id)
      .order("application_id").order("reviewer_id").range(a, b)),
  ]);

  // Reviews can all be in before applications close. This asks the database to check again.
  const active = reviewers.filter((r) => !r.dropped);
  const done = new Set(marks.map((m) => `${m.application_id} ${m.reviewer_id}`));
  if (!cycle.results_unlocked_at && !cycle.purged_at && Date.parse(cycle.closes_at) < Date.now() && applications.length
    && active.length && applications.every((a) => active.every((r) => done.has(`${a.id} ${r.user_id}`)))) {
    await db.from("application_cycles").update({ checked_at: new Date().toISOString() }).eq("id", id).select("id");
    // Next.js reuses identical reads within a page, so this one has to be worded differently.
    const { data: again } = await db.from("application_cycles").select("*").eq("id", id)
      .not("checked_at", "is", null).maybeSingle<AdminCycle>();
    cycle = again ?? cycle;
  }

  // Your own reviews only, until results unlock.
  const reviews = await fetchAll<Review>((a, b) => db.from("reviews")
    .select("application_id, reviewer_id, sitting_out, scores, comment").eq("cycle_id", id)
    .order("application_id").order("reviewer_id").range(a, b));

  return { ...admin, cycle, questions, criteria, applications, reviewers, marks, reviews };
}
