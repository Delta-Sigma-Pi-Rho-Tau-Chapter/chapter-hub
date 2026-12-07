import { Suspense } from "react";
import Link from "next/link";
import { Gallery } from "@/components/Gallery";
import { KindTag, Loading, PageHeader } from "@/components/ui";
import { galleryPhotos } from "@/config/gallery";
import { requireViewer } from "@/lib/session";
import { attendanceSummary, chargesForMember, listUpcomingEvents } from "@/lib/data";
import { fmtDate, fmtDueDate, fmtMoney, fmtWhen } from "@/lib/time";

export default function DashboardPage() {
  return (
    <>
      <Gallery photos={galleryPhotos} />
      <Suspense fallback={<Loading label="Loading your dashboard…" />}>
        <Dashboard />
      </Suspense>
    </>
  );
}

async function Dashboard() {
  const { member } = await requireViewer();
  const [charges, attendance, upcoming] = await Promise.all([
    chargesForMember(member.id),
    attendanceSummary(member.id),
    listUpcomingEvents(6),
  ]);
  const unpaid = charges.filter((c) => !c.paid);
  const owed = unpaid.reduce((sum, c) => sum + c.charge.amount_cents, 0);
  const nextDue = unpaid.find((c) => c.charge.due_date)?.charge.due_date ?? null;
  const next = upcoming[0];

  return (
    <>
      <PageHeader eyebrow="Rho Tau" title={`Welcome back, ${member.name.split(" ")[0]}`} />
      <div className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-4">
        <Link href="/dues" className="card hover:border-brand">
          <p className="text-sm font-semibold text-muted">Your balance</p>
          <p className={`mt-1.5 text-3xl font-extrabold ${owed > 0 ? "text-rose" : "text-navy"}`}>{fmtMoney(owed)}</p>
          <p className="mt-1 text-sm text-muted">
            {owed === 0 ? "You're all paid up" : `${unpaid.length} unpaid · next due ${fmtDueDate(nextDue)}`}
          </p>
        </Link>
        <Link href="/attendance" className="card hover:border-brand">
          <p className="text-sm font-semibold text-muted">Chapter attendance</p>
          <p className="mt-1.5 text-3xl font-extrabold text-brand">
            {attendance.rate === null ? "—" : `${attendance.rate}%`}
          </p>
          <p className="mt-1 text-sm text-muted">
            {attendance.counted === 0
              ? "No required events yet"
              : `${attendance.present} of ${attendance.counted} required events`}
            {attendance.excused > 0 && ` · ${attendance.excused} excused`}
          </p>
        </Link>
        <div className="rounded-xl bg-brand p-5 text-white">
          <p className="text-sm font-semibold text-[#d9ccea]">Next up</p>
          {next ? (
            <>
              <p className="mt-1.5 text-xl font-bold">{next.title}</p>
              <p className="mt-1 text-sm text-[#d9ccea]">{fmtWhen(next.starts_at)}</p>
            </>
          ) : (
            <p className="mt-1.5 text-lg font-bold">Nothing scheduled</p>
          )}
        </div>
      </div>
      <section className="card">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="section-title">Upcoming events</h2>
          <Link href="/calendar" className="text-sm font-semibold text-navy">
            Full calendar
          </Link>
        </div>
        {upcoming.length === 0 && <p className="py-3 text-sm text-muted">No upcoming events.</p>}
        <ul>
          {upcoming.map((e) => (
            <li key={e.id} className="flex items-center gap-4 border-t border-[#efeaf5] py-2.5">
              <div className="w-12 shrink-0 text-center">
                <p className="text-[11px] font-bold uppercase text-muted">{fmtDate(e.starts_at, { month: "short" })}</p>
                <p className="text-xl font-extrabold text-brand">{fmtDate(e.starts_at, { day: "numeric" })}</p>
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">{e.title}</p>
                <p className="text-sm text-muted">
                  {fmtWhen(e.starts_at)}
                  {e.location && ` · ${e.location}`}
                </p>
              </div>
              <KindTag kind={e.kind} />
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
