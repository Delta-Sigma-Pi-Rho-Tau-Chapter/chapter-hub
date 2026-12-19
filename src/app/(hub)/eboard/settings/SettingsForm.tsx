"use client";

import { useActionState } from "react";
import type { Settings } from "@/lib/data";
import { saveSettings, type SettingsState } from "./actions";

export function SettingsForm({ settings: s }: { settings: Settings }) {
  const [state, action, pending] = useActionState<SettingsState, FormData>(saveSettings, {});

  return (
    <form action={action} className="flex flex-col gap-6">
      <section className="card flex flex-col gap-3">
        <h2 className="section-title">Semester</h2>
        <p className="text-sm text-muted">
          Attendance rates and volunteer hours count from the start date. Update these at the start of every semester.
        </p>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          Name
          <input name="semester_name" className="field" defaultValue={s.semester_name} placeholder="Spring 2027" />
        </label>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-3">
          <label className="flex flex-col gap-1.5 text-sm font-semibold">
            Starts
            <input name="semester_start" type="date" className="field" defaultValue={s.semester_start ?? ""} />
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-semibold">
            Ends
            <input name="semester_end" type="date" className="field" defaultValue={s.semester_end ?? ""} />
          </label>
        </div>
      </section>

      <section className="card flex flex-col gap-3">
        <h2 className="section-title">Requirements</h2>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-3">
          <label className="flex flex-col gap-1.5 text-sm font-semibold">
            Minimum attendance (%)
            <input name="attendance_min_pct" type="number" min={0} max={100} required className="field" defaultValue={s.attendance_min_pct} />
            <span className="font-normal text-muted">Counts only events marked &ldquo;attendance required&rdquo;.</span>
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-semibold">
            Volunteer hours per semester
            <input name="service_hours_required" type="number" min={0} max={500} step={0.5} required className="field" defaultValue={s.service_hours_required} />
            <span className="font-normal text-muted">Set to 0 to turn off hour reminders.</span>
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-semibold">
            Hours due by
            <input name="service_hours_due" type="date" className="field" defaultValue={s.service_hours_due ?? ""} />
            <span className="font-normal text-muted">Leave empty to use the semester end date.</span>
          </label>
        </div>
        <label className="flex items-center gap-2.5 text-sm">
          <input name="hours_need_approval" type="checkbox" className="size-[18px]" defaultChecked={s.hours_need_approval} />
          Volunteer hours need E-board approval before they count
        </label>
      </section>

      <section className="card flex flex-col gap-3">
        <h2 className="section-title">Google Calendar</h2>
        <p className="text-sm text-muted">
          Show the chapter&apos;s existing Google Calendar on the hub calendar and dashboard. Its events are read-only here, so keep
          editing them in Google. Events that need attendance or QR check-in should be added on the hub calendar.
        </p>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          Secret address in iCal format
          <input
            name="google_calendar_url"
            type="url"
            className="field"
            defaultValue={s.google_calendar_url ?? ""}
            placeholder="https://calendar.google.com/calendar/ical/…/basic.ics"
          />
        </label>
        <details className="text-sm text-muted">
          <summary className="cursor-pointer font-semibold text-navy">Where do I find this?</summary>
          <ol className="mt-2 flex list-decimal flex-col gap-1 pl-5">
            <li>On a computer, open Google Calendar with the account that owns the chapter calendar.</li>
            <li>In the left list, hover the chapter calendar → ⋮ → <b>Settings and sharing</b>.</li>
            <li>
              Scroll to <b>Integrate calendar</b> and copy <b>Secret address in iCal format</b> (the one ending in{" "}
              <code>basic.ics</code>).
            </li>
            <li>Paste it here and save. Leave the box empty to stop showing it.</li>
          </ol>
          <p className="mt-2">Keep this link private: anyone with it can read the calendar.</p>
        </details>
      </section>

      <section className="card flex flex-col gap-3">
        <h2 className="section-title">How brothers pay</h2>
        <p className="text-sm text-muted">
          Shown on every brother&apos;s Dues page and in reminders. Zelle comes first and goes straight to the chapter&apos;s bank
          account; Venmo is shown as a backup. Leave one empty to hide it.
        </p>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-3">
          <label className="flex flex-col gap-1.5 text-sm font-semibold">
            Zelle email or phone
            <input name="zelle_to" className="field" defaultValue={s.zelle_to} placeholder="treasurer@example.com" autoComplete="off" />
            <span className="font-normal text-muted">The one enrolled in Zelle for the chapter&apos;s bank account.</span>
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-semibold">
            Name brothers will see
            <input name="zelle_name" className="field" defaultValue={s.zelle_name} placeholder="Delta Sigma Pi Rho Tau" />
            <span className="font-normal text-muted">Exactly as Zelle shows it, so brothers can check before sending.</span>
          </label>
        </div>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          Chapter Venmo username (backup)
          <div className="flex items-center gap-2">
            <span className="text-lg font-bold text-muted">@</span>
            <input name="venmo_handle" className="field flex-1" defaultValue={s.venmo_handle} />
          </div>
        </label>
        <p className="text-sm text-muted">Never put the account or routing number here. Brothers only need the Zelle email or phone.</p>
      </section>

      <div className="flex flex-wrap items-center gap-3">
        <button disabled={pending} className="btn-primary">
          {pending ? "Saving…" : "Save settings"}
        </button>
        {state.saved && !pending && <p className="text-sm font-semibold text-navy" role="status">Saved.</p>}
        {state.error && <p role="alert" className="text-sm font-semibold text-rose-ink">{state.error}</p>}
      </div>
    </form>
  );
}
