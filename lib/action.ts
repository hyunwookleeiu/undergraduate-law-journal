import "server-only";
import { revalidatePath } from "next/cache";

export type Result = {
  ok: boolean;
  message: string;
  goTo?: string;
  /** A new account's login, shown once. */
  credentials?: { email: string; password: string };
};

export const done = (message: string, goTo?: string): Result => {
  revalidatePath("/", "layout"); // refresh every public page
  return { ok: true, message, goTo };
};
export const fail = (message: string): Result => ({ ok: false, message });

type DbError = { code?: string; message: string } | null;
export function explain(error: DbError, duplicate = "That already exists."): Result {
  if (error?.code === "23505") return fail(duplicate);
  if (error?.code === "23503") return fail("Something else still uses this, so it can’t be deleted.");
  if (error?.code === "P0001") return fail(error.message);
  if (error) console.error(error);
  return fail("That didn’t save. Check the fields and try again.");
}

export const text = (f: FormData, name: string) => String(f.get(name) ?? "").trim();
export const whole = (f: FormData, name: string) => {
  const raw = text(f, name);
  return raw === "" ? null : Number(raw);
};

/** "$1,250.50" becomes 125050. Anything that isn't an amount becomes null. */
export function cents(raw: string): number | null {
  const plain = raw.replace(/[$,\s]/g, "");
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(plain)) return null;
  const [dollars, change = ""] = plain.split(".");
  return Number(dollars) * 100 + Number(change.padEnd(2, "0"));
}

const cell = (value: unknown) => {
  let s = String(value ?? "");
  // Stops a spreadsheet from running text that someone typed as a formula.
  if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
export const csvFile = (rows: unknown[][], name: string) =>
  new Response(`\ufeff${rows.map((r) => r.map(cell).join(",")).join("\r\n")}`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${name.replace(/[^\w .-]/g, "")}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
