import "server-only";
import ICAL from "ical.js";
import { cacheLife } from "next/cache";
import type { ChapterEvent, EventKind } from "./data";
import { njLocalToIso } from "./time";

/**
 * Reads the chapter's existing Google Calendar (its "secret address in iCal format", saved in
 * Chapter settings) so those events show on the hub calendar next to the hub's own events.
 * Google events are read-only here: edit them in Google Calendar.
 */
export type CalendarItem = ChapterEvent & {
  source: "hub" | "google";
  all_day?: boolean;
  /** Google events only: when it ends, and the notes written in Google Calendar. */
  ends_at?: string | null;
  description?: string | null;
};

const ALLOWED_HOSTS = [/^calendar\.google\.com$/, /^outlook\.(office365|live)\.com$/, /(^|\.)icloud\.com$/];

/** Accepts webcal:// or https:// links from Google, Outlook or iCloud. Returns the https form, or null. */
export function normalizeCalendarUrl(raw: string): string | null {
  const s = raw.trim().replace(/^webcal:\/\//i, "https://");
  try {
    const u = new URL(s);
    if (u.protocol !== "https:" || !ALLOWED_HOSTS.some((h) => h.test(u.hostname))) return null;
    return u.toString();
  } catch {
    return null;
  }
}

/** Downloads the calendar file. Cached for a few minutes so pages stay fast. */
async function fetchIcs(url: string): Promise<string | null> {
  "use cache";
  cacheLife("minutes");
  try {
    const res = await fetch(url, { headers: { accept: "text/calendar" }, signal: AbortSignal.timeout(8000) });
    if (!res.ok) {
      console.error(`Google Calendar fetch failed: HTTP ${res.status}`);
      return null;
    }
    return await res.text();
  } catch (e) {
    console.error("Google Calendar fetch failed:", e instanceof Error ? e.message : e);
    return null;
  }
}

/** Guesses the hub tag from the event title, so Google events get the same colors. */
function guessKind(title: string): EventKind {
  const t = title.toLowerCase();
  if (/\brush\b|recruit/.test(t)) return "rush";
  if (/service|volunteer|philanthropy|charity/.test(t)) return "service";
  if (/professional|resume|network|career|speaker|workshop|interview/.test(t)) return "professional";
  if (/due|deadline/.test(t)) return "deadline";
  if (/social|formal|mixer|date night|party|brotherhood|retreat|tailgate/.test(t)) return "social";
  return "chapter";
}

const MAX_OCCURRENCES = 500;

export async function googleEventsBetween(url: string | null, fromIso: string, toIso: string): Promise<CalendarItem[]> {
  if (!url) return [];
  const text = await fetchIcs(url);
  if (!text) return [];
  try {
    const root = new ICAL.Component(ICAL.parse(text));
    for (const tz of root.getAllSubcomponents("vtimezone")) ICAL.TimezoneService.register(tz);

    // Group by UID: one main event plus any edited single occurrences ("this event only").
    const masters = new Map<string, InstanceType<typeof ICAL.Event>>();
    const exceptions: InstanceType<typeof ICAL.Event>[] = [];
    for (const v of root.getAllSubcomponents("vevent")) {
      const ev = new ICAL.Event(v);
      if (ev.isRecurrenceException()) exceptions.push(ev);
      else masters.set(ev.uid, ev);
    }
    for (const ex of exceptions) masters.get(ex.uid)?.relateException(ex);

    const from = new Date(fromIso).getTime();
    const to = new Date(toIso).getTime();
    const out: CalendarItem[] = [];

    const push = (ev: InstanceType<typeof ICAL.Event>, start: InstanceType<typeof ICAL.Time>) => {
      if (String(ev.component.getFirstPropertyValue("status") ?? "").toUpperCase() === "CANCELLED") return;
      const allDay = start.isDate;
      const startsAt = allDay
        ? njLocalToIso(`${start.year}-${String(start.month).padStart(2, "0")}-${String(start.day).padStart(2, "0")}T00:00`)
        : start.toJSDate().toISOString();
      const t = new Date(startsAt).getTime();
      if (t < from || t >= to) return;
      const title = ev.summary || "Untitled event";
      // Each occurrence lasts as long as the event does in Google.
      const end = allDay ? null : t + (ev.duration?.toSeconds() ?? 0) * 1000;
      out.push({
        id: `g:${ev.uid}:${startsAt}`,
        title,
        kind: guessKind(title),
        starts_at: startsAt,
        location: ev.location || null,
        attendance_required: false,
        source: "google",
        all_day: allDay,
        ends_at: end && end > t ? new Date(end).toISOString() : null,
        description: ev.description ? String(ev.description).slice(0, 2000) : null,
      });
    };

    for (const ev of masters.values()) {
      if (!ev.isRecurring()) {
        push(ev, ev.startDate);
        continue;
      }
      const it = ev.iterator();
      let next: InstanceType<typeof ICAL.Time> | null;
      let n = 0;
      while ((next = it.next()) && n++ < MAX_OCCURRENCES) {
        if (next.toJSDate().getTime() >= to + 86_400_000) break;
        const d = ev.getOccurrenceDetails(next);
        push(d.item, d.startDate);
      }
    }
    return out.sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  } catch (e) {
    console.error("Couldn't read the Google Calendar file:", e instanceof Error ? e.message : e);
    return [];
  }
}
