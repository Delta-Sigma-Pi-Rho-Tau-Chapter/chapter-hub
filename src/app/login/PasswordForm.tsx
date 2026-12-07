"use client";

import { useActionState } from "react";
import { enterChapterPassword, type FormState } from "./actions";

export function PasswordForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(enterChapterPassword, {});
  return (
    <form action={action} className="flex flex-col gap-4">
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        Chapter password
        <input
          name="password"
          type="password"
          required
          autoFocus
          autoComplete="current-password"
          className="field"
          aria-invalid={state.error ? true : undefined}
          aria-describedby={state.error ? "password-error" : undefined}
        />
      </label>
      {state.error && (
        <p id="password-error" role="alert" className="text-sm font-semibold text-rose-ink">
          {state.error}
        </p>
      )}
      <button type="submit" disabled={pending} className="btn-primary h-12 text-base">
        {pending ? "Checking…" : "Continue"}
      </button>
    </form>
  );
}
