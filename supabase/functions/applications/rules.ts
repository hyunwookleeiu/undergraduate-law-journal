// What counts as a valid answer. Used by the form in the browser and again by the
// server, so the two can never disagree. Keep this file free of imports.

export type Kind = "short" | "long" | "single" | "multiple" | "ranked" | "file" | "agree";

export type Question = {
  id: string;
  sort: number;
  kind: Kind;
  label: string;
  help: string;
  required: boolean;
  options: string[];
  word_limit: number | null;
  returning_mode: "ask" | "optional" | "hide";
};

export type StoredFile = { path: string; name: string; size: number };
export type Answer = string | string[] | boolean | StoredFile;

export const MAX_FILE_MB = 5;
export const MAX_SHORT = 300;
export const MAX_LONG = 30000;

export const countWords = (text: string) => text.trim().split(/\s+/).filter(Boolean).length;

/** How a question behaves for this applicant. */
export function modeFor(q: Question, isReturning: boolean): "required" | "optional" | "hidden" {
  if (isReturning && q.returning_mode === "hide") return "hidden";
  if (isReturning && q.returning_mode === "optional") return "optional";
  return q.required ? "required" : "optional";
}

type FileLike = { name: string; size: number; type: string };
const isFile = (v: unknown): v is FileLike =>
  typeof v === "object" && v !== null && "size" in v && "type" in v;

/** Returns what's wrong with an answer, or null if it's fine. */
export function problemWith(q: Question, value: unknown, isReturning: boolean): string | null {
  const mode = modeFor(q, isReturning);
  if (mode === "hidden") return null;

  const empty = value === undefined || value === null || value === false || value === ""
    || (typeof value === "string" && !value.trim())
    || (Array.isArray(value) && !value.filter(Boolean).length);
  if (empty) {
    if (mode === "optional") return null;
    if (q.kind === "file") return "Attach a PDF.";
    if (q.kind === "agree") return "Tick the box to continue.";
    if (q.kind === "single" || q.kind === "multiple") return "Choose an answer.";
    if (q.kind === "ranked") return "Pick your first choice.";
    return "Answer this question.";
  }

  switch (q.kind) {
    case "short":
      if (typeof value !== "string") return "Answer this question.";
      return value.length > MAX_SHORT ? `Keep this under ${MAX_SHORT} characters.` : null;
    case "long": {
      if (typeof value !== "string") return "Answer this question.";
      const over = q.word_limit ? countWords(value) - q.word_limit : 0;
      if (over > 0) return `Cut ${over} ${over === 1 ? "word" : "words"}. The limit is ${q.word_limit}.`;
      return value.length > MAX_LONG ? "This answer is too long." : null;
    }
    case "single":
      return typeof value === "string" && q.options.includes(value) ? null : "Choose one of the options.";
    case "multiple":
      return Array.isArray(value) && value.every((v) => q.options.includes(v)) && new Set(value).size === value.length
        ? null : "Choose from the options.";
    case "ranked": {
      if (!Array.isArray(value) || value.length > 2) return "Choose from the options.";
      const [first, second] = value;
      if (!q.options.includes(first)) return "Pick your first choice.";
      if (second && !q.options.includes(second)) return "Choose from the options.";
      return second === first ? "Pick a different second choice." : null;
    }
    case "file":
      if (!isFile(value)) return "Attach a PDF.";
      if (value.type !== "application/pdf") return "This has to be a PDF.";
      return value.size > MAX_FILE_MB * 1024 * 1024 ? `This file is over ${MAX_FILE_MB} MB. Export a smaller PDF.` : null;
    case "agree":
      return value === true ? null : "Tick the box to continue.";
  }
}

export const nameProblem = (name: string) =>
  !name.trim() ? "Enter your name." : name.length > 200 ? "That name is too long." : null;

export const emailProblem = (email: string) =>
  /^[^\s@]+@iu\.edu$/i.test(email.trim()) ? null : "Enter your IU email, ending in @iu.edu.";
