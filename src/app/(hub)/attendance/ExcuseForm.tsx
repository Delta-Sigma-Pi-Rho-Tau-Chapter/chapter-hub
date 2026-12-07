"use client";

import { useActionState, useEffect, useRef } from "react";
import { requestExcuse, type ExcuseFormState } from "./actions";

export function ExcuseForm({ events }: { events: { id: string; label: string }[] }) {
  const [state, action, pending] = useActionState<ExcuseFormState, FormData>(requestExcuse, {});
  const form = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.ok) form.current?.reset();
  }, [state]);

  if (events.length === 0) {
    return <p className="text-sm text-muted">No required events coming up right now.</p>;
  }
  return (
    <form ref={form} action={action} className="flex flex-col gap-3">
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        Event
        <select name="event_id" required className="field" defaultValue="">
          <option value="" disabled>
            Pick an event…
          </option>
          {events.map((e) => (
            <option key={e.id} value={e.id}>
              {e.label}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        Why you can&apos;t make it
        <textarea name="reason" required rows={2} maxLength={1000} className="field py-2" placeholder="Exam, class, work, family…" />
      </label>
      {state.error && <p role="alert" className="text-sm font-semibold text-rose-ink">{state.error}</p>}
      {state.ok && !pending && <p role="status" className="text-sm font-semibold text-navy">{state.ok}</p>}
      <button disabled={pending} className="btn-primary">
        {pending ? "Sending…" : "Ask to be excused"}
      </button>
    </form>
  );
}
