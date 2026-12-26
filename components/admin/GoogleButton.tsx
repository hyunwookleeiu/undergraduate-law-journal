"use client";

import { useState } from "react";
import { browserClient } from "@/lib/supabase/browser";

export default function GoogleButton() {
  const [state, setState] = useState<"idle" | "busy" | "failed">("idle");

  async function signIn() {
    setState("busy");
    const { error } = await browserClient().auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
        queryParams: { prompt: "select_account" },
      },
    });
    if (error) setState("failed");
  }

  return (
    <>
      <button type="button" className="button" onClick={signIn} disabled={state === "busy"}>
        {state === "busy" ? "Opening Google…" : "Sign in with Google"}
      </button>
      {state === "failed" && <p className="form-error" role="alert">Google sign-in couldn’t start. Try again.</p>}
    </>
  );
}
