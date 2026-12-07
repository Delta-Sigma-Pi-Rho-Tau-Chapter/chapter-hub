// All dates are shown in New Jersey time, whatever timezone the server runs in.
export const TZ = "America/New_York";

function parts(d: Date) {
  const p = new Intl.DateTimeFormat("en-US", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(d);
  const get = (t: string) => Number(p.find((x) => x.type === t)?.value);
  return { y: get("year"), m: get("month"), d: get("day"), h: get("hour"), min: get("minute") };
}

/** "2026-12-08" for the New Jersey calendar day of an instant. */
export function dayKey(iso: string | Date): string {
  const { y, m, d } = parts(new Date(iso));
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

/** Current New Jersey year and month (1-12). */
export function currentMonth(now = new Date()): { y: number; m: number } {
  const { y, m } = parts(now);
  return { y, m };
}

/** Turns "2026-12-08T20:00" typed in a form (New Jersey time) into a UTC ISO string. */
export function njLocalToIso(local: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(local);
  if (!match) throw new Error("Please give a date and time.");
  const [y, mo, d, h, mi] = match.slice(1).map(Number);
  const guess = Date.UTC(y, mo - 1, d, h, mi);
  const offset = (t: number) => {
    const q = parts(new Date(t));
    return Date.UTC(q.y, q.m - 1, q.d, q.h, q.min) - t;
  };
  let utc = guess - offset(guess);
  utc = guess - offset(utc); // settle daylight-saving edges
  return new Date(utc).toISOString();
}

/** The reverse of njLocalToIso: "2026-12-08T20:00" in New Jersey time, for a form's date-time box. */
export function isoToNjLocal(iso: string): string {
  const { y, m, d, h, min } = parts(new Date(iso));
  const two = (n: number) => String(n).padStart(2, "0");
  return `${y}-${two(m)}-${two(d)}T${two(h)}:${two(min)}`;
}

export function fmtDate(iso: string, opts: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat("en-US", { timeZone: TZ, ...opts }).format(new Date(iso));
}

/** "Tue, Dec 8 · 8:00 PM" */
export function fmtWhen(iso: string): string {
  return `${fmtDate(iso, { weekday: "short", month: "short", day: "numeric" })} · ${fmtDate(iso, {
    hour: "numeric",
    minute: "2-digit",
  })}`;
}

export function isPast(iso: string): boolean {
  return new Date(iso).getTime() < Date.now();
}

/** True if the instant was within the last `days` days. */
export function isWithinDays(iso: string, days: number): boolean {
  return Date.now() - new Date(iso).getTime() < days * 86_400_000;
}

export function fmtMoney(cents: number): string {
  return (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });
}

/** "Dec 15" from a "2026-12-15" date column. */
export function fmtDueDate(date: string | null): string {
  if (!date) return "no due date";
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-US", {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
  });
}

/**
 * "Attendance live": from 30 minutes before a required event starts until 2 hours after.
 * Only changes what the dashboard shows; the QR code itself works whenever an officer opens it.
 */
export const LIVE_BEFORE_MIN = 30;
export const LIVE_AFTER_MIN = 120;
export function isAttendanceLive(startsAt: string): boolean {
  const start = new Date(startsAt).getTime();
  const now = Date.now();
  return now >= start - LIVE_BEFORE_MIN * 60_000 && now <= start + LIVE_AFTER_MIN * 60_000;
}
