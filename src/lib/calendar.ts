import "server-only";
import { listEventsBetween, type Settings } from "./data";
import { googleEventsBetween, type CalendarItem } from "./gcal";
import { passwordVersion } from "./passwords";
import { sign } from "./session";

export type { CalendarItem };

/** Hub events plus the chapter's Google Calendar events, in time order. */
export async function calendarItemsBetween(fromIso: string, toIso: string, settings: Settings): Promise<CalendarItem[]> {
  const [hub, google] = await Promise.all([
    listEventsBetween(fromIso, toIso),
    googleEventsBetween(settings.google_calendar_url, fromIso, toIso),
  ]);
  return [...hub.map((e) => ({ ...e, source: "hub" as const })), ...google].sort((a, b) =>
    a.starts_at.localeCompare(b.starts_at),
  );
}

/** The next `limit` events from both calendars (anything that started in the last 3 hours counts). */
export async function upcomingItems(limit: number, settings: Settings): Promise<CalendarItem[]> {
  const from = new Date(Date.now() - 3 * 3_600_000).toISOString();
  const to = new Date(Date.now() + 120 * 86_400_000).toISOString();
  return (await calendarItemsBetween(from, to, settings)).slice(0, limit);
}

/**
 * The secret key in the "subscribe in your phone's calendar" link. Phone calendars can't sign in,
 * so the link carries this key instead. It changes whenever the chapter password changes, which
 * cuts off old subscriptions along with old sign-ins.
 */
export function calendarFeedKey(): string {
  return sign(`calendar-feed:${passwordVersion("chapter")}`).slice(0, 32);
}
