"use client";

import { useActionState, useEffect, useRef } from "react";
import Link from "next/link";
import { addEvent } from "../eboard/actions";
import type { FormState } from "../../login/actions";
import type { EventKind } from "@/lib/data";

/** The event being edited, with its date already as "2026-12-08T20:00" in New Jersey time. */
export type EditableEvent = {
  id: string;
  title: string;
  kind: EventKind;
  startsLocal: string;
  location: string | null;
  attendance_required: boolean;
};

/** Adds a new event, or edits one when `event` is given. `cancelHref` closes the edit form. */
export function AddEventForm({ event, cancelHref }: { event?: EditableEvent; cancelHref?: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(addEvent, {});
  const form = useRef<HTMLFormElement>(null);
  const submitted = useRef(false);

  useEffect(() => {
    if (!event && submitted.current && !pending && !state.error) form.current?.reset();
  }, [state, pending, event]);

  return (
    // key: switching to a different event refills the boxes
    <form
      key={event?.id ?? "new"}
      ref={form}
      action={(fd) => {
        submitted.current = true;
        action(fd);
      }}
      className="flex flex-col gap-3"
    >
      {event && <input type="hidden" name="id" value={event.id} />}
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        Name
        <input name="title" required className="field" placeholder="Chapter meeting" defaultValue={event?.title} />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        Type
        <select name="kind" className="field" defaultValue={event?.kind ?? "chapter"}>
          <option value="chapter">Chapter</option>
          <option value="social">Social</option>
          <option value="service">Service</option>
          <option value="professional">Professional</option>
          <option value="deadline">Deadline</option>
          <option value="rush">Rush</option>
        </select>
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        Date and time (NJ time)
        <input name="starts_at" type="datetime-local" required className="field" defaultValue={event?.startsLocal} />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        Location
        <input name="location" className="field" placeholder="Optional" defaultValue={event?.location ?? ""} />
      </label>
      <label className="flex items-center gap-2.5 text-sm">
        <input
          name="attendance_required"
          type="checkbox"
          className="size-[18px]"
          defaultChecked={event?.attendance_required}
        />
        Attendance required (counts toward each brother&apos;s rate)
      </label>
      {state.error && (
        <p role="alert" className="text-sm font-semibold text-rose-ink">
          {state.error}
        </p>
      )}
      <div className="flex gap-2">
        <button disabled={pending} className="btn-primary flex-1">
          {event ? (pending ? "Saving…" : "Save changes") : pending ? "Adding…" : "Add event"}
        </button>
        {event && cancelHref && (
          <Link href={cancelHref} className="btn-secondary">
            Cancel
          </Link>
        )}
      </div>
    </form>
  );
}
