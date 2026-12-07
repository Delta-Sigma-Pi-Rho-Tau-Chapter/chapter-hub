import type { Metadata } from "next";
import { Suspense } from "react";
import { ReimbursementStatusTag } from "@/components/ReimbursementStatusTag";
import { SubmitButton } from "@/components/SubmitButton";
import { Loading, PageHeader } from "@/components/ui";
import { requireViewer } from "@/lib/session";
import { reimbursementsForMember } from "@/lib/data";
import { dayKey, fmtDueDate, fmtMoney } from "@/lib/time";
import { withdrawReimbursement } from "./actions";
import { ReimbursementForm } from "./ReimbursementForm";

export const metadata: Metadata = { title: "Reimbursements" };

export default function ReimbursementsPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Reimbursements />
    </Suspense>
  );
}

async function Reimbursements() {
  const { member } = await requireViewer();
  const mine = await reimbursementsForMember(member.id);
  return (
    <>
      <PageHeader eyebrow="Dues" title="Get paid back" />
      <div className="flex flex-wrap items-start gap-4">
        <section className="card flex-[1_1_300px]">
          <h2 className="section-title mb-1">New request</h2>
          <p className="mb-3 text-sm text-muted">
            Bought something for the chapter? Send the receipt and the VP of Finance pays you back, usually on Venmo.
          </p>
          <ReimbursementForm today={dayKey(new Date())} />
        </section>
        <section className="card min-w-0 flex-[2_1_380px]">
          <h2 className="section-title mb-2">Your requests</h2>
          {mine.length === 0 && <p className="text-sm text-muted">None yet.</p>}
          <ul>
            {mine.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-[#efeaf5] py-2.5 first:border-t-0">
                <div className="min-w-0 flex-[1_1_220px]">
                  <p className="text-sm font-semibold">
                    {fmtMoney(r.amount_cents)} · {r.description}
                  </p>
                  <p className="text-sm text-muted">
                    Bought {fmtDueDate(r.spent_on)}
                    {r.receipt_path && (
                      <>
                        {" · "}
                        <a href={`/reimbursements/receipt/${r.id}`} target="_blank" rel="noopener noreferrer" className="font-semibold text-navy">
                          Receipt
                        </a>
                      </>
                    )}
                    {r.review_note && ` · “${r.review_note}”`}
                  </p>
                </div>
                <ReimbursementStatusTag status={r.status} />
                {r.status === "pending" && (
                  <form action={withdrawReimbursement}>
                    <input type="hidden" name="id" value={r.id} />
                    <SubmitButton variant="danger" pendingLabel="Removing…" confirm="Take back this request?">
                      Take back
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
