import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading, PageHeader, Tag } from "@/components/ui";
import { requireViewer } from "@/lib/session";
import { chargesForMember, getSettings } from "@/lib/data";
import { dayKey, fmtDate, fmtDueDate, fmtMoney } from "@/lib/time";

export const metadata: Metadata = { title: "Dues" };

export default function DuesPage() {
  return (
    <Suspense fallback={<Loading label="Loading your dues…" />}>
      <Dues />
    </Suspense>
  );
}

async function Dues() {
  const { member } = await requireViewer();
  const [charges, settings] = await Promise.all([chargesForMember(member.id), getSettings()]);
  const venmo = { handle: settings.venmo_handle, url: `https://venmo.com/u/${encodeURIComponent(settings.venmo_handle)}` };
  const owed = charges.filter((c) => !c.paid).reduce((s, c) => s + c.charge.amount_cents, 0);
  const paidTotal = charges.filter((c) => c.paid).reduce((s, c) => s + c.charge.amount_cents, 0);
  const today = dayKey(new Date());

  return (
    <>
      <PageHeader eyebrow="Dues" title="Your dues" />
      <div className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-4">
        <div className="card">
          <p className="text-sm font-semibold text-muted">You owe</p>
          <p className={`mt-1.5 text-3xl font-extrabold ${owed > 0 ? "text-rose" : "text-navy"}`}>{fmtMoney(owed)}</p>
        </div>
        <div className="card">
          <p className="text-sm font-semibold text-muted">Paid so far</p>
          <p className="mt-1.5 text-3xl font-extrabold text-navy">{fmtMoney(paidTotal)}</p>
        </div>
      </div>
      <section className="card">
        <h2 className="section-title mb-2">Charges</h2>
        {charges.length === 0 && <p className="text-sm text-muted">No charges yet.</p>}
        <ul>
          {charges.map((c) => {
            const late = !c.paid && c.charge.due_date !== null && c.charge.due_date < today;
            return (
              <li key={c.id} className="flex flex-wrap items-center gap-3 border-t border-[#efeaf5] py-3">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{c.charge.title}</p>
                  <p className="text-sm text-muted">
                    {fmtMoney(c.charge.amount_cents)} · due {fmtDueDate(c.charge.due_date)}
                    {c.paid && c.paid_at && ` · paid ${fmtDate(c.paid_at, { month: "short", day: "numeric" })}`}
                  </p>
                </div>
                {c.paid ? <Tag tone="blue">Paid</Tag> : late ? <Tag tone="red">Overdue</Tag> : <Tag tone="gold">Unpaid</Tag>}
              </li>
            );
          })}
        </ul>
      </section>
      <section className="card flex flex-wrap items-center gap-4">
        <div className="min-w-0 flex-1">
          <h2 className="section-title">How to pay</h2>
          <p className="mt-1 text-sm leading-relaxed text-muted">
            Send chapter payments on Venmo to <span className="font-bold text-brand">@{venmo.handle}</span>. Put the
            charge name in the note (for example &ldquo;National dues&rdquo;). The VP of Finance marks it paid here,
            usually within a few days.
          </p>
        </div>
        <a href={venmo.url} target="_blank" rel="noopener noreferrer" className="btn-primary">
          Open Venmo
        </a>
      </section>
    </>
  );
}
