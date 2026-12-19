"use client";

import { useActionState, useEffect, useRef } from "react";
import { addCharge, type ChargeState } from "../actions";

type Option = { id: string; name: string };

export function AddChargeForm({ members, canEmail }: { members: Option[]; canEmail: boolean }) {
  const [state, action, pending] = useActionState<ChargeState, FormData>(addCharge, {});
  const form = useRef<HTMLFormElement>(null);
  const submitted = useRef(false);

  useEffect(() => {
    if (submitted.current && !pending && !state.error) form.current?.reset();
  }, [state, pending]);

  return (
    <form ref={form} action={(fd) => { submitted.current = true; action(fd); }} className="flex flex-col gap-3">
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        What is it for?
        <input name="title" required className="field w-full min-w-0" placeholder="Winter Formal" />
      </label>
      <div className="flex gap-3">
        <label className="flex min-w-0 flex-1 flex-col gap-1.5 text-sm font-semibold">
          Amount ($)
          <input name="amount" required inputMode="decimal" className="field w-full min-w-0" placeholder="60" />
        </label>
        <label className="flex min-w-0 flex-1 flex-col gap-1.5 text-sm font-semibold">
          Due date
          <input name="due_date" type="date" className="field w-full min-w-0" />
        </label>
      </div>
      <details className="rounded-lg border border-line px-3 py-2 text-sm">
        <summary className="cursor-pointer font-semibold">
          Who owes it? <span className="font-normal text-muted">(everyone active unless you pick)</span>
        </summary>
        <div className="mt-2 grid max-h-56 grid-cols-2 gap-1 overflow-y-auto">
          {members.map((m) => (
            <label key={m.id} className="flex items-center gap-2">
              <input type="checkbox" name="member_ids" value={m.id} className="size-4" />
              {m.name}
            </label>
          ))}
        </div>
      </details>
      {canEmail && (
        <label className="flex items-center gap-2.5 text-sm">
          <input name="email" type="checkbox" defaultChecked className="size-[18px]" />
          Email the brothers who owe it
        </label>
      )}
      {state.added && !pending && (
        <p role="status" className="text-sm font-semibold text-navy">
          {state.added}
        </p>
      )}
      {state.error && (
        <p role="alert" className="text-sm font-semibold text-rose-ink">
          {state.error}
        </p>
      )}
      <button disabled={pending} className="btn-primary">
        {pending ? "Adding…" : "Add charge"}
      </button>
    </form>
  );
}
