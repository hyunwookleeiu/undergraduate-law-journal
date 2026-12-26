// Receives applications from the public form, and deletes old ones when they're due.
// Visitors have no direct access to the tables or the files.
import { createClient } from "npm:@supabase/supabase-js@2.121.0";
import {
  type Answer, type Question, emailProblem, modeFor, nameProblem, problemWith,
} from "./rules.ts";

const url = Deno.env.get("SUPABASE_URL")!;
const keys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}");
const secret: string = keys.default ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const BUCKET = "applications";
const KEEP_DAYS = 90;
const MAX_REQUEST = 30 * 1024 * 1024;
// A whole call-out meeting can share one campus address, so this is generous.
const MAX_PER_HOUR = 60;

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "apikey, authorization, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const reply = (status: number, body: Record<string, unknown>) => Response.json(body, { status, headers: cors });
const refuse = (message: string, question?: string) => reply(200, { ok: false, message, question });

const connect = () => createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
type Db = ReturnType<typeof connect>;

async function tooMany(db: Db, request: Request): Promise<boolean> {
  const address = request.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";
  const day = new Date().toISOString().slice(0, 10);
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${secret}|${day}|${address}`));
  const source = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
  await db.from("application_attempts").delete().lt("at", new Date(Date.now() - 86400_000).toISOString());
  const { data } = await db.from("application_attempts").select("id").eq("source", source)
    .gt("at", new Date(Date.now() - 3600_000).toISOString()).limit(MAX_PER_HOUR);
  if ((data?.length ?? 0) >= MAX_PER_HOUR) return true;
  await db.from("application_attempts").insert({ source });
  return false;
}

async function submit(request: Request): Promise<Response> {
  if (Number(request.headers.get("content-length") ?? 0) > MAX_REQUEST) return refuse("Those files are too large.");
  let form: FormData;
  let input: Record<string, unknown>;
  try {
    form = await request.formData();
    input = JSON.parse(String(form.get("application")));
  } catch {
    return refuse("The application didn’t arrive in one piece. Try again.");
  }
  // A field people can't see. Only bots fill it in.
  if (input.website) return refuse("The application couldn’t be sent. Try again.");

  const db = connect();
  if (await tooMany(db, request)) return refuse("Too many applications from this network. Try again in an hour.");

  const { data: cycle } = await db.from("application_cycles").select("id, ready, opens_at, closes_at, returning_enabled")
    .eq("id", String(input.cycle_id)).maybeSingle();
  const now = Date.now();
  if (!cycle?.ready || now < Date.parse(cycle.opens_at)) return refuse("Applications aren’t open.");
  if (now > Date.parse(cycle.closes_at)) return refuse("Applications have closed.");

  const name = String(input.name ?? "").trim();
  const email = String(input.email ?? "").trim().toLowerCase();
  const isReturning = cycle.returning_enabled && input.is_returning === true;
  const early = nameProblem(name) ?? emailProblem(email);
  if (early) return refuse(early);

  const { data: questions, error } = await db.from("cycle_questions").select("*").eq("cycle_id", cycle.id);
  if (error || !questions) return refuse("The application couldn’t be sent. Try again in a few minutes.");

  const given = (input.answers ?? {}) as Record<string, unknown>;
  const answers: Record<string, Answer> = {};
  const files: { question: string; path: string; file: File }[] = [];
  const id = crypto.randomUUID();

  for (const q of questions as Question[]) {
    if (modeFor(q, isReturning) === "hidden") continue;
    const upload = form.get(`file:${q.id}`);
    const value = q.kind === "file" ? (upload instanceof File && upload.size ? upload : undefined) : given[q.id];
    const problem = problemWith(q, value, isReturning);
    if (problem) return refuse(problem, q.id);
    if (q.kind === "file") {
      if (!(value instanceof File)) continue;
      const start = new TextDecoder().decode(await value.slice(0, 5).arrayBuffer());
      if (start !== "%PDF-") return refuse("This file isn’t a real PDF. Export it again.", q.id);
      const path = `${cycle.id}/${id}/${q.id}.pdf`;
      files.push({ question: q.id, path, file: value });
      answers[q.id] = { path, name: value.name.slice(0, 200), size: value.size };
    } else if (Array.isArray(value)) {
      const list = value.filter(Boolean).map(String);
      if (list.length) answers[q.id] = list;
    } else if (typeof value === "string" && value.trim()) {
      answers[q.id] = value.trim();
    } else if (value === true) {
      answers[q.id] = true;
    }
  }

  const undo = () => files.length ? db.storage.from(BUCKET).remove(files.map((f) => f.path)) : null;
  for (const f of files) {
    const { error: failed } = await db.storage.from(BUCKET).upload(f.path, f.file, { contentType: "application/pdf" });
    if (failed) {
      console.error(failed);
      await undo();
      return refuse("A file didn’t upload. Try again.", f.question);
    }
  }
  const { data: saved, error: failed } = await db.from("applications")
    .insert({ id, cycle_id: cycle.id, name, email, is_returning: isReturning, answers })
    .select("submitted_at").single();
  if (failed) {
    console.error(failed);
    await undo();
    return refuse(failed.code === "P0001" ? failed.message : "The application couldn’t be saved. Try again.");
  }
  return reply(200, { ok: true, reference: id.slice(0, 8).toUpperCase(), submitted_at: saved.submitted_at });
}

/**
 * Safe for anyone to call: it only ever deletes what is already past its date.
 * Names and decisions stay. Everything else goes.
 */
async function purge(): Promise<Response> {
  const db = connect();
  const cutoff = new Date(Date.now() - KEEP_DAYS * 86400_000).toISOString();
  const { data: due, error } = await db.from("application_cycles").select("id").lt("review_due_at", cutoff).is("purged_at", null);
  if (error) return reply(503, { ok: false });
  for (const cycle of due) {
    const { data: rows, error: failed } = await db.from("applications").select("id, answers").eq("cycle_id", cycle.id);
    if (failed) return reply(503, { ok: false });
    const paths = rows.flatMap((r) => Object.values(r.answers as Record<string, Answer>)
      .flatMap((a) => typeof a === "object" && a !== null && "path" in a ? [a.path] : []));
    for (let i = 0; i < paths.length; i += 100) {
      const { error: kept } = await db.storage.from(BUCKET).remove(paths.slice(i, i + 100));
      if (kept) return reply(503, { ok: false });
    }
    const steps = [
      await db.from("reviews").delete().eq("cycle_id", cycle.id),
      await db.from("review_marks").delete().eq("cycle_id", cycle.id),
      await db.from("applications").update({ answers: {}, email: "" }).eq("cycle_id", cycle.id),
    ];
    if (steps.some((s) => s.error)) return reply(503, { ok: false });
    await db.from("application_cycles").update({ purged_at: new Date().toISOString() }).eq("id", cycle.id);
  }
  return reply(200, { ok: true, cycles: due.length });
}

Deno.serve((request) => {
  if (request.method === "OPTIONS") return new Response(null, { headers: cors });
  if (request.method !== "POST") return reply(405, { ok: false, message: "Use POST." });
  return request.headers.get("content-type")?.startsWith("multipart/form-data") ? submit(request) : purge();
});
