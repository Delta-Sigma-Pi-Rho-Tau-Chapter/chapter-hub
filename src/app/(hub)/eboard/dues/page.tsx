import type { Metadata } from "next";
import { SubmitButton } from "@/components/SubmitButton";
import { Suspense } from "react";
import { Loading, PageHeader } from "@/components/ui";
import { requireAccess } from "@/lib/session";
import { ledgerRows, listCharges, listMembers } from "@/lib/data";
import { fmtDueDate, fmtMoney } from "@/lib/time";
import { setPaid } from "../actions";
import { AddChargeForm } from "./AddChargeForm";

export const metadata: Metadata = { title: "Dues ledger" };

export default function LedgerPage() {
  return (
    <Suspense fallback={<Loading label="Loading the ledger…" />}>
      <Ledger />
    </Suspense>
  );
}

async function Ledger() {
  await requireAccess("dues");
  const [members, charges] = await Promise.all([listMembers(), listCharges(8)]);
  const rows = await ledgerRows(charges.map((c) => c.id));
  const cell = new Map(rows.map((r) => [`${r.member_id}:${r.charge_id}`, r]));
  const priceOf = new Map(charges.map((c) => [c.id, c.amount_cents]));

  let billed = 0;
  let collected = 0;
  for (const r of rows) {
    const p = priceOf.get(r.charge_id) ?? 0;
    billed += p;
    if (r.paid) collected += p;
  }

  return (
    <>
      <PageHeader eyebrow="E-board" title="Dues ledger" />
      <div className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-4">
        <div className="card">
          <p className="text-sm font-semibold text-muted">Collected</p>
          <p className="mt-1.5 text-3xl font-extrabold text-navy">{fmtMoney(collected)}</p>
          <p className="mt-1 text-sm text-muted">of {fmtMoney(billed)} billed (charges shown below)</p>
        </div>
        <div className="card">
          <p className="text-sm font-semibold text-muted">Outstanding</p>
          <p className="mt-1.5 text-3xl font-extrabold text-rose">{fmtMoney(billed - collected)}</p>
        </div>
      </div>
      <div className="flex flex-wrap items-start gap-4">
        <section className="card flex-[1_1_300px]">
          <h2 className="section-title mb-3">New charge</h2>
          <AddChargeForm members={members.map((m) => ({ id: m.id, name: m.name }))} />
        </section>
        <section className="card min-w-0 flex-[3_1_520px]">
          <h2 className="section-title mb-1">Who has paid</h2>
          <p className="mb-3 text-sm text-muted">Click a cell to mark it paid or unpaid. Showing the 8 newest charges.</p>
          {charges.length === 0 ? (
            <p className="text-sm text-muted">No charges yet. Add one on the left.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr>
                    <th className="border-b border-line px-2 py-2 text-left text-xs font-semibold text-muted">Member</th>
                    {charges.map((c) => (
                      <th key={c.id} className="border-b border-line px-2 py-2 text-left text-xs font-semibold text-muted">
                        {c.title}
                        <span className="block font-normal">
                          {fmtMoney(c.amount_cents)} · {fmtDueDate(c.due_date)}
                        </span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {members.map((m) => (
                    <tr key={m.id}>
                      <td className="whitespace-nowrap border-b border-[#efeaf5] px-2 py-1.5 font-semibold">{m.name}</td>
                      {charges.map((c) => {
                        const r = cell.get(`${m.id}:${c.id}`);
                        return (
                          <td key={c.id} className="border-b border-[#efeaf5] px-2 py-1.5">
                            {r ? (
                              <form action={setPaid}>
                                <input type="hidden" name="id" value={r.id} />
                                <input type="hidden" name="paid" value={r.paid ? "false" : "true"} />
                                <SubmitButton
                                  variant="none"
                                  pendingLabel="Saving…"
                                  ariaLabel={`${m.name}, ${c.title}: ${r.paid ? "paid. Mark unpaid" : "unpaid. Mark paid"}`}
                                  className={`tag min-h-8 ${r.paid ? "bg-navy-soft text-navy" : "bg-rose-soft text-rose-ink"}`}
                                >
                                  {r.paid ? "Paid" : "Unpaid"}
                                </SubmitButton>
                              </form>
                            ) : (
                              <span className="text-muted">—</span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </>
  );
}
