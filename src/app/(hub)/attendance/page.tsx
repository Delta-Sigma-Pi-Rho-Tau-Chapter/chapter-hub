import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { KindTag, Loading, PageHeader, StatusTag, Tag } from "@/components/ui";
import { requireViewer } from "@/lib/session";
import { attendanceForMember, attendanceSummary, getSettings, listRecentEvents, semesterStartIso } from "@/lib/data";
import { fmtDueDate, fmtWhen, isPast } from "@/lib/time";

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
  const [summary, mine, events] = await Promise.all([
    attendanceSummary(member.id, semesterStartIso(settings)),
    attendanceForMember(member.id),
    listRecentEvents(25),
  ]);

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
