"use client";

import { useActionState } from "react";
import { unlockEboard } from "./actions";
import type { FormState } from "../../login/actions";

export function UnlockForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(unlockEboard, {});
  return (
    <form action={action} className="flex flex-col gap-3">
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        E-board password
        <input name="password" type="password" required autoFocus className="field" aria-invalid={state.error ? true : undefined} />
      </label>
      {state.error && (
        <p role="alert" className="text-sm font-semibold text-rose-ink">
          {state.error}
        </p>
      )}
      <button disabled={pending} className="btn-primary h-12 text-base">
        {pending ? "Checking…" : "Unlock"}
      </button>
    </form>
  );
}
