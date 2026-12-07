import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { KIND_CLASS, KIND_LABEL, KindTag, Loading, PageHeader } from "@/components/ui";
import { requireViewer } from "@/lib/session";
import { listEventsBetween, type ChapterEvent, type EventKind } from "@/lib/data";
import { currentMonth, dayKey, fmtDate, isoToNjLocal } from "@/lib/time";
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

async function Calendar({ searchParams }: Props) {
  const { eboard } = await requireViewer();
  const { month, edit } = await searchParams;
  const now = currentMonth();
  const match = /^(\d{4})-(\d{2})$/.exec(month ?? "");
  const y = match ? Number(match[1]) : now.y;
  const m = match ? Math.min(12, Math.max(1, Number(match[2]))) : now.m;

  // Fetch a little either side of the month so timezone edges are covered.
  const events = await listEventsBetween(
    new Date(Date.UTC(y, m - 1, 1) - 86_400_000).toISOString(),
    new Date(Date.UTC(y, m, 1) + 86_400_000).toISOString(),
  );
  const byDay = new Map<string, ChapterEvent[]>();
  for (const e of events) {
    const k = dayKey(e.starts_at);
    byDay.set(k, [...(byDay.get(k) ?? []), e]);
  }

  const lead = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const cells = Math.ceil((lead + days) / 7) * 7;
  const today = dayKey(new Date());
  const title = new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
  const monthEvents = events.filter((e) => dayKey(e.starts_at).startsWith(`${y}-${String(m).padStart(2, "0")}`));
  const thisMonth = `/calendar?month=${monthParam(y, m)}`;
  const editing = eboard && edit ? monthEvents.find((e) => e.id === edit) : undefined;

  return (
    <>
      <PageHeader eyebrow="Calendar" title={title}>
        <div className="flex gap-2">
          <Link href={`/calendar?month=${monthParam(y, m - 1)}`} className="btn-secondary">
            ‹ Previous
          </Link>
          <Link href="/calendar" className="btn-secondary">
            Today
          </Link>
          <Link href={`/calendar?month=${monthParam(y, m + 1)}`} className="btn-secondary">
            Next ›
          </Link>
        </div>
      </PageHeader>

      <div className="flex flex-wrap gap-2">
        {(Object.keys(KIND_LABEL) as EventKind[]).map((k) => (
          <KindTag key={k} kind={k} />
        ))}
      </div>

      <section className="card overflow-x-auto">
        <div className="grid min-w-[640px] grid-cols-7 gap-1.5">
          {DOW.map((d) => (
            <div key={d} className="px-1.5 py-1 text-xs font-bold text-muted">
              {d}
            </div>
          ))}
          {Array.from({ length: cells }, (_, i) => {
            const day = i - lead + 1;
            const inMonth = day >= 1 && day <= days;
            const key = `${y}-${String(m).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
            const isToday = inMonth && key === today;
            return (
              <div
                key={i}
                className={`flex min-h-24 flex-col gap-1 rounded-lg p-1.5 ${
                  inMonth ? "bg-white" : "bg-canvas"
                } ${isToday ? "border-2 border-gold" : "border border-[#efeaf5]"}`}
              >
                {inMonth && <span className={`text-xs font-bold ${isToday ? "text-brand" : "text-muted"}`}>{day}</span>}
                {inMonth &&
                  (byDay.get(key) ?? []).map((e) => (
                    <span key={e.id} className={`rounded px-1.5 py-0.5 text-[11px] font-semibold leading-tight ${KIND_CLASS[e.kind]}`}>
                      {fmtDate(e.starts_at, { hour: "numeric", minute: "2-digit" })} {e.title}
                    </span>
                  ))}
              </div>
            );
          })}
        </div>
      </section>

      {eboard && (
        <div className="flex flex-wrap items-start gap-4">
          <section className="card flex-[1_1_320px]">
            <h2 className="section-title mb-3">{editing ? "Edit event" : "Add an event"}</h2>
            <AddEventForm
              event={
                editing && {
                  // (undefined when adding a new event)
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
            <h2 className="section-title mb-2">This month&apos;s events</h2>
            {monthEvents.length === 0 && <p className="text-sm text-muted">Nothing scheduled this month.</p>}
            <ul>
              {monthEvents.map((e) => (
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
                    <button className="min-h-9 rounded-lg border border-line px-3 text-sm font-semibold text-rose-ink hover:bg-rose-soft">
                      Delete
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
    </>
  );
}
