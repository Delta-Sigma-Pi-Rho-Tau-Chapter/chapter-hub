"use client";

import { useActionState, useEffect, useRef } from "react";
import Link from "next/link";
import { addActionItem, saveMeeting, type MeetingState } from "./actions";

type Editable = { id: string; title: string; audience: "eboard" | "chapter"; held_on: string; agenda: string | null; minutes: string | null };

/** New meeting, or edit `meeting`. */
export function MeetingForm({ meeting, today }: { meeting?: Editable; today: string }) {
  const [state, action, pending] = useActionState<MeetingState, FormData>(saveMeeting, {});
  return (
    <form action={action} className="flex flex-col gap-3">
      {meeting && <input type="hidden" name="id" value={meeting.id} />}
      <div className="grid gap-3 sm:grid-cols-[2fr_1fr]">
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          Meeting
          <input name="title" required maxLength={200} className="field" defaultValue={meeting?.title} placeholder="Chapter meeting" />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          Date
          <input name="held_on" type="date" required className="field" defaultValue={meeting?.held_on ?? today} />
        </label>
      </div>
      <fieldset className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
        <legend className="mb-1.5 font-semibold">Who can read it</legend>
        <label className="flex items-center gap-2">
          <input type="radio" name="audience" value="eboard" defaultChecked={meeting?.audience !== "chapter"} className="size-[18px]" />
          E-board only
        </label>
        <label className="flex items-center gap-2">
          <input type="radio" name="audience" value="chapter" defaultChecked={meeting?.audience === "chapter"} className="size-[18px]" />
          Every brother
        </label>
      </fieldset>
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        Agenda
        <textarea name="agenda" rows={5} className="field py-2" defaultValue={meeting?.agenda ?? ""} placeholder={"1. Treasurer update\n2. Formal planning\n3. Open floor"} />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        Minutes
        <textarea name="minutes" rows={10} className="field py-2" defaultValue={meeting?.minutes ?? ""} placeholder="What was discussed and decided. You can fill this in during or after the meeting." />
      </label>
      {state.error && <p role="alert" className="text-sm font-semibold text-rose-ink">{state.error}</p>}
      <div className="flex flex-wrap gap-2">
        <button disabled={pending} className="btn-primary">
          {pending ? "Saving…" : meeting ? "Save changes" : "Create meeting"}
        </button>
        {meeting && (
          <Link href={`/meetings/${meeting.id}`} className="btn-secondary">
            Cancel
          </Link>
        )}
      </div>
    </form>
  );
}

export function ActionItemForm({ meetingId, members }: { meetingId: string; members: { id: string; name: string }[] }) {
  const [state, action, pending] = useActionState<MeetingState, FormData>(addActionItem, {});
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok) form.current?.reset();
  }, [state]);
  return (
    <form ref={form} action={action} className="flex flex-col gap-3">
      <input type="hidden" name="meeting_id" value={meetingId} />
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        To do
        <input name="title" required maxLength={300} className="field" placeholder="Book the venue for formal" />
      </label>
      <div className="grid grid-cols-[2fr_1fr] gap-3">
        <label className="flex min-w-0 flex-col gap-1.5 text-sm font-semibold">
          Who
          <select name="owner_id" required className="field" defaultValue="">
            <option value="" disabled>
              Pick a brother
            </option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex min-w-0 flex-col gap-1.5 text-sm font-semibold">
          Due
          <input name="due_on" type="date" className="field" />
        </label>
      </div>
      {state.error && <p role="alert" className="text-sm font-semibold text-rose-ink">{state.error}</p>}
      {state.ok && !pending && <p role="status" className="text-sm font-semibold text-navy">{state.ok}</p>}
      <button disabled={pending} className="btn-primary self-start">
        {pending ? "Adding…" : "Add action item"}
      </button>
    </form>
  );
}
