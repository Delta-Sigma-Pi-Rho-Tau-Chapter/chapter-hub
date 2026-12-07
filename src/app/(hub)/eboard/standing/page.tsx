import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { Loading, PageHeader, Tag } from "@/components/ui";
import { requireAccess } from "@/lib/session";
import { getSettings, listMembers } from "@/lib/data";
import { chapterStanding } from "@/lib/standing";
import { fmtDueDate, fmtMoney } from "@/lib/time";

export const metadata: Metadata = { title: "Standing" };

type Props = { searchParams: Promise<{ show?: string }> };

export default function StandingPage({ searchParams }: Props) {
  return (
    <Suspense fallback={<Loading label="Adding up everyone's standing…" />}>
      <Standing searchParams={searchParams} />
    </Suspense>
  );
}

async function Standing({ searchParams }: Props) {
  await requireAccess("standing");
  const { show } = await searchParams;
  const [settings, members] = await Promise.all([getSettings(), listMembers()]);
  const standing = await chapterStanding(
    members.map((m) => m.id),
    settings,
  );

  const rows = members.map((m) => {
    const s = standing.get(m.id)!;
    const lowAttendance = s.attendance.rate !== null && s.attendance.counted >= 2 && s.attendance.rate < settings.attendance_min_pct;
    const lowHours = settings.service_hours_required > 0 && s.hours.approved < settings.service_hours_required;
    const warnings = s.alerts.filter((a) => a.level === "warning").length;
    return { m, s, lowAttendance, lowHours, overdue: s.overdue.length > 0, warnings };
  });
  rows.sort((a, b) => b.warnings - a.warnings || a.m.name.localeCompare(b.m.name));
  const behind = rows.filter((r) => r.warnings > 0);
  const shown = show === "all" ? rows : behind;
  const due = settings.service_hours_due ?? settings.semester_end;

  return (
    <>
      <PageHeader eyebrow="E-board" title="Standing">
        <Link href="/eboard/settings" className="btn-secondary">
          Change requirements
        </Link>
      </PageHeader>
      <p className="-mt-3 text-sm text-muted">
        {settings.semester_name}
        {settings.semester_start ? ` since ${fmtDueDate(settings.semester_start)}` : " (last 6 months; set semester dates in Chapter settings)"} · need{" "}
        {settings.attendance_min_pct}% attendance and {settings.service_hours_required} volunteer hours
        {due ? ` by ${fmtDueDate(due)}` : ""}.
      </p>

      <div className="grid grid-cols-[repeat(auto-fit,minmax(170px,1fr))] gap-4">
        <Stat label="Need attention" value={behind.length} tone={behind.length ? "text-rose" : "text-navy"} />
        <Stat label="Below attendance" value={rows.filter((r) => r.lowAttendance).length} />
        <Stat label="Overdue dues" value={rows.filter((r) => r.overdue).length} />
        <Stat label="Hours not done yet" value={rows.filter((r) => r.lowHours).length} />
      </div>

      <section className="card overflow-x-auto">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 className="section-title flex-1">{show === "all" ? "Every brother" : "Brothers with a warning"}</h2>
          <Link href={show === "all" ? "/eboard/standing" : "/eboard/standing?show=all"} className="text-sm font-semibold text-navy">
            {show === "all" ? "Show only warnings" : `Show all ${rows.length}`}
          </Link>
        </div>
        {shown.length === 0 ? (
          <p className="text-sm text-muted">Nobody has a warning right now. 🎉</p>
        ) : (
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="text-xs uppercase tracking-wide text-muted">
              <tr>
                <th className="py-2 pr-3 font-semibold">Brother</th>
                <th className="py-2 pr-3 font-semibold">Attendance</th>
                <th className="py-2 pr-3 font-semibold">Volunteer hours</th>
                <th className="py-2 pr-3 font-semibold">Owes</th>
                <th className="py-2 font-semibold">Warnings</th>
              </tr>
            </thead>
            <tbody>
              {shown.map(({ m, s, lowAttendance, lowHours, overdue }) => (
                <tr key={m.id} className="border-t border-[#efeaf5] align-top">
                  <td className="py-2.5 pr-3 font-semibold">{m.name}</td>
                  <td className={`py-2.5 pr-3 ${lowAttendance ? "font-bold text-rose-ink" : ""}`}>
                    {s.attendance.rate === null ? "—" : `${s.attendance.rate}%`}
                    <span className="block text-xs font-normal text-muted">
                      {s.attendance.present}/{s.attendance.counted}
                      {s.attendance.excused ? ` · ${s.attendance.excused} excused` : ""}
                    </span>
                  </td>
                  <td className={`py-2.5 pr-3 ${lowHours ? "text-gold-ink" : "text-navy"}`}>
                    {s.hours.approved} / {settings.service_hours_required}
                    {s.hours.pending > 0 && <span className="block text-xs text-muted">{s.hours.pending} pending</span>}
                  </td>
                  <td className={`py-2.5 pr-3 ${overdue ? "font-bold text-rose-ink" : ""}`}>
                    {s.owedCents ? fmtMoney(s.owedCents) : "—"}
                    {overdue && <span className="block text-xs font-normal">overdue</span>}
                  </td>
                  <td className="py-2.5">
                    <div className="flex flex-wrap gap-1.5">
                      {s.alerts.filter((a) => a.level === "warning").length === 0 && <Tag tone="blue">Good standing</Tag>}
                      {lowAttendance && <Tag tone="red">Attendance</Tag>}
                      {overdue && <Tag tone="red">Dues</Tag>}
                      {s.alerts.some((a) => a.level === "warning" && a.href === "/hours") && <Tag tone="red">Hours</Tag>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
      <p className="text-sm text-muted">
        Brothers see these same warnings on their own dashboard. Hours become a warning in the last 3 weeks before they&apos;re due;
        attendance warnings start after 2 required events.
      </p>
    </>
  );
}

function Stat({ label, value, tone = "text-brand" }: { label: string; value: number; tone?: string }) {
  return (
    <div className="card">
      <p className="text-sm font-semibold text-muted">{label}</p>
      <p className={`mt-1 text-3xl font-extrabold ${tone}`}>{value}</p>
    </div>
  );
}
