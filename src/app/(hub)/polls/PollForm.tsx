"use client";

import { useActionState, useEffect, useRef } from "react";
import { createPoll, type PollFormState } from "./actions";

export function PollForm() {
  const [state, action, pending] = useActionState<PollFormState, FormData>(createPoll, {});
  const form = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.ok) form.current?.reset();
  }, [state]);

  return (
    <form ref={form} action={action} className="flex flex-col gap-3">
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        Question
        <input name="question" required maxLength={300} className="field" placeholder="Where should date night be?" />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        Options, one per line
        <textarea
          name="options"
          required
          rows={4}
          className="field py-2"
          placeholder={"Mamoun's\nStuff Yer Face\nHansel 'n Griddle"}
        />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        Details
        <textarea name="details" rows={2} maxLength={2000} className="field py-2" placeholder="Optional: budget, links, context" />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        Closes
        <input name="closes_at" type="datetime-local" className="field" />
        <span className="font-normal text-muted">Leave empty to keep it open until you close it.</span>
      </label>
      <label className="flex items-center gap-2.5 text-sm">
        <input name="allow_multiple" type="checkbox" className="size-[18px]" />
        Brothers can pick more than one (good for &ldquo;which dates work for you?&rdquo;)
      </label>
      {state.error && <p role="alert" className="text-sm font-semibold text-rose-ink">{state.error}</p>}
      {state.ok && !pending && <p role="status" className="text-sm font-semibold text-navy">{state.ok}</p>}
      <button disabled={pending} className="btn-primary">
        {pending ? "Posting…" : "Post poll"}
      </button>
    </form>
  );
}
