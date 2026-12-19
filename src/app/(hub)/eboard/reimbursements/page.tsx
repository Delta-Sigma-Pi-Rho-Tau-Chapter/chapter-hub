import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { ReimbursementStatusTag } from "@/components/ReimbursementStatusTag";
import { SubmitButton } from "@/components/SubmitButton";
import { Loading, PageHeader, Tag } from "@/components/ui";
import { requireAccess } from "@/lib/session";
import { listMembers, listReimbursements, type Reimbursement } from "@/lib/data";
import { fmtDate, fmtDueDate, fmtMoney } from "@/lib/time";
import { reviewReimbursement } from "../../reimbursements/actions";

export const metadata: Metadata = { title: "Reimbursements" };

export default function EboardReimbursementsPage() {
  return (
    <Suspense fallback={<Loading />}>
      <EboardReimbursements />
    </Suspense>
  );
}

async function EboardReimbursements() {
  await requireAccess("dues");
  const [open, done, members] = await Promise.all([listReimbursements(true), listReimbursements(false), listMembers({ includeInactive: true })]);
  const names = new Map(members.map((m) => [m.id, m.name]));
  const pending = open.filter((r) => r.status === "pending");
  const approved = open.filter((r) => r.status === "approved");
  const owedBack = approved.reduce((s, r) => s + r.amount_cents, 0);

  return (
    <>
      <PageHeader eyebrow="E-board" title="Reimbursements">
        <Tag tone={pending.length ? "gold" : "gray"}>{pending.length} to review</Tag>
      </PageHeader>
      <section className="card">
        <h2 className="section-title mb-2">To review</h2>
        {pending.length === 0 && <p className="text-sm text-muted">Nothing waiting.</p>}
        <ul>
          {pending.map((r) => (
            <Row key={r.id} r={r} name={names.get(r.member_id)}>
              <form action={reviewReimbursement} className="flex flex-wrap items-center gap-2">
                <input type="hidden" name="id" value={r.id} />
                <input name="note" maxLength={300} className="field min-h-9 w-44 text-sm" placeholder="Note (optional)" aria-label="Note" />
                <SubmitButton name="status" value="approved" variant="primary" pendingLabel="Saving…">
                  Approve
                </SubmitButton>
                <SubmitButton name="status" value="denied" variant="danger" pendingLabel="Saving…">
                  Deny
                </SubmitButton>
              </form>
            </Row>
          ))}
        </ul>
      </section>
      <section className="card">
        <h2 className="section-title mb-1">Approved, not paid yet</h2>
        <p className="mb-2 text-sm text-muted">{approved.length ? `${fmtMoney(owedBack)} to pay back. Send it on Zelle or Venmo, then mark it paid.` : "Nothing to pay right now."}</p>
        <ul>
          {approved.map((r) => (
            <Row key={r.id} r={r} name={names.get(r.member_id)}>
              <Review id={r.id} status="paid" variant="primary">
                Mark paid
              </Review>
              <Review id={r.id} status="pending" variant="plain">
                Undo
              </Review>
            </Row>
          ))}
        </ul>
      </section>
      <section className="card">
        <h2 className="section-title mb-2">Finished</h2>
        {done.length === 0 && <p className="text-sm text-muted">Nothing yet.</p>}
        <ul>
          {done.map((r) => (
            <Row key={r.id} r={r} name={names.get(r.member_id)}>
              <ReimbursementStatusTag status={r.status} />
              <Review id={r.id} status={r.status === "paid" ? "approved" : "pending"} variant="plain">
                Undo
              </Review>
            </Row>
          ))}
        </ul>
      </section>
    </>
  );
}

function Row({ r, name, children }: { r: Reimbursement; name?: string; children: ReactNode }) {
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-[#efeaf5] py-2.5 first:border-t-0">
      <div className="min-w-0 flex-[1_1_260px]">
        <p className="text-sm font-semibold">
          {name ?? "Former brother"} · {fmtMoney(r.amount_cents)}
        </p>
        <p className="text-sm text-muted">
          {r.description} · bought {fmtDueDate(r.spent_on)} · asked {fmtDate(r.created_at, { month: "short", day: "numeric" })}
          {r.receipt_path && (
            <>
              {" · "}
              <a href={`/reimbursements/receipt/${r.id}`} target="_blank" rel="noopener noreferrer" className="font-semibold text-navy">
                View receipt
              </a>
            </>
          )}
          {r.review_note && ` · “${r.review_note}”`}
        </p>
      </div>
      {children}
    </li>
  );
}

function Review({ id, status, variant, children }: { id: string; status: string; variant: "primary" | "plain"; children: ReactNode }) {
  return (
    <form action={reviewReimbursement}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="status" value={status} />
      <SubmitButton variant={variant} pendingLabel="Saving…">
        {children}
      </SubmitButton>
    </form>
  );
}
