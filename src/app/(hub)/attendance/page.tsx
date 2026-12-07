import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { SubmitButton } from "@/components/SubmitButton";
import { ExcuseStatusTag, KindTag, Loading, PageHeader, StatusTag, Tag } from "@/components/ui";
import { requireViewer } from "@/lib/session";
import {
  attendanceForMember,
  attendanceSummary,
  excusableEvents,
  excusesForMember,
  getSettings,
  listRecentEvents,
  semesterStartIso,
} from "@/lib/data";
import { fmtDate, fmtDueDate, fmtWhen, isPast } from "@/lib/time";
import { withdrawExcuse } from "./actions";
import { ExcuseForm } from "./ExcuseForm";

export const metadata: Metadata = { title: "Attendance" };

export default function AttendancePage() {
  return (
    <Suspense fallback={<Loading label="Loading attendance…" />}>
      <Attendance />
    </Suspense>
  );
}

async function Attendance() {
  const { member, eboard } = await requireViewer();
  const settings = await getSettings();
  const [summary, mine, events, excusable, excuses] = await Promise.all([
    attendanceSummary(member.id, semesterStartIso(settings)),
    attendanceForMember(member.id),
    listRecentEvents(25),
    excusableEvents(),
    excusesForMember(member.id),
  ]);
  const asked = new Set(excuses.map((x) => x.event_id));
  const canAsk = excusable
    .filter((e) => !asked.has(e.id) && mine.get(e.id) !== "present" && mine.get(e.id) !== "excused")
    .map((e) => ({ id: e.id, label: `${e.title} · ${fmtWhen(e.starts_at)}` }));

  return (
    <>
      <PageHeader eyebrow="Attendance" title="Your attendance" />
      <div className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-4">
        <div className="card">
          <p className="text-sm font-semibold text-muted">Attendance rate</p>
          <p
            className={`mt-1.5 text-3xl font-extrabold ${
              summary.rate !== null && summary.rate < settings.attendance_min_pct ? "text-rose" : "text-brand"
            }`}
          >
            {summary.rate === null ? "—" : `${summary.rate}%`}
          </p>
          <p className="mt-1 text-sm text-muted">
            Requirement: {settings.attendance_min_pct}% of required events
            {settings.semester_start ? ` since ${fmtDueDate(settings.semester_start)}` : " (last 6 months)"}
          </p>
        </div>
        <div className="card">
          <p className="text-sm font-semibold text-muted">Present</p>
          <p className="mt-1.5 text-3xl font-extrabold text-navy">
            {summary.present} <span className="text-base text-muted">of {summary.counted}</span>
          </p>
          <p className="mt-1 text-sm text-muted">{summary.excused} excused (not counted)</p>
        </div>
      </div>
      <div className="flex flex-wrap items-start gap-4">
        <section className="card flex-[1_1_300px]">
          <h2 className="section-title mb-1">Can&apos;t make it?</h2>
          <p className="mb-3 text-sm text-muted">
            Ask before a required event (or within a week after, for emergencies). If the E-board approves, you&apos;re marked excused
            and it doesn&apos;t count against you.
          </p>
          <ExcuseForm events={canAsk} />
        </section>
        <section className="card min-w-0 flex-[2_1_380px]">
          <h2 className="section-title mb-2">Your excuse requests</h2>
          {excuses.length === 0 && <p className="text-sm text-muted">You haven&apos;t asked for any.</p>}
          <ul>
            {excuses.map((x) => (
              <li key={x.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-[#efeaf5] py-2.5 first:border-t-0">
                <div className="min-w-0 flex-[1_1_220px]">
                  <p className="text-sm font-semibold">
                    {x.event?.title ?? "Deleted event"}
                    {x.event && (
                      <span className="font-normal text-muted"> · {fmtDate(x.event.starts_at, { month: "short", day: "numeric" })}</span>
                    )}
                  </p>
                  <p className="text-sm text-muted">{x.reason}</p>
                </div>
                <ExcuseStatusTag status={x.status} />
                {x.status === "pending" && (
                  <form action={withdrawExcuse}>
                    <input type="hidden" name="id" value={x.id} />
                    <SubmitButton variant="danger" pendingLabel="Removing…" confirm="Take back this excuse request?">
                      Take back
                    </SubmitButton>
                  </form>
                )}
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="card">
        <h2 className="section-title mb-2">Recent events</h2>
        {events.length === 0 && <p className="text-sm text-muted">No events yet.</p>}
        <ul>
          {events.map((e) => {
            const past = isPast(e.starts_at);
            return (
              <li key={e.id} className="flex flex-wrap items-center gap-3 border-t border-[#efeaf5] py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold">{e.title}</p>
                  <p className="text-sm text-muted">{fmtWhen(e.starts_at)}</p>
                </div>
                <KindTag kind={e.kind} />
                {e.attendance_required ? (
                  past || mine.has(e.id) ? (
                    <StatusTag status={mine.get(e.id) ?? (past ? "absent" : undefined)} />
                  ) : (
                    <Tag tone="purple">Required</Tag>
                  )
                ) : (
                  mine.get(e.id) === "present" && <StatusTag status="present" />
                )}
                {eboard && (
                  <Link href={`/eboard/attendance/${e.id}`} className="btn-secondary min-h-9 text-xs">
                    Take attendance
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
        {!eboard && (
          <p className="mt-3 text-sm text-muted">
            Think something&apos;s wrong? Ask the VP of Chapter Operations. E-board members can fix attendance after unlocking the E-board tab.
          </p>
        )}
      </section>
    </>
  );
}
