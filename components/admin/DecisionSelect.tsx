"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { decide } from "@/app/admin/applications/actions";
import type { Decision } from "@/lib/cycles";

export default function DecisionSelect({ application, name, decision }: { application: string; name: string; decision: Decision | null }) {
  const [busy, start] = useTransition();
  const [error, setError] = useState("");
  const router = useRouter();
  return (
    <>
      <select
        aria-label={`Decision for ${name}`} value={decision ?? ""} disabled={busy}
        onChange={(e) => {
          const value = e.target.value;
          setError("");
          start(async () => {
            const result = await decide(application, value).catch(() => ({ ok: false, message: "Couldn’t save. Try again." }));
            if (!result.ok) setError(result.message);
            router.refresh();
          });
        }}
      >
        <option value="">Undecided</option>
        <option value="accepted">Accept</option>
        <option value="waitlisted">Waitlist</option>
        <option value="declined">Decline</option>
      </select>
      {error && <span className="form-error" role="alert">{error}</span>}
    </>
  );
}
