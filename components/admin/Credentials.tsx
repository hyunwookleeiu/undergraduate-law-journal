"use client";

import { useState } from "react";

/** Shows a new account's login once, ready to send. It isn't stored anywhere. */
export default function Credentials({ email, password }: { email: string; password: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const message = () =>
    `Your Undergraduate Law Journal admin account\n\nSign in: ${window.location.origin}/login\nEmail: ${email}\nTemporary password: ${password}\n\nYou'll choose your own password when you first sign in.`;

  return (
    <div className="credentials">
      <p>Send this login to {email}. The password won’t be shown again.</p>
      <p className="credentials-password"><code>{password}</code></p>
      <button
        type="button" className="button button-quiet"
        onClick={() => navigator.clipboard.writeText(message()).then(() => setState("copied"), () => setState("failed"))}
      >
        {state === "copied" ? "Copied" : "Copy login details"}
      </button>
      {state === "failed" && <p className="small">Your browser blocked copying. Select the password instead.</p>}
    </div>
  );
}
