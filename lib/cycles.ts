import type { Question } from "@/supabase/functions/applications/rules";

export const KEEP_DAYS = 90;

export type Cycle = {
  id: string;
  title: string;
  intro: string;
  opens_at: string;
  closes_at: string;
  review_due_at: string;
  ready: boolean;
  returning_enabled: boolean;
};
export type AdminCycle = Cycle & { results_unlocked_at: string | null; purged_at: string | null };

export type Criterion = { id: string; sort: number; name: string; levels: string[] };
export type Decision = "accepted" | "waitlisted" | "declined";
export type Application = {
  id: string;
  cycle_id: string;
  name: string;
  email: string;
  is_returning: boolean;
  answers: Record<string, unknown>;
  decision: Decision | null;
  submitted_at: string;
};
export type Reviewer = {
  cycle_id: string;
  user_id: string;
  name: string;
  dropped: boolean;
  dropped_at: string | null;
  dropped_by: string | null;
};
export type Review = {
  application_id: string;
  reviewer_id: string;
  sitting_out: boolean;
  scores: Record<string, number>;
  comment: string;
};
export type Mark = { application_id: string; reviewer_id: string };

export const deletesAt = (c: Pick<Cycle, "review_due_at">) =>
  new Date(Date.parse(c.review_due_at) + KEEP_DAYS * 86400_000).toISOString();

export type Stage = "draft" | "scheduled" | "open" | "review" | "results" | "deleted";
export function stageOf(c: AdminCycle, now = Date.now()): Stage {
  if (c.purged_at) return "deleted";
  if (c.results_unlocked_at) return "results";
  if (!c.ready) return "draft";
  if (now < Date.parse(c.opens_at)) return "scheduled";
  return now <= Date.parse(c.closes_at) ? "open" : "review";
}
export const STAGE_NAMES: Record<Stage, string> = {
  draft: "Draft",
  scheduled: "Scheduled",
  open: "Open",
  review: "In review",
  results: "Results ready",
  deleted: "Applications deleted",
};

export const KIND_NAMES: Record<Question["kind"], string> = {
  short: "Short answer",
  long: "Long answer",
  single: "Choose one",
  multiple: "Choose any",
  ranked: "First and second choice",
  file: "PDF upload",
  agree: "Agreement checkbox",
};

export type FormDraft = {
  questions: Omit<Question, "id" | "sort">[];
  criteria: Omit<Criterion, "id" | "sort">[];
};

const q = (kind: Question["kind"], label: string, more: Partial<Question> = {}): FormDraft["questions"][number] => ({
  kind, label, help: "", required: true, options: [], word_limit: null, returning_mode: "ask", ...more,
});

/** The journal's Fall 2026 application and rubric, as a starting point. */
export const STARTER: FormDraft = {
  questions: [
    q("single", "Year", { options: ["Freshman", "Sophomore", "Junior", "Senior"] }),
    q("short", "Major(s)"),
    q("short", "Minor(s)", { required: false }),
    q("ranked", "Which position would you like?", { options: ["Staff writer", "Associate editor"] }),
    q("file", "Résumé", { returning_mode: "optional" }),
    q("file", "Writing sample", { help: "Law-related is preferred but not required.", returning_mode: "optional" }),
    q("long", "Why are you interested in joining the Undergraduate Law Journal?", { word_limit: 250, returning_mode: "optional" }),
    q("long", "What skills or experiences would you bring to the journal?", { word_limit: 250, returning_mode: "optional" }),
    q("long", "What do you hope to gain from this experience?", { word_limit: 250, returning_mode: "optional" }),
  ],
  criteria: [
    { name: "Writing sample quality", levels: [
      "", "Poor grammar, unclear structure, or not relevant to legal or policy topics",
      "Competent writing with basic structure and clarity",
      "Well-written, clear structure, some legal or analytical insight",
      "Exceptionally well-written, clear, logical and engaging, with strong legal reasoning"] },
    { name: "Analytical thinking", levels: [
      "", "Minimal analysis; lacks clarity, depth or logic", "Basic reasoning or general understanding",
      "Good analysis and depth of thought", "Exceptional critical thinking and originality"] },
    { name: "Interest in legal scholarship", levels: [
      "", "Vague or unclear interest in legal writing", "Some interest in legal topics",
      "Clearly interested in legal issues and writing", "Strong, genuine passion for legal writing and the journal’s mission"] },
    { name: "Commitment and professionalism", levels: [
      "", "Lacks professionalism or commitment is unclear", "Some concern about follow-through or consistency",
      "Seems dependable and likely to stay engaged", "Strong commitment, reliability and time management"] },
  ],
};

export type Outcome = {
  /** Average per criterion, then their sum. Null when everyone sat out. */
  byCriterion: Record<string, number | null>;
  total: number | null;
  counted: number;
};

/** Leaves out people who sat out and reviewers who were dropped. */
export function outcomeFor(applicationId: string, reviews: Review[], reviewers: Reviewer[], criteria: Criterion[]): Outcome {
  const active = new Set(reviewers.filter((r) => !r.dropped).map((r) => r.user_id));
  const used = reviews.filter((r) => r.application_id === applicationId && !r.sitting_out && active.has(r.reviewer_id));
  const byCriterion: Outcome["byCriterion"] = {};
  for (const c of criteria) {
    byCriterion[c.id] = used.length ? used.reduce((sum, r) => sum + (r.scores[c.id] ?? 0), 0) / used.length : null;
  }
  const total = used.length ? Object.values(byCriterion).reduce<number>((sum, v) => sum + (v ?? 0), 0) : null;
  return { byCriterion, total, counted: used.length };
}
