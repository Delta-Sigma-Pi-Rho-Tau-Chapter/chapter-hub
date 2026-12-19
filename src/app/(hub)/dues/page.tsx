import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { Loading, PageHeader, Tag } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { requireViewer } from "@/lib/session";
import { chargesForMember, getSettings } from "@/lib/data";
import { dayKey, fmtDate, fmtDueDate, fmtMoney } from "@/lib/time";
import { CopyButton } from "@/components/CopyButton";
import { payNote, payWays, venmoPayUrl } from "@/lib/payment";
import { claimPaid } from "./actions";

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
  const { zelle, venmo } = payWays(settings);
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
      {owed > 0 && <HowToPay zelle={zelle} venmo={venmo} />}
      <section className="card">
        <h2 className="section-title mb-2">Charges</h2>
        {charges.length === 0 && <p className="text-sm text-muted">No charges yet.</p>}
        <ul>
          {charges.map((c) => {
            const late = !c.paid && c.charge.due_date !== null && c.charge.due_date < today;
            return (
              <li key={c.id} className="flex flex-wrap items-center gap-3 border-t border-[#efeaf5] py-3">
                <div className="min-w-0 flex-[1_1_220px]">
                  <p className="font-semibold">{c.charge.title}</p>
                  <p className="text-sm text-muted">
                    {fmtMoney(c.charge.amount_cents)} · due {fmtDueDate(c.charge.due_date)}
                    {c.paid && c.paid_at && ` · paid ${fmtDate(c.paid_at, { month: "short", day: "numeric" })}`}
                  </p>
                  {!c.paid && !c.claimed_at && zelle && (
                    <p className="mt-0.5 text-sm text-muted">
                      Note: <span className="font-semibold text-ink">{payNote(c.charge.title, member.name)}</span>
                      {venmo && (
                        <>
                          {" · "}
                          <a
                            href={venmoPayUrl(venmo, c.charge.amount_cents, payNote(c.charge.title, member.name))}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-semibold text-brand underline"
                          >
                            or pay on Venmo
                          </a>
                        </>
                      )}
                    </p>
                  )}
                </div>
                {c.paid ? (
                  <Tag tone="blue">Paid</Tag>
                ) : c.claimed_at ? (
                  <Tag tone="purple">Waiting for VP of Finance</Tag>
                ) : late ? (
                  <Tag tone="red">Overdue</Tag>
                ) : (
                  <Tag tone="gold">Unpaid</Tag>
                )}
                {!c.paid && (
                  <div className="flex w-full flex-wrap gap-2 sm:w-auto">
                    {!c.claimed_at && zelle && (
                      <>
                        <CopyButton
                          text={(c.charge.amount_cents / 100).toFixed(2)}
                          label={`Copy ${fmtMoney(c.charge.amount_cents)}`}
                          className="btn-secondary min-h-9 text-sm"
                        />
                        <CopyButton text={payNote(c.charge.title, member.name)} label="Copy note" className="btn-secondary min-h-9 text-sm" />
                      </>
                    )}
                    {!c.claimed_at && !zelle && venmo && (
                      <a
                        href={venmoPayUrl(venmo, c.charge.amount_cents, payNote(c.charge.title, member.name))}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-primary min-h-9 text-sm"
                      >
                        Pay {fmtMoney(c.charge.amount_cents)} on Venmo
                      </a>
                    )}
                    <form action={claimPaid}>
                      <input type="hidden" name="id" value={c.id} />
                      {c.claimed_at && <input type="hidden" name="undo" value="1" />}
                      <SubmitButton variant={zelle && !c.claimed_at ? "primary" : undefined} pendingLabel="Saving…">{c.claimed_at ? "Undo \"I paid\"" : "I paid"}</SubmitButton>
                    </form>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </section>
      <Link href="/reimbursements" className="card flex items-center gap-3 hover:border-brand">
        <div className="min-w-0 flex-1">
          <h2 className="section-title">Bought something for the chapter?</h2>
          <p className="mt-1 text-sm text-muted">Send the receipt and get paid back.</p>
        </div>
        <span aria-hidden="true" className="text-xl text-brand">›</span>
      </Link>
    </>
  );
}

function HowToPay({ zelle, venmo }: ReturnType<typeof payWays>) {
  if (!zelle && !venmo) {
    return (
      <section className="card">
        <h2 className="section-title">How to pay</h2>
        <p className="mt-1 text-sm text-muted">Ask the VP of Finance how to pay.</p>
      </section>
    );
  }
  if (!zelle) {
    const handle = venmo ?? "";
    return (
      <section className="card flex flex-wrap items-center gap-4">
        <div className="min-w-0 flex-[1_1_220px]">
          <h2 className="section-title">How to pay</h2>
          <p className="mt-1 text-sm leading-relaxed text-muted">
            Tap <span className="font-semibold">Pay on Venmo</span> next to a charge: Venmo opens with
            <span className="font-bold text-brand"> @{handle}</span>, the amount and a note already filled in. After you send it,
            come back and tap <span className="font-semibold">I paid</span> so the VP of Finance knows to check.
          </p>
        </div>
        <a href={`https://venmo.com/u/${encodeURIComponent(handle)}`} target="_blank" rel="noopener noreferrer" className="btn-primary">
          Open Venmo
        </a>
      </section>
    );
  }
  return (
    <section className="card flex flex-col gap-3">
      <h2 className="section-title">How to pay: Zelle</h2>
      <div className="flex flex-wrap items-center gap-3 rounded-lg bg-brand-soft px-4 py-3">
        <div className="min-w-0 flex-[1_1_200px]">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">Send to</p>
          <p className="break-all text-lg font-extrabold text-brand">{zelle.to}</p>
          {zelle.name && (
            <p className="text-sm text-muted">
              Your bank should show <span className="font-semibold text-ink">{zelle.name}</span>. If it shows another name, don&apos;t send.
            </p>
          )}
        </div>
        <CopyButton text={zelle.to} label="Copy" />
      </div>
      <ol className="list-decimal space-y-1 pl-5 text-sm leading-relaxed text-muted">
        <li>Open your bank&apos;s app and go to <span className="font-semibold text-ink">Zelle</span> (or the Zelle app).</li>
        <li>Send to the email or phone above.</li>
        <li>Enter the amount and paste the note shown under the charge, so the VP of Finance can match it.</li>
        <li>
          Come back here and tap <span className="font-semibold text-ink">I paid</span>.
        </li>
      </ol>
      {venmo && (
        <p className="text-sm text-muted">
          No Zelle? Pay on Venmo instead:{" "}
          <a href={`https://venmo.com/u/${encodeURIComponent(venmo)}`} target="_blank" rel="noopener noreferrer" className="font-semibold text-brand underline">
            @{venmo}
          </a>
          .
        </p>
      )}
    </section>
  );
}
