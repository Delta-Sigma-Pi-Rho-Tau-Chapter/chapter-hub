import { timingSafeEqual } from "node:crypto";
import { getSettings } from "@/lib/data";
import { calendarFeedKey, calendarItemsBetween } from "@/lib/calendar";
import { KIND_LABEL } from "@/components/ui";

/**
 * The chapter calendar as a subscription feed (iPhone, Google Calendar, Outlook).
 * Phone calendars can't sign in, so the link carries a secret key: /calendar.ics?k=…
 */
export async function GET(request: Request) {
  const k = new URL(request.url).searchParams.get("k") ?? "";
  const expected = calendarFeedKey();
  if (k.length !== expected.length || !timingSafeEqual(Buffer.from(k), Buffer.from(expected))) {
    return new Response("This calendar link is old or wrong. Get a new one from the hub's Calendar page.", { status: 404 });
  }

  const settings = await getSettings();
  const now = Date.now();
  const items = await calendarItemsBetween(
    new Date(now - 60 * 86_400_000).toISOString(),
    new Date(now + 365 * 86_400_000).toISOString(),
    settings,
  );
  const host = new URL(request.url).host;
  const stamp = icsTime(new Date().toISOString());

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Rho Tau Chapter Hub//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "X-WR-CALNAME:Rho Tau Chapter",
    "X-WR-TIMEZONE:America/New_York",
    "REFRESH-INTERVAL;VALUE=DURATION:PT1H",
    "X-PUBLISHED-TTL:PT1H",
  ];
  for (const e of items) {
    const details = [KIND_LABEL[e.kind], e.attendance_required ? "Attendance required" : null].filter(Boolean).join(" · ");
    lines.push("BEGIN:VEVENT", `UID:${escape(e.id)}@${host}`, `DTSTAMP:${stamp}`);
    if (e.all_day) {
      const day = icsDateNj(e.starts_at);
      lines.push(`DTSTART;VALUE=DATE:${day}`, `DTEND;VALUE=DATE:${nextDay(day)}`);
    } else {
      lines.push(`DTSTART:${icsTime(e.starts_at)}`, `DTEND:${icsTime(new Date(new Date(e.starts_at).getTime() + 3_600_000).toISOString())}`);
    }
    lines.push(`SUMMARY:${escape(e.title)}`);
    if (e.location) lines.push(`LOCATION:${escape(e.location)}`);
    lines.push(`DESCRIPTION:${escape(`${details}\nhttps://${host}/calendar`)}`, "END:VEVENT");
  }
  lines.push("END:VCALENDAR");

  return new Response(lines.map(fold).join("\r\n") + "\r\n", {
    headers: {
      "content-type": "text/calendar; charset=utf-8",
      "content-disposition": 'inline; filename="rho-tau.ics"',
      "cache-control": "private, max-age=900",
    },
  });
}

function icsTime(iso: string): string {
  return iso.replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

function icsDateNj(iso: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date(iso)).replace(/-/g, "");
}

function nextDay(yyyymmdd: string): string {
  const d = new Date(Date.UTC(+yyyymmdd.slice(0, 4), +yyyymmdd.slice(4, 6) - 1, +yyyymmdd.slice(6, 8) + 1));
  return d.toISOString().slice(0, 10).replace(/-/g, "");
}

function escape(s: string): string {
  return s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

/** Calendar files want lines of at most 75 characters; longer ones continue on a line starting with a space. */
function fold(line: string): string {
  if (line.length <= 74) return line;
  const parts = [line.slice(0, 74)];
  for (let i = 74; i < line.length; i += 73) parts.push(" " + line.slice(i, i + 73));
  return parts.join("\r\n");
}
