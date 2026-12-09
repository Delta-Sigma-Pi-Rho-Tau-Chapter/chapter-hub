"use client";

import { useActionState } from "react";
import { sendTestEmail, type TestEmailState } from "./actions";

export function TestEmailButton() {
  const [state, action, pending] = useActionState<TestEmailState>(sendTestEmail, {});
  return (
    <form action={action} className="flex flex-col items-start gap-2">
      <button disabled={pending} className="btn-secondary">
        {pending ? "Sending…" : "Send me a test email"}
      </button>
      {state.message && !pending && (
        <p role={state.ok ? "status" : "alert"} className={`text-sm font-semibold ${state.ok ? "text-navy" : "text-rose-ink"}`}>
          {state.message}
        </p>
      )}
    </form>
  );
}
