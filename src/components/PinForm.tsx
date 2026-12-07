"use client";

import { useActionState } from "react";
import { createPin, enterPin, type PinFormState } from "@/app/login/pin/actions";

/** A brother's PIN: `create` the first time (officers also give the shared E-board password), otherwise `enter`. */
export function PinForm({ mode, officer = false, next }: { mode: "create" | "enter"; officer?: boolean; next: string }) {
  const [state, action, pending] = useActionState<PinFormState, FormData>(mode === "create" ? createPin : enterPin, {});
  const pinProps = {
    type: "password",
    inputMode: "numeric",
    pattern: "[0-9]*",
    minLength: 4,
    maxLength: 8,
    required: true,
    autoComplete: mode === "create" ? "new-password" : "current-password",
    className: "field text-center text-lg tracking-[0.4em]",
  } as const;

  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="next" value={next} />
      {mode === "create" && officer && (
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          E-board password
          <input name="password" type="password" required autoComplete="off" className="field" />
          <span className="font-normal text-muted">The shared one from the President. You only need it this once.</span>
        </label>
      )}
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        {mode === "create" ? "Pick your PIN (4–8 numbers)" : "Your PIN"}
        <input name="pin" {...pinProps} aria-invalid={state.error ? true : undefined} />
      </label>
      {mode === "create" && (
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          Type it again
          <input name="pin_again" {...pinProps} />
        </label>
      )}
      {state.error && (
        <p role="alert" className="text-sm font-semibold text-rose-ink">
          {state.error}
        </p>
      )}
      <button disabled={pending} className="btn-primary h-12 text-base">
        {pending ? "Checking…" : mode === "create" ? "Save PIN and continue" : "Continue"}
      </button>
    </form>
  );
}
