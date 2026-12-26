/** Every date people type or read is in Bloomington time, wherever they are. */
export const ZONE = "America/Indiana/Indianapolis";

export const longTime = (iso: string) =>
  new Date(iso).toLocaleString("en-US", {
    timeZone: ZONE, month: "long", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit",
  });

export const dayOnly = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", { timeZone: ZONE, month: "long", day: "numeric", year: "numeric" });

const parts = (at: Date) => {
  const list = new Intl.DateTimeFormat("en-CA", {
    timeZone: ZONE, hourCycle: "h23",
    year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
  }).formatToParts(at);
  return Object.fromEntries(list.map((p) => [p.type, p.value]));
};

/** For a date and time input: "2027-08-24T17:00". */
export function toInput(iso: string | null | undefined): string {
  if (!iso) return "";
  const p = parts(new Date(iso));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

/** Reads a date and time input as Bloomington time. */
export function fromInput(text: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(text)) return null;
  const wanted = Date.parse(`${text}:00Z`);
  let at = wanted;
  // Twice, so times near a clock change settle on the right offset.
  for (let i = 0; i < 2; i++) at += wanted - Date.parse(`${toInput(new Date(at).toISOString())}:00Z`);
  return new Date(at).toISOString();
}
