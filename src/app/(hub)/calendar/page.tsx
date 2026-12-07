import type { Metadata } from "next";
import { Suspense } from "react";
import { headers } from "next/headers";
import Link from "next/link";
import { CopyButton } from "@/components/CopyButton";
import { EventButton, type EventInfo } from "@/components/EventDetails";
import { SubmitButton } from "@/components/SubmitButton";
import { KIND_CLASS, KIND_LABEL, KindTag, Loading, PageHeader } from "@/components/ui";
import { requireViewer } from "@/lib/session";
import { getSettings, type EventKind } from "@/lib/data";
import { calendarFeedKey, calendarItemsBetween, type CalendarItem } from "@/lib/calendar";
import { currentMonth, dayKey, fmtDate, isAttendanceLive, isoToNjLocal } from "@/lib/time";
import { deleteEvent } from "../eboard/actions";
import { AddEventForm } from "./AddEventForm";

export const metadata: Metadata = { title: "Calendar" };

type Props = { searchParams: Promise<{ month?: string; edit?: string }> };

export default function CalendarPage({ searchParams }: Props) {
  return (
    <Suspense fallback={<Loading label="Loading the calendar…" />}>
      <Calendar searchParams={searchParams} />
    </Suspense>
  );
}

const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function monthParam(y: number, m: number) {
  const d = new Date(Date.UTC(y, m - 1, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

function timeLabel(e: CalendarItem) {
  return e.all_day ? "All day" : fmtDate(e.starts_at, { hour: "numeric", minute: "2-digit" });
}

/** A little "G" so people know an event lives in Google Calendar. */
function GoogleMark() {
  return (
    <span title="From the chapter's Google Calendar" className="ml-1 inline-block rounded bg-white/70 px-1 text-[10px] font-bold text-navy">
      G
    </span>
  );
}

/** Google Calendar wants times like 20270115T230000Z. */
const gcalTime = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

/** What the popup shows when someone taps an event. */
function eventInfo(e: CalendarItem, opts: { editHref: string | null; canRunAttendance: boolean }): EventInfo {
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

async function Calendar({ searchParams }: Props) {
  const { eboard, can } = await requireViewer();
  const { month, edit } = await searchParams;
  const settings = await getSettings();
  const now = currentMonth();
  const match = /^(\d{4})-(\d{2})$/.exec(month ?? "");
  const y = match ? Number(match[1]) : now.y;
  const m = match ? Math.min(12, Math.max(1, Number(match[2]))) : now.m;

  // Fetch a little either side of the month so timezone edges are covered.
  const events = await calendarItemsBetween(
    new Date(Date.UTC(y, m - 1, 1) - 86_400_000).toISOString(),
    new Date(Date.UTC(y, m, 1) + 86_400_000).toISOString(),
    settings,
  );
  const byDay = new Map<string, CalendarItem[]>();
  for (const e of events) {
    const k = dayKey(e.starts_at);
    byDay.set(k, [...(byDay.get(k) ?? []), e]);
  }

  const lead = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const cells = Math.ceil((lead + days) / 7) * 7;
  const today = dayKey(new Date());
  const title = new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
  const monthKey = `${y}-${String(m).padStart(2, "0")}`;
  const monthEvents = events.filter((e) => dayKey(e.starts_at).startsWith(monthKey));
  const hubMonthEvents = monthEvents.filter((e) => e.source === "hub");
  const thisMonth = `/calendar?month=${monthParam(y, m)}`;
  const editing = eboard && edit ? hubMonthEvents.find((e) => e.id === edit) : undefined;
  const info = (e: CalendarItem) =>
    eventInfo(e, { editHref: eboard ? `${thisMonth}&edit=${e.id}#edit-event` : null, canRunAttendance: can.attendance });

  // Subscribe links
  const host = (await headers()).get("host") ?? "rhotau-hub.vercel.app";
  const feedPath = `${host}/calendar.ics?k=${calendarFeedKey()}`;
  const webcal = `webcal://${feedPath}`;
  const https = `${host.startsWith("localhost") ? "http" : "https"}://${feedPath}`;
  const google = `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(webcal)}`;

  return (
    <>
      <PageHeader eyebrow="Calendar" title={title}>
        <div className="flex gap-2">
          <Link href={`/calendar?month=${monthParam(y, m - 1)}`} className="btn-secondary" aria-label="Previous month">
            ‹<span className="hidden sm:inline">&nbsp;Previous</span>
          </Link>
          <Link href="/calendar" className="btn-secondary">
            Today
          </Link>
          <Link href={`/calendar?month=${monthParam(y, m + 1)}`} className="btn-secondary" aria-label="Next month">
            <span className="hidden sm:inline">Next&nbsp;</span>›
          </Link>
        </div>
      </PageHeader>

      <div className="flex flex-wrap gap-2">
        {(Object.keys(KIND_LABEL) as EventKind[]).map((k) => (
          <KindTag key={k} kind={k} />
        ))}
      </div>

      {/* Phones: a simple list of the month */}
      <section className="card md:hidden">
        {monthEvents.length === 0 && <p className="text-sm text-muted">Nothing scheduled this month.</p>}
        <ul>
          {monthEvents.map((e) => {
            const isToday = dayKey(e.starts_at) === today;
            return (
              <li key={e.id} className="border-t border-[#efeaf5] first:border-t-0">
                <EventButton info={info(e)} className="-mx-2 flex w-[calc(100%+1rem)] items-center gap-3 rounded-lg px-2 py-2.5 hover:bg-brand-soft">
                <div className={`w-12 shrink-0 rounded-lg py-1 text-center ${isToday ? "bg-gold-soft" : ""}`}>
                  <p className="text-[11px] font-bold uppercase text-muted">{fmtDate(e.starts_at, { weekday: "short" })}</p>
                  <p className="text-xl font-extrabold text-brand">{fmtDate(e.starts_at, { day: "numeric" })}</p>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold">
                    {e.title}
                    {e.source === "google" && <GoogleMark />}
                  </p>
                  <p className="text-sm text-muted">
                    {timeLabel(e)}
                    {e.location && ` · ${e.location}`}
                  </p>
                </div>
                <KindTag kind={e.kind} />
                </EventButton>
              </li>
            );
          })}
        </ul>
      </section>

      {/* Tablets and computers: month grid */}
      <section className="card hidden md:block">
        <div className="grid grid-cols-7 gap-1.5">
          {DOW.map((d) => (
            <div key={d} className="px-1.5 py-1 text-xs font-bold text-muted">
              {d}
            </div>
          ))}
          {Array.from({ length: cells }, (_, i) => {
            const day = i - lead + 1;
            const inMonth = day >= 1 && day <= days;
            const key = `${monthKey}-${String(day).padStart(2, "0")}`;
            const isToday = inMonth && key === today;
            return (
              <div
                key={i}
                className={`flex min-h-24 min-w-0 flex-col gap-1 rounded-lg p-1.5 ${
                  inMonth ? "bg-white" : "bg-canvas"
                } ${isToday ? "border-2 border-gold" : "border border-[#efeaf5]"}`}
              >
                {inMonth && <span className={`text-xs font-bold ${isToday ? "text-brand" : "text-muted"}`}>{day}</span>}
                {inMonth &&
                  (byDay.get(key) ?? []).map((e) => (
                    <EventButton
                      key={e.id}
                      info={info(e)}
                      className={`rounded px-1.5 py-0.5 text-[11px] font-semibold leading-tight hover:ring-2 hover:ring-brand/30 ${KIND_CLASS[e.kind]}`}
                    >
                      {e.all_day ? "" : `${timeLabel(e)} `}
                      {e.title}
                      {e.source === "google" && <GoogleMark />}
                    </EventButton>
                  ))}
              </div>
            );
          })}
        </div>
      </section>

      <section className="card flex flex-col gap-3">
        <div>
          <h2 className="section-title">Add the chapter calendar to your phone</h2>
          <p className="mt-1 text-sm text-muted">
            Every chapter event shows up in your own calendar app and updates on its own. Don&apos;t share this link outside the chapter.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={webcal} className="btn-primary">
            iPhone / Apple Calendar
          </a>
          <a href={google} target="_blank" rel="noopener noreferrer" className="btn-secondary">
            Google Calendar
          </a>
          <CopyButton text={https} label="Copy link (Outlook, others)" />
        </div>
        <p className="text-xs text-muted">Google Calendar checks for changes every few hours; Apple Calendar about every hour.</p>
      </section>

      {eboard && (
        <div className="flex flex-wrap items-start gap-4">
          <section id="edit-event" className="card flex-[1_1_320px] scroll-mt-4">
            <h2 className="section-title mb-3">{editing ? "Edit event" : "Add an event"}</h2>
            <AddEventForm
              event={
                editing && {
                  id: editing.id,
                  title: editing.title,
                  kind: editing.kind,
                  startsLocal: isoToNjLocal(editing.starts_at),
                  location: editing.location,
                  attendance_required: editing.attendance_required,
                }
              }
              cancelHref={thisMonth}
            />
          </section>
          <section className="card min-w-0 flex-[2_1_420px]">
            <h2 className="section-title mb-2">This month&apos;s hub events</h2>
            {hubMonthEvents.length === 0 && <p className="text-sm text-muted">Nothing added on the hub this month.</p>}
            <ul>
              {hubMonthEvents.map((e) => (
                <li
                  key={e.id}
                  className={`flex flex-wrap items-center gap-3 border-t border-[#efeaf5] py-2.5 ${
                    editing?.id === e.id ? "-mx-2 rounded-lg bg-gold-soft px-2" : ""
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold">{e.title}</p>
                    <p className="text-sm text-muted">
                      {fmtDate(e.starts_at, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
                      {e.attendance_required && " · attendance required"}
                    </p>
                  </div>
                  <KindTag kind={e.kind} />
                  <Link
                    href={`${thisMonth}&edit=${e.id}`}
                    scroll={false}
                    className="flex min-h-9 items-center rounded-lg border border-line px-3 text-sm font-semibold text-brand hover:bg-brand-soft"
                  >
                    Edit
                  </Link>
                  <form action={deleteEvent}>
                    <input type="hidden" name="id" value={e.id} />
                    <SubmitButton
                      variant="danger"
                      pendingLabel="Deleting…"
                      confirm={`Delete "${e.title}"? Its attendance records will be deleted too.`}
                    >
                      Delete
                    </SubmitButton>
                  </form>
                </li>
              ))}
            </ul>
            {settings.google_calendar_url && (
              <p className="mt-3 text-sm text-muted">
                Events marked <GoogleMark /> come from the chapter&apos;s Google Calendar. Edit those in Google.
              </p>
            )}
          </section>
        </div>
      )}
    </>
  );
}
