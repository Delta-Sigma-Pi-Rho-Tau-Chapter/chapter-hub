import type { Metadata } from "next";
import { SubmitButton } from "@/components/SubmitButton";
import { Suspense } from "react";
import Link from "next/link";
import { HoursStatusTag, Loading, PageHeader } from "@/components/ui";
import { requireViewer } from "@/lib/session";
import { getSettings, hoursForMember, totalHours } from "@/lib/data";
import { dayKey, fmtDueDate } from "@/lib/time";
import { deleteHours } from "./actions";
import { LogHoursForm } from "./LogHoursForm";

export const metadata: Metadata = { title: "Volunteer hours" };

export default function HoursPage() {
  return (
    <Suspense fallback={<Loading label="Loading your hours…" />}>
      <Hours />
    </Suspense>
  );
}

async function Hours() {
  const { member, can } = await requireViewer();
  const [settings, entries] = await Promise.all([getSettings(), hoursForMember(member.id)]);
  const totals = totalHours(entries, settings.semester_start);
  const need = settings.service_hours_required;
  const pct = need > 0 ? Math.min(100, Math.round((totals.approved / need) * 100)) : 100;
  const due = settings.service_hours_due ?? settings.semester_end;
  const today = dayKey(new Date());

  return (
    <>
      <PageHeader eyebrow="Volunteer hours" title="Your volunteer hours">
        {can.hours && (
          <Link href="/eboard/hours" className="btn-secondary">
            Approve hours
          </Link>
        )}
      </PageHeader>
      <section className="card">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="text-sm font-semibold text-muted">{settings.semester_name}</p>
            <p className="mt-1 text-3xl font-extrabold text-brand">
              {totals.approved} <span className="text-base font-semibold text-muted">of {need} hours</span>
            </p>
          </div>
          <p className="text-sm text-muted">
            {due ? `Due ${fmtDueDate(due)}` : "Due by the end of the semester"}
            {totals.pending > 0 && ` · ${totals.pending} waiting for approval`}
          </p>
        </div>
        <div className="mt-3 h-3 overflow-hidden rounded-full bg-brand-soft" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Volunteer hours progress">
          <div className={`h-full rounded-full ${pct >= 100 ? "bg-navy" : "bg-gold"}`} style={{ width: `${pct}%` }} />
        </div>
        {pct >= 100 && need > 0 && <p className="mt-2 text-sm font-semibold text-navy">Requirement met. Thank you!</p>}
      </section>

      <div className="flex flex-wrap items-start gap-4">
        <section className="card flex-[1_1_300px]">
          <h2 className="section-title mb-3">Log hours</h2>
          <LogHoursForm today={today} />
          {settings.hours_need_approval && (
            <p className="mt-3 text-sm text-muted">The E-board approves hours before they count toward your total.</p>
          )}
        </section>
        <section className="card min-w-0 flex-[2_1_420px]">
          <h2 className="section-title mb-2">Your history</h2>
          {entries.length === 0 && <p className="text-sm text-muted">Nothing logged yet.</p>}
          <ul>
            {entries.map((e) => (
              <li key={e.id} className="flex flex-wrap items-center gap-3 border-t border-[#efeaf5] py-2.5">
                <div className="min-w-0 flex-[1_1_220px]">
                  <p className="text-sm font-semibold">
                    {e.organization} · {e.hours} {e.hours === 1 ? "hour" : "hours"}
                  </p>
                  <p className="text-sm text-muted">
                    {fmtDueDate(e.served_on)}
                    {e.description && ` · ${e.description}`}
                  </p>
                </div>
                <HoursStatusTag status={e.status} />
                {e.status === "pending" && (
                  <form action={deleteHours}>
                    <input type="hidden" name="id" value={e.id} />
                    <SubmitButton variant="danger" pendingLabel="Removing…" confirm="Remove this entry?">
                      Remove
                    </SubmitButton>
                  </form>
                )}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
