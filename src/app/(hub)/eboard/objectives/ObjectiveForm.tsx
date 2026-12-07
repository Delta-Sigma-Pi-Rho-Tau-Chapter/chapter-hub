"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { STATUS_LABEL } from "@/config/objectives";
import { saveObjective, type ObjectiveState } from "./actions";

type Editable = { id: string; title: string; details: string | null; status: string; progress: number; update_note: string | null };

/** Add an objective, or update `objective`. `owners`: only for the President/SVP, to add one for another officer. */
export function ObjectiveForm({
  objective,
  owners,
  me,
  cancelHref,
}: {
  objective?: Editable;
  owners?: { id: string; label: string }[];
  me: string;
  cancelHref: string;
}) {
  const [state, action, pending] = useActionState<ObjectiveState, FormData>(saveObjective, {});
  const [progress, setProgress] = useState(objective?.progress ?? 0);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok) form.current?.reset();
  }, [state]);

  return (
    <form key={objective?.id ?? "new"} ref={form} action={action} onReset={() => setProgress(objective?.progress ?? 0)} className="flex flex-col gap-3">
      {objective && <input type="hidden" name="id" value={objective.id} />}
      {!objective && owners && (
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          Officer
          <select name="owner_id" className="field" defaultValue={me}>
            {owners.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
      )}
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        Objective
        <input name="title" required maxLength={300} className="field" defaultValue={objective?.title} placeholder="Raise $2,000 for philanthropy" />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        How you&apos;ll get there <span className="font-normal text-muted">(optional)</span>
        <textarea name="details" rows={3} className="field py-2" defaultValue={objective?.details ?? ""} placeholder="Two fundraisers, one corporate sponsor" />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="flex min-w-0 flex-col gap-1.5 text-sm font-semibold">
          Status
          <select name="status" className="field" defaultValue={objective?.status ?? "not_started"}>
            {Object.entries(STATUS_LABEL).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </label>
        <label className="flex min-w-0 flex-col gap-1.5 text-sm font-semibold">
          Progress: {progress}%
          <input
            name="progress"
            type="range"
            min={0}
            max={100}
            step={5}
            value={progress}
            onChange={(e) => setProgress(Number(e.target.value))}
            className="min-h-11 accent-[#330066]"
          />
        </label>
      </div>
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        Latest update <span className="font-normal text-muted">(optional)</span>
        <textarea name="update_note" rows={2} className="field py-2" defaultValue={objective?.update_note ?? ""} placeholder="First fundraiser booked for March 3" />
      </label>
      {state.error && <p role="alert" className="text-sm font-semibold text-rose-ink">{state.error}</p>}
      {state.ok && !pending && <p role="status" className="text-sm font-semibold text-navy">{state.ok}</p>}
      <div className="flex flex-wrap gap-2">
        <button disabled={pending} className="btn-primary">
          {pending ? "Saving…" : objective ? "Save update" : "Add objective"}
        </button>
        {objective && (
          <Link href={cancelHref} className="btn-secondary">
            Cancel
          </Link>
        )}
      </div>
    </form>
  );
}
