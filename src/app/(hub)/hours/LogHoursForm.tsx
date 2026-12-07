"use client";

import { useActionState, useEffect, useRef } from "react";
import { logHours, type HoursFormState } from "./actions";

/** Log volunteer hours. With `members`, the E-board picks whose hours they are. */
export function LogHoursForm({ today, members }: { today: string; members?: { id: string; name: string }[] }) {
  const [state, action, pending] = useActionState<HoursFormState, FormData>(logHours, {});
  const form = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.ok) form.current?.reset();
  }, [state]);

  return (
    <form ref={form} action={action} className="flex flex-col gap-3">
      {members && (
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          Brother
          <select name="member_id" required className="field" defaultValue="">
            <option value="" disabled>
              Pick a brother…
            </option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="grid grid-cols-2 gap-3">
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          Date
          <input name="served_on" type="date" required max={today} defaultValue={today} className="field" />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          Hours
          <input name="hours" type="number" required min={0.5} max={24} step={0.5} className="field" placeholder="2" />
        </label>
      </div>
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        Where
        <input name="organization" required className="field" placeholder="New Brunswick food pantry" />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        What you did
        <textarea name="description" rows={2} className="field py-2" placeholder="Optional" />
      </label>
      {state.error && <p role="alert" className="text-sm font-semibold text-rose-ink">{state.error}</p>}
      {state.ok && !pending && <p role="status" className="text-sm font-semibold text-navy">{state.ok}</p>}
      <button disabled={pending} className="btn-primary">
        {pending ? "Saving…" : "Log hours"}
      </button>
    </form>
  );
}
