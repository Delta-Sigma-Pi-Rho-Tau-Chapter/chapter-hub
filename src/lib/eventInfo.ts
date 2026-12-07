import "server-only";
import { KIND_CLASS, KIND_LABEL } from "@/components/ui";
import type { EventInfo } from "@/components/EventDetails";
import type { CalendarItem } from "./calendar";
import { dayKey, fmtDate, isAttendanceLive } from "./time";

/** Google Calendar wants times like 20270115T230000Z. */
const gcalTime = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

/** What the popup shows when someone taps an event. */
export function eventInfo(e: CalendarItem, opts: { editHref: string | null; canRunAttendance: boolean }): EventInfo {
  const hub = e.source === "hub";
  const day = fmtDate(e.starts_at, { weekday: "long", month: "long", day: "numeric" });
  const time = (iso: string) => fmtDate(iso, { hour: "numeric", minute: "2-digit" });
  const when = e.all_day ? `${day} · all day` : `${day} · ${time(e.starts_at)}${e.ends_at ? ` – ${time(e.ends_at)}` : ""}`;
  // Hub events have no end time, so "add to my calendar" books an hour.
  const end = new Date(new Date(e.starts_at).getTime() + 3_600_000).toISOString();
  const add = new URLSearchParams({ action: "TEMPLATE", text: e.title, dates: `${gcalTime(e.starts_at)}/${gcalTime(end)}` });
  if (e.location) add.set("location", e.location);
  const required = hub && e.attendance_required;
  return {
    title: e.title,
    when,
    location: e.location,
    kindLabel: KIND_LABEL[e.kind],
    kindClass: KIND_CLASS[e.kind],
    google: !hub,
    required,
    live: required && isAttendanceLive(e.starts_at),
    description: e.description ?? null,
    addToGoogle: hub ? `https://calendar.google.com/calendar/render?${add}` : null,
    editHref: hub ? opts.editHref : null,
    qrHref: required && opts.canRunAttendance ? `/eboard/attendance/${e.id}` : null,
  };
}


/** The calendar page with this event open for editing (officers only). */
export function editEventHref(e: CalendarItem): string {
  return `/calendar?month=${dayKey(e.starts_at).slice(0, 7)}&edit=${e.id}#edit-event`;
}
