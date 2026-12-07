import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { Loading, PageHeader, Tag } from "@/components/ui";
import { requireAccess } from "@/lib/session";
import { getSemesterReport, getSettings, listSemesterReports } from "@/lib/data";
import { fmtDate, fmtDueDate, fmtMoney } from "@/lib/time";
import type { SnapshotRow } from "./actions";
import { RolloverForm } from "./RolloverForm";

export const metadata: Metadata = { title: "Semesters" };

type Props = { searchParams: Promise<{ report?: string; started?: string }> };

export default function SemesterPage({ searchParams }: Props) {
  return (
    <Suspense fallback={<Loading />}>
      <Semester searchParams={searchParams} />
    </Suspense>
  );
}

async function Semester({ searchParams }: Props) {
  await requireAccess("standing");
  const { report: reportId, started } = await searchParams;
  const [settings, reports, report] = await Promise.all([
    getSettings(),
    listSemesterReports(),
    reportId ? getSemesterReport(reportId) : Promise.resolve(null),
  ]);

  if (report) {
    const rows = (report.standing as SnapshotRow[]).toSorted((a, b) => b.warnings.length - a.warnings.length || a.name.localeCompare(b.name));
    return (
      <>
        <PageHeader eyebrow="Saved semester" title={report.semester_name}>
          <Link href="/eboard/semester" className="btn-secondary">
            All semesters
          </Link>
        </PageHeader>
        <p className="-mt-3 text-sm text-muted">
          {report.starts_on ? `${fmtDueDate(report.starts_on)} – ${fmtDueDate(report.ends_on)} · ` : ""}saved{" "}
          {fmtDate(report.created_at, { month: "short", day: "numeric", year: "numeric" })} · {rows.length} brothers
        </p>
        <section className="card overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="text-xs uppercase tracking-wide text-muted">
              <tr>
                <th className="py-2 pr-3 font-semibold">Brother</th>
                <th className="py-2 pr-3 font-semibold">Attendance</th>
                <th className="py-2 pr-3 font-semibold">Hours</th>
                <th className="py-2 pr-3 font-semibold">Owed</th>
                <th className="py-2 font-semibold">Warnings</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.name} className="border-t border-[#efeaf5] align-top">
                  <td className="py-2.5 pr-3 font-semibold">
                    {r.name}
                    {r.position && <span className="block text-xs font-normal text-muted">{r.position}</span>}
                  </td>
                  <td className="py-2.5 pr-3">
                    {r.attendance.rate === null ? "—" : `${r.attendance.rate}%`}
                    <span className="block text-xs text-muted">
                      {r.attendance.present}/{r.attendance.counted}
                    </span>
                  </td>
                  <td className="py-2.5 pr-3">{r.hours}</td>
                  <td className="py-2.5 pr-3">{r.owed_cents ? fmtMoney(r.owed_cents) : "—"}</td>
                  <td className="py-2.5 text-xs text-rose-ink">{r.warnings.join(" ") || <Tag tone="blue">Good standing</Tag>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </>
    );
  }

  return (
    <>
      <PageHeader eyebrow="E-board" title="Semesters" />
      {started && (
        <p role="status" className="rounded-xl bg-navy-soft px-4 py-3 text-sm font-semibold text-navy">
          {settings.semester_name} has started. Last semester&apos;s standing is saved below.
        </p>
      )}
      <div className="flex flex-wrap items-start gap-4">
        <section className="card flex flex-[2_1_420px] flex-col gap-3">
          <div>
            <h2 className="section-title">Start the next semester</h2>
            <p className="mt-1 text-sm text-muted">
              Now: <span className="font-semibold text-brand">{settings.semester_name}</span>
              {settings.semester_start && ` (${fmtDueDate(settings.semester_start)} – ${fmtDueDate(settings.semester_end)})`}. This
              saves everyone&apos;s attendance, hours and dues as they stand, then switches the hub to the new dates.
            </p>
          </div>
          <RolloverForm current={settings.semester_name} />
        </section>
        <section className="card flex-[1_1_280px]">
          <h2 className="section-title mb-2">Past semesters</h2>
          {reports.length === 0 && <p className="text-sm text-muted">None saved yet.</p>}
          <ul>
            {reports.map((r) => (
              <li key={r.id} className="border-t border-[#efeaf5] py-2.5 first:border-t-0">
                <Link href={`/eboard/semester?report=${r.id}`} className="font-semibold text-brand hover:underline">
                  {r.semester_name}
                </Link>
                <p className="text-sm text-muted">saved {fmtDate(r.created_at, { month: "short", day: "numeric", year: "numeric" })}</p>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
