"use client";

import { useActionState } from "react";
import { startSemester, type RolloverState } from "./actions";

export function RolloverForm({ current }: { current: string }) {
  const [state, action, pending] = useActionState<RolloverState, FormData>(startSemester, {});
  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (!window.confirm(`End ${current} and start the new semester? Everyone's standing is saved first.`)) e.preventDefault();
      }}
      className="flex flex-col gap-3"
    >
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        New semester name
        <input name="semester_name" required className="field" placeholder="Fall 2027" />
      </label>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(160px,1fr))] gap-3">
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          Starts
          <input name="semester_start" type="date" required className="field" />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          Ends
          <input name="semester_end" type="date" required className="field" />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          Volunteer hours due
          <input name="service_hours_due" type="date" className="field" />
        </label>
      </div>
      <p className="text-sm text-muted">
        Attendance and volunteer hours start counting from zero on the new start date. Unpaid dues carry over. Requirements (attendance %,
        hours) stay the same; change them in Chapter settings if needed.
      </p>
      {state.error && <p role="alert" className="text-sm font-semibold text-rose-ink">{state.error}</p>}
      <button disabled={pending} className="btn-primary">
        {pending ? "Saving snapshot…" : "Save snapshot and start new semester"}
      </button>
    </form>
  );
}
